namespace PupBudgetPlanner.Domain.Categories;

/// <summary>
/// The sets of a person and the others in their family, and the rules of Family categories (F-035, ADR 0039): a group
/// or category is Family when another member has a copy with the same <see cref="Category.FamilyLink"/>, Mine
/// otherwise. Every member keeps their own rows (their transactions point at them); adding, renaming, moving, sharing
/// or hiding a Family one for everyone is done to every copy, and each person's order stays their own. Changes are
/// made through the person's <see cref="Mine"/> set; what is added or removed in anyone's set is collected for the
/// caller to store. Pure, so it is tested alone.
/// </summary>
public sealed class FamilySet
{
    /// <param name="userId">The person making the change.</param>
    /// <param name="others">The others in the person's family (none without a family).</param>
    /// <param name="groups">The groups of all of them, with their categories.</param>
    public FamilySet(Guid userId, IEnumerable<Guid> others, IEnumerable<CategoryGroup> groups)
    {
        var all = groups.ToList();
        Mine = new CategorySet(userId, all.Where(group => group.UserId == userId));
        Others = [.. others.Where(other => other != userId)
            .Select(other => new CategorySet(other, all.Where(group => group.UserId == other)))];
    }

    /// <summary>The person's own set.</summary>
    public CategorySet Mine { get; }

    /// <summary>The other members' sets.</summary>
    public IReadOnlyList<CategorySet> Others { get; }

    /// <summary>Someone else is in the family: without them the page is as before F-035.</summary>
    public bool InFamily => Others.Count > 0;

    /// <summary>Rows added to anyone's set, to be stored.</summary>
    public List<CategoryGroup> AddedGroups { get; } = [];

    public List<Category> AddedCategories { get; } = [];

    /// <summary>Rows deleted from anyone's set, to be deleted from the store.</summary>
    public List<CategoryGroup> RemovedGroups { get; } = [];

    public List<Category> RemovedCategories { get; } = [];

    public bool IsFamily(CategoryGroup group) =>
        group.FamilyLink is { } link && Others.Any(set => set.GroupLinked(link) is not null);

    public bool IsFamily(Category category) =>
        category.FamilyLink is { } link && Others.Any(set => set.CategoryLinked(link) is not null);

    /// <summary>The others' copies of a category, with the set each is in.</summary>
    public IReadOnlyList<(CategorySet Set, Category Copy)> CopiesOf(Category category) =>
        category.FamilyLink is { } link
            ? [.. Others.Select(set => (set, set.CategoryLinked(link))).Where(pair => pair.Item2 is not null)
                .Select(pair => (pair.set, pair.Item2!))]
            : [];

    public IReadOnlyList<(CategorySet Set, CategoryGroup Copy)> CopiesOf(CategoryGroup group) =>
        group.FamilyLink is { } link
            ? [.. Others.Select(set => (set, set.GroupLinked(link))).Where(pair => pair.Item2 is not null)
                .Select(pair => (pair.set, pair.Item2!))]
            : [];

    /// <summary>
    /// Another member's category with the same name in their copy of the group: sharing links the two instead of adding
    /// one (Q-016, "Share with family").
    /// </summary>
    public bool OthersHaveTwin(Category category)
    {
        var group = Mine.FindGroup(category.GroupId);
        return group is not null && CopiesOf(group).Any(pair => pair.Set.CategoryNamed(pair.Copy.Id, category.Name) is not null);
    }

    /// <summary>A Family one (<paramref name="forFamily"/>) goes into the others' copies of the group too.</summary>
    public CategoryChange AddCategory(Guid groupId, string name, int? place, bool forFamily)
    {
        var group = Mine.FindGroup(groupId);
        if (forFamily && group is not null && !IsFamily(group))
        {
            return new CategoryChange(CategoryOutcome.NotFamily);
        }

        var change = Mine.AddCategory(groupId, name, place);
        if (change.Category is not { } category)
        {
            return change;
        }

        AddedCategories.Add(category);
        if (forFamily)
        {
            category.FamilyLink = Guid.CreateVersion7();
            ShareWithOthers(group!, category);
        }

        return change;
    }

    /// <summary>
    /// A Family category's copies follow a rename or a move; moved into a Mine group, the group becomes the family's
    /// too, so the others' copies have somewhere to go.
    /// </summary>
    public CategoryChange UpdateCategory(Guid categoryId, string name, Guid groupId, int? place)
    {
        var category = Mine.FindCategory(categoryId);
        var family = category is not null && IsFamily(category);
        var copies = category is null ? [] : CopiesOf(category);

        var change = Mine.UpdateCategory(categoryId, name, groupId, place);
        if (change.Outcome != CategoryOutcome.Done || !family)
        {
            return change;
        }

        var group = Mine.FindGroup(groupId)!;
        ShareGroup(group);
        foreach (var (set, copy) in copies)
        {
            var theirs = set.GroupLinked(group.FamilyLink!.Value)?.Id ?? copy.GroupId;
            var outcome = set.FollowCategory(copy.Id, category!.Name, theirs);
            if (outcome != CategoryOutcome.Done)
            {
                return new CategoryChange(outcome);
            }
        }

        return change;
    }

    /// <summary>
    /// A Mine one as before F-035. A Family one: <paramref name="forMe"/> hides only the person's copy; otherwise every
    /// copy goes, deleted when nobody has a transaction in it, hidden for everyone otherwise (Q-016 point 4).
    /// </summary>
    /// <param name="categoryId">The person's category.</param>
    /// <param name="forMe">"Hide for me" rather than for everyone.</param>
    /// <param name="transactionsIn">The number of transactions in a category, anyone's.</param>
    public CategoryRemoval RemoveCategory(Guid categoryId, bool forMe, Func<Guid, int> transactionsIn)
    {
        var category = Mine.FindCategory(categoryId);
        if (category is null)
        {
            return new CategoryRemoval(CategoryOutcome.NotFound);
        }

        if (!IsFamily(category))
        {
            return Removed(Mine.RemoveCategory(categoryId, transactionsIn(categoryId)));
        }

        if (forMe)
        {
            Mine.HideForMe(categoryId);
            return new CategoryRemoval(CategoryOutcome.Done, Removal.Hidden);
        }

        var copies = CopiesOf(category);
        var count = transactionsIn(categoryId) + copies.Sum(pair => transactionsIn(pair.Copy.Id));
        foreach (var (set, copy) in copies)
        {
            Removed(set.RemoveCategory(copy.Id, count));
        }

        return Removed(Mine.RemoveCategory(categoryId, count));
    }

    /// <summary>Hidden only for the person: only theirs comes back. Hidden for everyone: everyone's does.</summary>
    public CategoryChange RestoreCategory(Guid categoryId)
    {
        var category = Mine.FindCategory(categoryId);
        if (category is null)
        {
            return new CategoryChange(CategoryOutcome.NotFound);
        }

        var forEveryone = category.IsArchived && !category.IsHiddenForMeOnly && IsFamily(category);
        var copies = CopiesOf(category);
        var change = Mine.RestoreCategory(categoryId);
        if (forEveryone)
        {
            // Not into a group someone hid only for themselves
            foreach (var (set, copy) in copies.Where(pair =>
                pair.Copy.IsArchived && !pair.Copy.IsHiddenForMeOnly
                && !pair.Set.FindGroup(pair.Copy.GroupId)!.IsHiddenForMeOnly))
            {
                set.RestoreCategory(copy.Id);
            }
        }

        return change;
    }

    /// <summary>
    /// "Share with family": the others get it (their group too, when they lack it), or theirs of the same name is
    /// linked; it stops being private (F-030).
    /// </summary>
    public CategoryChange ShareCategory(Guid categoryId)
    {
        var category = Mine.FindCategory(categoryId);
        if (category is null)
        {
            return new CategoryChange(CategoryOutcome.NotFound);
        }

        if (!InFamily)
        {
            return new CategoryChange(CategoryOutcome.NotFamily);
        }

        if (!IsFamily(category))
        {
            var group = Mine.FindGroup(category.GroupId)!;
            ShareGroup(group);
            category.FamilyLink = Guid.CreateVersion7();
            category.IsPrivate = false;
            ShareWithOthers(group, category);
        }

        return new CategoryChange(CategoryOutcome.Done, category);
    }

    /// <summary>"Make it mine": the link goes from the person's copy; the others keep theirs, as their own.</summary>
    public CategoryChange MakeCategoryMine(Guid categoryId)
    {
        var category = Mine.FindCategory(categoryId);
        if (category is null)
        {
            return new CategoryChange(CategoryOutcome.NotFound);
        }

        category.FamilyLink = null;
        category.IsHiddenForMeOnly = false;
        return new CategoryChange(CategoryOutcome.Done, category);
    }

    public GroupChange AddGroup(CategoryKind kind, string name, int? place, bool forFamily)
    {
        if (forFamily && !InFamily)
        {
            return new GroupChange(CategoryOutcome.NotFamily);
        }

        var change = Mine.AddGroup(kind, name, place);
        if (change.Group is { } group)
        {
            AddedGroups.Add(group);
            if (forFamily)
            {
                ShareGroup(group);
            }
        }

        return change;
    }

    /// <summary>A Family group's copies follow a rename; its place is the person's own.</summary>
    public GroupChange UpdateGroup(Guid groupId, string name, int? place)
    {
        var group = Mine.FindGroup(groupId);
        var copies = group is not null && IsFamily(group) ? CopiesOf(group) : [];
        var change = Mine.UpdateGroup(groupId, name, place);
        if (change.Outcome != CategoryOutcome.Done)
        {
            return change;
        }

        foreach (var (set, copy) in copies)
        {
            var outcome = set.FollowGroup(copy.Id, name);
            if (outcome != CategoryOutcome.Done)
            {
                return new GroupChange(outcome);
            }
        }

        return change;
    }

    /// <summary>
    /// A Mine one as before F-035. A Family one: <paramref name="forMe"/> hides the person's copy with its categories;
    /// otherwise it goes as F-029 says from the person's set, then from everyone else's: a copy that still has
    /// categories of its person's own shown (or is their only one of its kind) stays with them, as theirs.
    /// </summary>
    public GroupRemoval RemoveGroup(Guid groupId, bool forMe)
    {
        var group = Mine.FindGroup(groupId);
        if (group is null)
        {
            return new GroupRemoval(CategoryOutcome.NotFound);
        }

        if (!IsFamily(group))
        {
            return Removed(Mine.RemoveGroup(groupId));
        }

        if (forMe)
        {
            return Mine.HideGroupForMe(groupId);
        }

        var copies = CopiesOf(group);
        var mine = Removed(Mine.RemoveGroup(groupId));
        if (mine.Outcome != CategoryOutcome.Done)
        {
            return mine;
        }

        foreach (var (set, copy) in copies)
        {
            var theirs = Removed(set.RemoveGroup(copy.Id));
            if (theirs.Outcome != CategoryOutcome.Done)
            {
                Unlink(set, copy);
            }
        }

        return mine;
    }

    /// <summary>Hidden only for the person: theirs comes back with its categories. Hidden for everyone: everyone's.</summary>
    public GroupChange RestoreGroup(Guid groupId)
    {
        var group = Mine.FindGroup(groupId);
        if (group is null)
        {
            return new GroupChange(CategoryOutcome.NotFound);
        }

        var forEveryone = group.IsArchived && !group.IsHiddenForMeOnly && IsFamily(group);
        var copies = CopiesOf(group);
        var change = Mine.RestoreGroup(groupId);
        if (forEveryone)
        {
            foreach (var (set, copy) in copies.Where(pair => pair.Copy.IsArchived && !pair.Copy.IsHiddenForMeOnly))
            {
                set.RestoreGroup(copy.Id);
            }
        }

        return change;
    }

    /// <summary>
    /// "Share with family" on a group: the others get it, or theirs of the same name is linked, and its shown
    /// categories go with it, but the private ones (F-030), which stay the person's own.
    /// </summary>
    public GroupChange ShareGroup(Guid groupId)
    {
        var group = Mine.FindGroup(groupId);
        if (group is null)
        {
            return new GroupChange(CategoryOutcome.NotFound);
        }

        if (!InFamily)
        {
            return new GroupChange(CategoryOutcome.NotFamily);
        }

        ShareGroup(group);
        foreach (var category in Mine.CategoriesOf(group.Id)
            .Where(category => !category.IsArchived && !category.IsPrivate && !IsFamily(category)))
        {
            category.FamilyLink = Guid.CreateVersion7();
            ShareWithOthers(group, category);
        }

        return new GroupChange(CategoryOutcome.Done, group);
    }

    /// <summary>"Make it mine" on a group: it and its categories are the person's own; the others keep their copies.</summary>
    public GroupChange MakeGroupMine(Guid groupId)
    {
        var group = Mine.FindGroup(groupId);
        if (group is null)
        {
            return new GroupChange(CategoryOutcome.NotFound);
        }

        Unlink(Mine, group);
        return new GroupChange(CategoryOutcome.Done, group);
    }

    /// <summary>
    /// The person has just joined the others' family (Q-016, "joining adds"). When the one who started it was alone,
    /// the groups and categories both have by group and name become Family (as point 2 did at the release); otherwise
    /// the family's Family groups and categories come to the person, theirs of the same group and name linked, the
    /// others added and marked new. Private ones (F-030) stay the person's own.
    /// </summary>
    public void Join()
    {
        if (Others.Count == 1)
        {
            LinkSame(Others[0]);
            return;
        }

        foreach (var set in Others)
        {
            foreach (var group in set.Groups.Where(group => FamilyLinked(group.FamilyLink, group: true)))
            {
                var link = group.FamilyLink!.Value;
                var mine = Mine.GroupLinked(link) ?? Mine.GroupNamed(group.Name);
                if (mine is null)
                {
                    mine = Mine.AddGroupCopy(group.Kind, group.Name, link);
                    AddedGroups.Add(mine);
                }
                else if (mine.Kind != group.Kind || mine.IsPrivate)
                {
                    continue;
                }

                mine.FamilyLink = link;
                foreach (var category in set.CategoriesOf(group.Id).Where(category =>
                    FamilyLinked(category.FamilyLink, group: false)
                    && (!category.IsArchived || category.IsHiddenForMeOnly)
                    && Mine.CategoryLinked(category.FamilyLink!.Value) is null))
                {
                    var twin = Mine.CategoryNamed(mine.Id, category.Name);
                    if (twin is null)
                    {
                        var copy = Mine.AddCopy(mine, category.Name, category.FamilyLink!.Value);
                        copy.IsNewFromFamily = true;
                        AddedCategories.Add(copy);
                    }
                    else if (!twin.IsPrivate)
                    {
                        twin.FamilyLink = category.FamilyLink;
                    }
                }
            }
        }
    }

    /// <summary>The person and <paramref name="other"/> link their groups and categories of the same group and name.</summary>
    private void LinkSame(CategorySet other)
    {
        foreach (var group in other.Groups.Where(group => !group.IsPrivate))
        {
            var mine = Mine.GroupNamed(group.Name);
            if (mine is null || mine.Kind != group.Kind || mine.IsPrivate)
            {
                continue;
            }

            mine.FamilyLink = group.FamilyLink ??= Guid.CreateVersion7();
            foreach (var category in other.CategoriesOf(group.Id).Where(category => !category.IsPrivate))
            {
                var twin = Mine.CategoryNamed(mine.Id, category.Name);
                if (twin is not null && !twin.IsPrivate)
                {
                    twin.FamilyLink = category.FamilyLink ??= Guid.CreateVersion7();
                }
            }
        }
    }

    /// <summary>A link two or more of the others carry: the family's, not a leftover of someone who left.</summary>
    private bool FamilyLinked(Guid? link, bool group) =>
        link is { } value
        && Others.Count(set => group ? set.GroupLinked(value) is not null : set.CategoryLinked(value) is not null) >= 2;

    /// <summary>Makes the person's group the family's: the others get it, or theirs of the same name is linked.</summary>
    private void ShareGroup(CategoryGroup group)
    {
        var link = group.FamilyLink ??= Guid.CreateVersion7();
        group.IsPrivate = false;
        foreach (var set in Others.Where(set => set.GroupLinked(link) is null))
        {
            var twin = set.GroupNamed(group.Name);
            if (twin is null)
            {
                AddedGroups.Add(set.AddGroupCopy(group.Kind, group.Name, link));
            }
            else if (twin.Kind == group.Kind)
            {
                twin.FamilyLink = link;
            }
        }
    }

    /// <summary>The others' copies of the group get the category, or theirs of the same name is linked.</summary>
    private void ShareWithOthers(CategoryGroup group, Category category)
    {
        var link = category.FamilyLink!.Value;
        foreach (var (set, theirs) in CopiesOf(group))
        {
            if (set.CategoryLinked(link) is not null)
            {
                continue;
            }

            var twin = set.CategoryNamed(theirs.Id, category.Name);
            if (twin is null)
            {
                AddedCategories.Add(set.AddCopy(theirs, category.Name, link));
            }
            else
            {
                twin.FamilyLink = link;
            }
        }
    }

    private static void Unlink(CategorySet set, CategoryGroup group)
    {
        group.FamilyLink = null;
        foreach (var category in set.CategoriesOf(group.Id))
        {
            category.FamilyLink = null;
        }
    }

    private CategoryRemoval Removed(CategoryRemoval removal)
    {
        if (removal.Removed is { } removed)
        {
            RemovedCategories.Add(removed);
        }

        return removal;
    }

    private GroupRemoval Removed(GroupRemoval removal)
    {
        if (removal.Removed is { } removed)
        {
            RemovedGroups.Add(removed);
        }

        return removal;
    }
}
