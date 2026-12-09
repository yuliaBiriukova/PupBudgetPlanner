using PupBudgetPlanner.Domain.Categories;

namespace PupBudgetPlanner.Domain.Tests.Categories;

/// <summary>Family categories: linked copies kept in step, Mine ones left alone (F-035).</summary>
public sealed class FamilySetTests
{
    private static readonly Guid Olena = Guid.CreateVersion7();
    private static readonly Guid Andriy = Guid.CreateVersion7();
    private static readonly Guid Iryna = Guid.CreateVersion7();

    /// <summary>Everyone's rows, as the database keeps them between requests.</summary>
    private readonly List<CategoryGroup> rows = [];

    /// <summary>The transactions in each category.</summary>
    private readonly Dictionary<Guid, int> counts = [];

    private readonly List<Guid> family = [Olena, Andriy];

    public FamilySetTests()
    {
        rows.AddRange(DefaultCategories.CreateFor(Olena));
        rows.AddRange(DefaultCategories.CreateFor(Andriy));
        // Andriy started the family; Olena joined it
        Act(Olena, set => set.Join());
    }

    /// <summary>One request of <paramref name="person"/>: a fresh set from the rows, its changes stored back.</summary>
    private T Act<T>(Guid person, Func<FamilySet, T> change)
    {
        var set = new FamilySet(person, family, rows);
        var result = change(set);
        foreach (var group in set.AddedGroups)
        {
            rows.Add(group);
        }

        foreach (var category in set.AddedCategories)
        {
            rows.Single(group => group.Id == category.GroupId).Categories.Add(category);
        }

        foreach (var category in set.RemovedCategories)
        {
            rows.Single(group => group.Id == category.GroupId).Categories.Remove(category);
        }

        rows.RemoveAll(set.RemovedGroups.Contains);
        // A category moved to another group, as the database's foreign key has it
        foreach (var category in rows.SelectMany(group => group.Categories).ToList())
        {
            var owner = rows.Single(group => group.Categories.Contains(category));
            if (owner.Id != category.GroupId)
            {
                owner.Categories.Remove(category);
                rows.Single(group => group.Id == category.GroupId).Categories.Add(category);
            }
        }

        return result;
    }

    private void Act(Guid person, Action<FamilySet> change) => Act(person, set =>
    {
        change(set);
        return 0;
    });

    private FamilySet SetOf(Guid person) => new(person, family, rows);

    private CategoryGroup Group(Guid person, string name) =>
        rows.Single(group => group.UserId == person && group.Name == name);

    private Category? Find(Guid person, string group, string name) =>
        Group(person, group).Categories.SingleOrDefault(category => category.Name == name);

    private Category Category(Guid person, string group, string name) => Find(person, group, name)!;

    [Fact]
    public void Joining_a_family_of_one_links_the_groups_and_categories_both_have()
    {
        var olenas = SetOf(Olena);

        olenas.InFamily.Should().BeTrue();
        olenas.IsFamily(Group(Olena, "Daily living")).Should().BeTrue();
        olenas.IsFamily(Category(Olena, "Daily living", "Food")).Should().BeTrue();
        Category(Olena, "Daily living", "Food").FamilyLink.Should().Be(Category(Andriy, "Daily living", "Food").FamilyLink);
    }

    [Fact]
    public void Joining_adds_the_familys_categories_and_links_the_ones_of_the_same_name()
    {
        Act(Andriy, set => set.AddCategory(Group(Andriy, "Daily living").Id, "Pets", null, forFamily: true));
        Act(Andriy, set => set.AddCategory(Group(Andriy, "Daily living").Id, "Fishing", null, forFamily: false));
        rows.AddRange(DefaultCategories.CreateFor(Iryna));
        Group(Iryna, "Daily living").Categories.Add(new Category
        {
            Id = Guid.CreateVersion7(), GroupId = Group(Iryna, "Daily living").Id, Name = "pets", SortOrder = 10,
        });
        family.Add(Iryna);

        Act(Iryna, set => set.Join());

        var irynas = SetOf(Iryna);
        Category(Iryna, "Daily living", "pets").FamilyLink.Should().Be(Category(Olena, "Daily living", "Pets").FamilyLink);
        Category(Iryna, "Daily living", "pets").IsNewFromFamily.Should().BeFalse();
        irynas.IsFamily(Category(Iryna, "Daily living", "Food")).Should().BeTrue();
        Find(Iryna, "Daily living", "Fishing").Should().BeNull();
    }

    [Fact]
    public void Joining_marks_what_came_with_the_family_new()
    {
        Act(Andriy, set => set.AddCategory(Group(Andriy, "Health").Id, "Vitamins", null, forFamily: true));
        rows.AddRange(DefaultCategories.CreateFor(Iryna));
        family.Add(Iryna);

        Act(Iryna, set => set.Join());

        Category(Iryna, "Health", "Vitamins").IsNewFromFamily.Should().BeTrue();
        Category(Iryna, "Health", "Medicine").IsNewFromFamily.Should().BeFalse();
    }

    [Fact]
    public void A_family_category_is_added_for_everyone_and_a_mine_one_only_for_its_person()
    {
        Act(Olena, set => set.AddCategory(Group(Olena, "Daily living").Id, "Pets", 0, forFamily: true));
        Act(Olena, set => set.AddCategory(Group(Olena, "Daily living").Id, "Piano", null, forFamily: false));

        Find(Andriy, "Daily living", "Pets").Should().NotBeNull();
        Find(Andriy, "Daily living", "Piano").Should().BeNull();
        SetOf(Olena).IsFamily(Category(Olena, "Daily living", "Piano")).Should().BeFalse();
        // At Olena's place for her, at the end for Andriy
        Category(Olena, "Daily living", "Pets").SortOrder.Should().Be(1);
        Category(Andriy, "Daily living", "Pets").SortOrder.Should().Be(9); // after the 8 default ones
    }

    [Fact]
    public void A_family_category_goes_only_into_a_family_group()
    {
        Act(Olena, set => set.AddGroup(CategoryKind.Expense, "Music", null, forFamily: false));

        var change = Act(Olena, set => set.AddCategory(Group(Olena, "Music").Id, "Piano", null, forFamily: true));

        change.Outcome.Should().Be(CategoryOutcome.NotFamily);
    }

    [Fact]
    public void A_rename_and_a_move_reach_every_copy()
    {
        var food = Category(Olena, "Daily living", "Food");

        Act(Olena, set => set.UpdateCategory(food.Id, "Groceries", Group(Olena, "Home expenses").Id, 0));

        Find(Andriy, "Daily living", "Food").Should().BeNull();
        Find(Andriy, "Home expenses", "Groceries").Should().NotBeNull();
    }

    [Fact]
    public void A_rename_that_clashes_in_someone_elses_group_is_taken()
    {
        Act(Andriy, set => set.AddCategory(Group(Andriy, "Daily living").Id, "Fishing", null, forFamily: false));

        var change = Act(Olena, set =>
            set.UpdateCategory(Category(Olena, "Daily living", "Food").Id, "Fishing", Group(Olena, "Daily living").Id, null));

        change.Outcome.Should().Be(CategoryOutcome.NameTaken);
    }

    [Fact]
    public void Hide_for_me_leaves_the_others_copy_shown()
    {
        var games = Category(Olena, "Entertainment", "Games");

        Act(Olena, set => set.RemoveCategory(games.Id, forMe: true, id => 0)).Removal.Should().Be(Removal.Hidden);

        games.IsArchived.Should().BeTrue();
        games.IsHiddenForMeOnly.Should().BeTrue();
        Category(Andriy, "Entertainment", "Games").IsArchived.Should().BeFalse();
    }

    [Fact]
    public void Removing_for_everyone_hides_every_copy_when_anyone_used_it()
    {
        counts[Category(Andriy, "Entertainment", "Games").Id] = 2;

        var removal = Act(Olena, set => set.RemoveCategory(
            Category(Olena, "Entertainment", "Games").Id, forMe: false, id => counts.GetValueOrDefault(id)));

        removal.Removal.Should().Be(Removal.Hidden);
        Category(Olena, "Entertainment", "Games").IsArchived.Should().BeTrue();
        Category(Andriy, "Entertainment", "Games").IsArchived.Should().BeTrue();
        Category(Andriy, "Entertainment", "Games").IsHiddenForMeOnly.Should().BeFalse();
    }

    [Fact]
    public void Removing_for_everyone_deletes_every_copy_when_nobody_used_it()
    {
        var removal = Act(Olena, set =>
            set.RemoveCategory(Category(Olena, "Entertainment", "Games").Id, forMe: false, id => 0));

        removal.Removal.Should().Be(Removal.Deleted);
        Find(Olena, "Entertainment", "Games").Should().BeNull();
        Find(Andriy, "Entertainment", "Games").Should().BeNull();
    }

    [Fact]
    public void Showing_again_brings_back_only_what_was_hidden_the_same_way()
    {
        var games = Category(Olena, "Entertainment", "Games");
        Act(Andriy, set => set.RemoveCategory(Category(Andriy, "Entertainment", "Games").Id, forMe: true, id => 0));
        Act(Olena, set => set.RemoveCategory(games.Id, forMe: false, id => 1));

        Act(Olena, set => set.RestoreCategory(games.Id));

        games.IsArchived.Should().BeFalse();
        // Andriy's copy was hidden for everyone after his own hide: it comes back too
        Category(Andriy, "Entertainment", "Games").IsArchived.Should().BeFalse();
    }

    [Fact]
    public void Sharing_links_a_twin_of_the_same_name_instead_of_adding_one()
    {
        Act(Olena, set => set.AddCategory(Group(Olena, "Health").Id, "Vitamins", null, forFamily: false));
        Act(Andriy, set => set.AddCategory(Group(Andriy, "Health").Id, "vitamins", null, forFamily: false));
        var vitamins = Category(Olena, "Health", "Vitamins");
        SetOf(Olena).OthersHaveTwin(vitamins).Should().BeTrue();

        Act(Olena, set => set.ShareCategory(vitamins.Id));

        Group(Andriy, "Health").Categories.Should().ContainSingle(category => category.Name == "vitamins")
            .Which.FamilyLink.Should().Be(vitamins.FamilyLink);
    }

    [Fact]
    public void Sharing_a_private_one_makes_it_not_private_and_brings_its_group()
    {
        Act(Olena, set => set.AddGroup(CategoryKind.Expense, "Music", null, forFamily: false));
        Act(Olena, set => set.AddCategory(Group(Olena, "Music").Id, "Piano", null, forFamily: false));
        Category(Olena, "Music", "Piano").IsPrivate = true;

        Act(Olena, set => set.ShareCategory(Category(Olena, "Music", "Piano").Id));

        Category(Olena, "Music", "Piano").IsPrivate.Should().BeFalse();
        Find(Andriy, "Music", "Piano").Should().NotBeNull();
        SetOf(Andriy).IsFamily(Group(Andriy, "Music")).Should().BeTrue();
    }

    [Fact]
    public void Make_it_mine_leaves_the_others_copy_as_their_own()
    {
        Act(Olena, set => set.MakeCategoryMine(Category(Olena, "Daily living", "Sport").Id));

        SetOf(Olena).IsFamily(Category(Olena, "Daily living", "Sport")).Should().BeFalse();
        SetOf(Andriy).IsFamily(Category(Andriy, "Daily living", "Sport")).Should().BeFalse();
        Find(Andriy, "Daily living", "Sport").Should().NotBeNull();

        // A rename is only hers now
        Act(Olena, set => set.UpdateCategory(
            Category(Olena, "Daily living", "Sport").Id, "Gym", Group(Olena, "Daily living").Id, null));
        Find(Andriy, "Daily living", "Sport").Should().NotBeNull();
    }

    [Fact]
    public void A_family_group_is_added_and_renamed_for_everyone()
    {
        Act(Olena, set => set.AddGroup(CategoryKind.Expense, "Kids", null, forFamily: true));
        Act(Andriy, set => set.UpdateGroup(Group(Andriy, "Kids").Id, "Children", null));

        Group(Olena, "Children").FamilyLink.Should().Be(Group(Andriy, "Children").FamilyLink);
    }

    [Fact]
    public void Sharing_a_group_shares_its_shown_categories_but_the_private_ones()
    {
        Act(Olena, set => set.AddGroup(CategoryKind.Expense, "Music", null, forFamily: false));
        Act(Olena, set => set.AddCategory(Group(Olena, "Music").Id, "Piano", null, forFamily: false));
        Act(Olena, set => set.AddCategory(Group(Olena, "Music").Id, "Concerts", null, forFamily: false));
        Category(Olena, "Music", "Piano").IsPrivate = true;

        Act(Olena, set => set.ShareGroup(Group(Olena, "Music").Id));

        Find(Andriy, "Music", "Concerts").Should().NotBeNull();
        Find(Andriy, "Music", "Piano").Should().BeNull();
    }

    [Fact]
    public void Hide_a_group_for_me_hides_its_categories_and_brings_them_back_with_it()
    {
        var car = Group(Olena, "Car");

        Act(Olena, set => set.RemoveGroup(car.Id, forMe: true)).Removal.Should().Be(Removal.Hidden);

        car.IsArchived.Should().BeTrue();
        car.Categories.Should().OnlyContain(category => category.IsArchived && category.IsHiddenForMeOnly);
        Group(Andriy, "Car").IsArchived.Should().BeFalse();

        Act(Olena, set => set.RestoreGroup(car.Id));
        car.IsArchived.Should().BeFalse();
        car.Categories.Should().OnlyContain(category => !category.IsArchived);
    }

    [Fact]
    public void Removing_a_family_group_for_everyone_leaves_it_with_whoever_still_has_their_own_categories_in_it()
    {
        Act(Andriy, set => set.AddCategory(Group(Andriy, "Car").Id, "Tolls", null, forFamily: false));
        foreach (var category in Group(Olena, "Car").Categories.ToList())
        {
            Act(Olena, set => set.RemoveCategory(category.Id, forMe: false, id => 0));
        }

        var removal = Act(Olena, set => set.RemoveGroup(Group(Olena, "Car").Id, forMe: false));

        removal.Removal.Should().Be(Removal.Deleted);
        rows.Should().NotContain(group => group.UserId == Olena && group.Name == "Car");
        Group(Andriy, "Car").FamilyLink.Should().BeNull();
        Find(Andriy, "Car", "Tolls").Should().NotBeNull();
    }

    [Fact]
    public void Nobody_else_in_the_family_means_no_family_categories()
    {
        family.Clear();

        var olenas = SetOf(Olena);

        olenas.InFamily.Should().BeFalse();
        olenas.IsFamily(Category(Olena, "Daily living", "Food")).Should().BeFalse();
        olenas.ShareCategory(Category(Olena, "Daily living", "Food").Id).Outcome
            .Should().Be(CategoryOutcome.NotFamily);
    }
}
