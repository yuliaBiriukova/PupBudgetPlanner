using PupBudgetPlanner.Domain.Categories;

namespace PupBudgetPlanner.Application.Categories;

/// <summary>
/// One category in a group. A hidden one (F-029) isn't offered for new transactions; its transactions keep it.
/// <see cref="TransactionCount"/> says whether removing it deletes it (none) or hides it.
/// <see cref="IsPrivate"/>: the other members of the family see nothing of it (F-030).
/// F-035: <see cref="IsFamily"/> every member has it; <see cref="HiddenForMe"/> hidden by "Hide for me";
/// <see cref="FamilyTransactionCount"/> the others' transactions in their copies; <see cref="OthersHaveTwin"/> another
/// member has one of the same name in the group, which sharing links; <see cref="IsNew"/> came with the family joined.
/// </summary>
public sealed record CategoryItem(
    Guid Id,
    string Name,
    bool IsHidden,
    int TransactionCount,
    bool IsPrivate = false,
    bool IsFamily = false,
    bool HiddenForMe = false,
    int FamilyTransactionCount = 0,
    bool OthersHaveTwin = false,
    bool IsNew = false);

/// <summary>
/// One of the person's category groups with its shown categories in order, then the hidden ones.
/// <see cref="IsPrivate"/>: the family sees nothing of the whole group, its categories added later too (F-030).
/// <see cref="IsFamily"/>: every member has it (F-035); <see cref="HiddenForMe"/>: hidden by "Hide for me".
/// </summary>
public sealed record CategoryGroupItem(
    Guid Id,
    string Name,
    CategoryKind Kind,
    bool IsHidden,
    IReadOnlyList<CategoryItem> Categories,
    bool IsPrivate,
    bool IsFamily = false,
    bool HiddenForMe = false);

/// <summary>
/// The person's whole set (F-015, F-029): the groups in the report's order (income first), hidden ones included and
/// marked. The quick-add form leaves the hidden ones out; the Categories page shows them quiet, with Show again.
/// F-035: <see cref="InFamily"/> someone else is in the person's family, so groups and categories are Family or Mine;
/// <see cref="JoinedNote"/> the person joined and hasn't closed the note on what it did to their categories.
/// </summary>
public sealed record CategoriesOverview(IReadOnlyList<CategoryGroupItem> Groups, bool InFamily = false, bool JoinedNote = false)
{
    public static CategoriesOverview From(
        Guid userId, IEnumerable<CategoryGroup> groups, IReadOnlyDictionary<Guid, int> transactionCounts) =>
        From(new FamilySet(userId, [], groups), transactionCounts, joinedNote: false);

    /// <param name="family">The person's set and the others' in their family.</param>
    /// <param name="transactionCounts">The transactions in each category, the others' copies too.</param>
    /// <param name="joinedNote">The person hasn't closed the note after joining.</param>
    public static CategoriesOverview From(
        FamilySet family, IReadOnlyDictionary<Guid, int> transactionCounts, bool joinedNote)
    {
        var set = family.Mine;
        int CountOf(Guid id) => transactionCounts.GetValueOrDefault(id);
        return new CategoriesOverview(
            set.Groups
                .Select(group => new CategoryGroupItem(
                    group.Id,
                    group.Name,
                    group.Kind,
                    group.IsArchived,
                    set.CategoriesOf(group.Id)
                        .Select(category =>
                        {
                            var isFamily = family.IsFamily(category);
                            return new CategoryItem(
                                category.Id,
                                category.Name,
                                category.IsArchived,
                                CountOf(category.Id),
                                category.IsPrivate,
                                isFamily,
                                category.IsArchived && category.IsHiddenForMeOnly,
                                isFamily ? family.CopiesOf(category).Sum(pair => CountOf(pair.Copy.Id)) : 0,
                                !isFamily && family.OthersHaveTwin(category),
                                category.IsNewFromFamily);
                        })
                        .ToList(),
                    group.IsPrivate,
                    family.IsFamily(group),
                    group.IsArchived && group.IsHiddenForMeOnly))
                .ToList(),
            family.InFamily,
            family.InFamily && joinedNote);
    }
}

/// <summary>
/// A new category in a group, at <see cref="Place"/> among its shown ones (0: first; null: at the end).
/// <see cref="ForFamily"/>: every member gets it, in their copy of the (Family) group (F-035).
/// </summary>
public sealed record AddCategoryRequest(Guid GroupId, string Name, int? Place, bool ForFamily = false);

/// <summary>
/// A category's name, group (one of its kind) and place among the group's other shown ones (null: kept, or the end of
/// another group).
/// </summary>
public sealed record UpdateCategoryRequest(string Name, Guid GroupId, int? Place);

/// <summary>
/// A new group of a kind, at <see cref="Place"/> among the shown groups of that kind (null: at the end).
/// <see cref="ForFamily"/>: every member gets it (F-035).
/// </summary>
public sealed record AddGroupRequest(CategoryKind Kind, string Name, int? Place, bool ForFamily = false);

/// <summary>A group's name and place among the other shown groups of its kind (null: kept).</summary>
public sealed record UpdateGroupRequest(string Name, int? Place);

/// <summary>The id of what was added.</summary>
public sealed record AddedItem(Guid Id);

/// <summary>What removing did: deleted for good, or hidden because its transactions keep it.</summary>
public sealed record RemovedItem(Removal Removal);

/// <summary>A change with what it came to, and what was added or removed when it went through.</summary>
public sealed record CategoryResult(CategoryOutcome Outcome, Guid? Id = null, Removal? Removal = null);
