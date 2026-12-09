namespace PupBudgetPlanner.Application.Categories;

/// <summary>
/// A person's category groups and categories: read (F-015) and changed (F-029) by their owner only; someone else's id
/// is as good as a made-up one (<see cref="Domain.Categories.CategoryOutcome.NotFound"/>). The rules live in
/// <see cref="Domain.Categories.CategorySet"/>. Implemented with EF Core in Infrastructure.
/// </summary>
public interface ICategoryService
{
    Task<CategoriesOverview> OverviewAsync(Guid userId, CancellationToken cancellationToken);

    Task<CategoryResult> AddCategoryAsync(Guid userId, AddCategoryRequest request, CancellationToken cancellationToken);

    Task<CategoryResult> UpdateCategoryAsync(
        Guid userId, Guid categoryId, UpdateCategoryRequest request, CancellationToken cancellationToken);

    /// <summary>
    /// Deletes it when no transaction has it, otherwise hides it; a Family one for everyone, or only for the person
    /// (<paramref name="forMe"/>, F-035).
    /// </summary>
    Task<CategoryResult> RemoveCategoryAsync(
        Guid userId, Guid categoryId, bool forMe, CancellationToken cancellationToken);

    Task<CategoryResult> RestoreCategoryAsync(Guid userId, Guid categoryId, CancellationToken cancellationToken);

    Task<CategoryResult> AddGroupAsync(Guid userId, AddGroupRequest request, CancellationToken cancellationToken);

    Task<CategoryResult> UpdateGroupAsync(
        Guid userId, Guid groupId, UpdateGroupRequest request, CancellationToken cancellationToken);

    /// <summary>
    /// Deletes it when empty, hides it when it holds only hidden categories; otherwise it stays. A Family one for
    /// everyone, or only for the person with its categories (<paramref name="forMe"/>, F-035).
    /// </summary>
    Task<CategoryResult> RemoveGroupAsync(Guid userId, Guid groupId, bool forMe, CancellationToken cancellationToken);

    Task<CategoryResult> RestoreGroupAsync(Guid userId, Guid groupId, CancellationToken cancellationToken);

    /// <summary>"Share with family" (F-035): the others get it, or theirs of the same name is linked.</summary>
    Task<CategoryResult> ShareCategoryAsync(Guid userId, Guid categoryId, CancellationToken cancellationToken);

    /// <summary>"Make it mine" (F-035): only the person's from now on; the others keep their copies.</summary>
    Task<CategoryResult> MakeCategoryMineAsync(Guid userId, Guid categoryId, CancellationToken cancellationToken);

    /// <summary>"Share with family" on a group, with its categories but the private ones (F-035).</summary>
    Task<CategoryResult> ShareGroupAsync(Guid userId, Guid groupId, CancellationToken cancellationToken);

    /// <summary>"Make it mine" on a group, with its categories (F-035).</summary>
    Task<CategoryResult> MakeGroupMineAsync(Guid userId, Guid groupId, CancellationToken cancellationToken);

    /// <summary>Closes the note after joining a family; the categories that came with it aren't new any more (F-035).</summary>
    Task CloseJoinedNoteAsync(Guid userId, CancellationToken cancellationToken);
}
