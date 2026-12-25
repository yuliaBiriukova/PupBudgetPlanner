using Microsoft.EntityFrameworkCore;
using Npgsql;
using PupBudgetPlanner.Application.Categories;
using PupBudgetPlanner.Domain.Categories;
using PupBudgetPlanner.Infrastructure.Persistence;

namespace PupBudgetPlanner.Infrastructure.Categories;

/// <summary>
/// Loads the person's whole set (a few dozen rows), and in a family the others' too (F-035), lets
/// <see cref="FamilySet"/> change them and saves the changed rows: a change renumbers the places of a group's categories
/// or of the groups, and a Family one changes the others' copies.
/// </summary>
internal sealed class CategoryService(AppDbContext dbContext) : ICategoryService
{
    /// <summary>The unique names' indexes (<see cref="CategoryConfiguration"/>): a twin saved meanwhile.</summary>
    private static readonly string[] NameIndexes = ["ix_category_groups_user_id_name", "ix_categories_group_id_name"];

    public async Task<CategoriesOverview> OverviewAsync(Guid userId, CancellationToken cancellationToken)
    {
        var family = await FamilyAsync(userId, tracked: false, cancellationToken);
        var counts = await CountsAsync(family, cancellationToken);
        var joinedNote = await dbContext.FamilyMembers.AsNoTracking()
            .AnyAsync(member => member.UserId == userId && member.CategoriesNoteOpen, cancellationToken);
        return CategoriesOverview.From(family, counts, joinedNote);
    }

    public async Task<CategoryResult> AddCategoryAsync(
        Guid userId, AddCategoryRequest request, CancellationToken cancellationToken)
    {
        var family = await FamilyAsync(userId, tracked: true, cancellationToken);
        var change = family.AddCategory(request.GroupId, request.Name, request.Place, request.ForFamily);
        return await SavedAsync(family, change.Outcome, change.Category?.Id, null, cancellationToken);
    }

    public async Task<CategoryResult> UpdateCategoryAsync(
        Guid userId, Guid categoryId, UpdateCategoryRequest request, CancellationToken cancellationToken)
    {
        var family = await FamilyAsync(userId, tracked: true, cancellationToken);
        var change = family.UpdateCategory(categoryId, request.Name, request.GroupId, request.Place);
        return await SavedAsync(family, change.Outcome, change.Category?.Id, null, cancellationToken);
    }

    public async Task<CategoryResult> RemoveCategoryAsync(
        Guid userId, Guid categoryId, bool forMe, CancellationToken cancellationToken)
    {
        var family = await FamilyAsync(userId, tracked: true, cancellationToken);
        var counts = await CountsAsync(family, cancellationToken);
        var removal = family.RemoveCategory(categoryId, forMe, id => counts.GetValueOrDefault(id));
        return await SavedAsync(family, removal.Outcome, categoryId, removal.Removal, cancellationToken);
    }

    public async Task<CategoryResult> RestoreCategoryAsync(
        Guid userId, Guid categoryId, CancellationToken cancellationToken)
    {
        var family = await FamilyAsync(userId, tracked: true, cancellationToken);
        return await SavedAsync(
            family, family.RestoreCategory(categoryId).Outcome, categoryId, null, cancellationToken);
    }

    public async Task<CategoryResult> AddGroupAsync(
        Guid userId, AddGroupRequest request, CancellationToken cancellationToken)
    {
        var family = await FamilyAsync(userId, tracked: true, cancellationToken);
        var change = family.AddGroup(request.Kind, request.Name, request.Place, request.ForFamily);
        return await SavedAsync(family, change.Outcome, change.Group?.Id, null, cancellationToken);
    }

    public async Task<CategoryResult> UpdateGroupAsync(
        Guid userId, Guid groupId, UpdateGroupRequest request, CancellationToken cancellationToken)
    {
        var family = await FamilyAsync(userId, tracked: true, cancellationToken);
        var change = family.UpdateGroup(groupId, request.Name, request.Place);
        return await SavedAsync(family, change.Outcome, groupId, null, cancellationToken);
    }

    public async Task<CategoryResult> RemoveGroupAsync(
        Guid userId, Guid groupId, bool forMe, CancellationToken cancellationToken)
    {
        var family = await FamilyAsync(userId, tracked: true, cancellationToken);
        var removal = family.RemoveGroup(groupId, forMe);
        return await SavedAsync(family, removal.Outcome, groupId, removal.Removal, cancellationToken);
    }

    public async Task<CategoryResult> RestoreGroupAsync(Guid userId, Guid groupId, CancellationToken cancellationToken)
    {
        var family = await FamilyAsync(userId, tracked: true, cancellationToken);
        return await SavedAsync(family, family.RestoreGroup(groupId).Outcome, groupId, null, cancellationToken);
    }

    public Task<CategoryResult> ShareCategoryAsync(Guid userId, Guid categoryId, CancellationToken cancellationToken) =>
        ChangeAsync(userId, family => family.ShareCategory(categoryId).Outcome, categoryId, cancellationToken);

    public Task<CategoryResult> MakeCategoryMineAsync(
        Guid userId, Guid categoryId, CancellationToken cancellationToken) =>
        ChangeAsync(userId, family => family.MakeCategoryMine(categoryId).Outcome, categoryId, cancellationToken);

    public Task<CategoryResult> ShareGroupAsync(Guid userId, Guid groupId, CancellationToken cancellationToken) =>
        ChangeAsync(userId, family => family.ShareGroup(groupId).Outcome, groupId, cancellationToken);

    public Task<CategoryResult> MakeGroupMineAsync(Guid userId, Guid groupId, CancellationToken cancellationToken) =>
        ChangeAsync(userId, family => family.MakeGroupMine(groupId).Outcome, groupId, cancellationToken);

    public async Task CloseJoinedNoteAsync(Guid userId, CancellationToken cancellationToken)
    {
        await dbContext.FamilyMembers
            .Where(member => member.UserId == userId)
            .ExecuteUpdateAsync(set => set.SetProperty(member => member.CategoriesNoteOpen, false), cancellationToken);
        await dbContext.Categories
            .Where(category => category.IsNewFromFamily
                && dbContext.CategoryGroups.Any(group => group.Id == category.GroupId && group.UserId == userId))
            .ExecuteUpdateAsync(set => set.SetProperty(category => category.IsNewFromFamily, false), cancellationToken);
    }

    private async Task<CategoryResult> ChangeAsync(
        Guid userId, Func<FamilySet, CategoryOutcome> change, Guid id, CancellationToken cancellationToken)
    {
        var family = await FamilyAsync(userId, tracked: true, cancellationToken);
        return await SavedAsync(family, change(family), id, null, cancellationToken);
    }

    /// <summary>
    /// The person's set and, in a family, the others' (F-035): only the person's own rows can be named in a change;
    /// someone else's id is as good as a made-up one. A few dozen rows a person.
    /// </summary>
    private async Task<FamilySet> FamilyAsync(Guid userId, bool tracked, CancellationToken cancellationToken)
    {
        var others = await FamilyCategoryLinks.OthersAsync(dbContext, userId, cancellationToken);
        var people = others.Append(userId).ToList();
        var groups = await (tracked ? dbContext.CategoryGroups : dbContext.CategoryGroups.AsNoTracking())
            .Where(group => people.Contains(group.UserId))
            .Include(group => group.Categories)
            .ToListAsync(cancellationToken);
        return new FamilySet(userId, others, groups);
    }

    /// <summary>
    /// The transactions in each category of the person and the others in the family, imported months' entries too
    /// (F-040): either keeps the category from being deleted.
    /// </summary>
    private async Task<Dictionary<Guid, int>> CountsAsync(FamilySet family, CancellationToken cancellationToken)
    {
        var people = family.Others.Select(set => set.UserId).Append(family.Mine.UserId).ToList();
        var counts = await dbContext.Transactions.AsNoTracking()
            .Where(transaction => people.Contains(transaction.UserId) && transaction.CategoryId != null)
            .GroupBy(transaction => transaction.CategoryId!.Value)
            .Select(group => new { CategoryId = group.Key, Count = group.Count() })
            .ToDictionaryAsync(row => row.CategoryId, row => row.Count, cancellationToken);
        var imported = await dbContext.ImportedEntries.AsNoTracking()
            .Where(entry => people.Contains(entry.UserId))
            .GroupBy(entry => entry.CategoryId)
            .Select(group => new { CategoryId = group.Key, Count = group.Count() })
            .ToListAsync(cancellationToken);
        foreach (var row in imported)
        {
            counts[row.CategoryId] = counts.GetValueOrDefault(row.CategoryId) + row.Count;
        }

        return counts;
    }

    /// <summary>
    /// Saves a change that went through; a twin's name saved meanwhile (another tab, two saves at once) is caught by
    /// the database's unique index and is <see cref="CategoryOutcome.NameTaken"/> like the check before it.
    /// </summary>
    private async Task<CategoryResult> SavedAsync(
        FamilySet family, CategoryOutcome outcome, Guid? id, Removal? removal, CancellationToken cancellationToken)
    {
        if (outcome != CategoryOutcome.Done)
        {
            return new CategoryResult(outcome);
        }

        // Everyone's rows in one save: one database transaction (F-035)
        dbContext.CategoryGroups.AddRange(family.AddedGroups);
        dbContext.Categories.AddRange(family.AddedCategories);
        dbContext.Categories.RemoveRange(family.RemovedCategories);
        dbContext.CategoryGroups.RemoveRange(family.RemovedGroups);

        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
            return new CategoryResult(outcome, id, removal);
        }
        catch (DbUpdateException exception) when (exception.InnerException is PostgresException
        {
            SqlState: PostgresErrorCodes.UniqueViolation,
        } unique && NameIndexes.Contains(unique.ConstraintName))
        {
            return new CategoryResult(CategoryOutcome.NameTaken);
        }
    }
}
