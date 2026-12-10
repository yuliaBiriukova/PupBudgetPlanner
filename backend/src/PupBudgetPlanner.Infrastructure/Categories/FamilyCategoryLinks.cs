using Microsoft.EntityFrameworkCore;
using PupBudgetPlanner.Domain.Categories;
using PupBudgetPlanner.Infrastructure.Persistence;

namespace PupBudgetPlanner.Infrastructure.Categories;

/// <summary>
/// What joining and leaving a family do to people's categories (F-035): the categories service, the family service and
/// sign-up with a family's link share it.
/// </summary>
internal static class FamilyCategoryLinks
{
    /// <summary>The others in the person's family; none without a family.</summary>
    public static Task<List<Guid>> OthersAsync(
        AppDbContext dbContext, Guid userId, CancellationToken cancellationToken) =>
        (from me in dbContext.FamilyMembers
         join other in dbContext.FamilyMembers on me.FamilyId equals other.FamilyId
         where me.UserId == userId && other.UserId != userId
         select other.UserId)
        .ToListAsync(cancellationToken);

    /// <summary>
    /// The person has just joined (saved): the family's Family categories come to them, theirs of the same group and
    /// name linked (<see cref="FamilySet.Join"/>). Call inside the joining's transaction.
    /// </summary>
    public static async Task JoinAsync(AppDbContext dbContext, Guid userId, CancellationToken cancellationToken)
    {
        var others = await OthersAsync(dbContext, userId, cancellationToken);
        if (others.Count == 0)
        {
            return;
        }

        var people = others.Append(userId).ToList();
        var groups = await dbContext.CategoryGroups
            .Where(group => people.Contains(group.UserId))
            .Include(group => group.Categories)
            .ToListAsync(cancellationToken);
        var family = new FamilySet(userId, others, groups);
        family.Join();
        dbContext.CategoryGroups.AddRange(family.AddedGroups);
        dbContext.Categories.AddRange(family.AddedCategories);
        await dbContext.SaveChangesAsync(cancellationToken);
    }

    /// <summary>
    /// People leave (or are taken out of) their family: their categories are their own, as Mine, and what they hid only
    /// for themselves stays hidden. The others' copies keep their links, so they stay linked among themselves; a link
    /// nobody else carries counts as Mine.
    /// </summary>
    public static async Task LeaveAsync(
        AppDbContext dbContext, IReadOnlyCollection<Guid> userIds, CancellationToken cancellationToken)
    {
        await dbContext.CategoryGroups
            .Where(group => userIds.Contains(group.UserId))
            .ExecuteUpdateAsync(
                set => set.SetProperty(group => group.FamilyLink, (Guid?)null)
                    .SetProperty(group => group.IsHiddenForMeOnly, false),
                cancellationToken);
        await dbContext.Categories
            .Where(category => dbContext.CategoryGroups.Any(group =>
                group.Id == category.GroupId && userIds.Contains(group.UserId)))
            .ExecuteUpdateAsync(
                set => set.SetProperty(category => category.FamilyLink, (Guid?)null)
                    .SetProperty(category => category.IsHiddenForMeOnly, false)
                    .SetProperty(category => category.IsNewFromFamily, false),
                cancellationToken);
    }
}
