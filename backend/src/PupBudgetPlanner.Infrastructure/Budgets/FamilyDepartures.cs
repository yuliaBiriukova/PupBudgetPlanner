using Microsoft.EntityFrameworkCore;
using PupBudgetPlanner.Domain.Budgets;
using PupBudgetPlanner.Infrastructure.Persistence;

namespace PupBudgetPlanner.Infrastructure.Budgets;

/// <summary>
/// Someone leaves a family that goes on, or is taken out of it (F-036, Q-017 point 6): their spending in its Family
/// categories still counts in the family's months until today, so who it was, when they joined and the links their
/// categories have are kept before leaving makes those categories their own (F-035).
/// </summary>
internal static class FamilyDepartures
{
    /// <summary>Call before <see cref="Categories.FamilyCategoryLinks.LeaveAsync"/>, inside the leaving's transaction.</summary>
    public static async Task RecordAsync(
        AppDbContext dbContext,
        Guid familyId,
        Guid userId,
        DateTimeOffset joinedAt,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        var categories = await (
                from category in dbContext.Categories
                join categoryGroup in dbContext.CategoryGroups on category.GroupId equals categoryGroup.Id
                where categoryGroup.UserId == userId && category.FamilyLink != null
                select new { category.Id, Link = category.FamilyLink!.Value })
            .ToListAsync(cancellationToken);
        var departure = new FamilyDeparture
        {
            Id = Guid.CreateVersion7(now),
            FamilyId = familyId,
            UserId = userId,
            JoinedAt = joinedAt,
            LeftAt = now,
        };
        foreach (var category in categories)
        {
            departure.Categories.Add(new FamilyDepartureCategory
            {
                FamilyDepartureId = departure.Id, CategoryId = category.Id, FamilyLink = category.Link,
            });
        }

        dbContext.FamilyDepartures.Add(departure);
        await dbContext.SaveChangesAsync(cancellationToken);
    }
}
