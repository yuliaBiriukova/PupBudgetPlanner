using Microsoft.EntityFrameworkCore;
using PupBudgetPlanner.Domain.Jars;
using PupBudgetPlanner.Infrastructure.Persistence;

namespace PupBudgetPlanner.Infrastructure.Jars;

/// <summary>A person's own order of the jars they see (I-056, ADR 0047), read and kept.</summary>
internal static class JarPositions
{
    /// <summary>The person's places by jar; none until they move a jar.</summary>
    public static async Task<IReadOnlyDictionary<Guid, int>> OfAsync(
        AppDbContext dbContext, Guid userId, CancellationToken cancellationToken) =>
        await dbContext.JarPositions.AsNoTracking()
            .Where(place => place.UserId == userId)
            .ToDictionaryAsync(place => place.JarId, place => place.Position, cancellationToken);

    /// <summary>Keeps <paramref name="jarIds"/> as the person's order, in place of the one before. Doesn't save.</summary>
    public static async Task KeepAsync(
        AppDbContext dbContext, Guid userId, IReadOnlyList<Guid> jarIds, CancellationToken cancellationToken)
    {
        var before = await dbContext.JarPositions
            .Where(place => place.UserId == userId)
            .ToDictionaryAsync(place => place.JarId, cancellationToken);
        for (var position = 0; position < jarIds.Count; position++)
        {
            if (before.Remove(jarIds[position], out var place))
            {
                place.Position = position;
            }
            else
            {
                dbContext.JarPositions.Add(
                    new JarPosition { UserId = userId, JarId = jarIds[position], Position = position });
            }
        }

        // Closed jars, and jars of a family the person has left
        dbContext.JarPositions.RemoveRange(before.Values);
    }
}
