using Microsoft.EntityFrameworkCore;
using PupBudgetPlanner.Application.ExchangeRates;
using PupBudgetPlanner.Domain.Jars;
using PupBudgetPlanner.Infrastructure.Persistence;

namespace PupBudgetPlanner.Infrastructure.Jars;

/// <summary>
/// What the jar, budget and family services share about family jars (F-037, ADR 0041): whose jars a person sees, and
/// what happens to the family's jars when someone leaves it, the family is emptied or an account is deleted.
/// </summary>
internal static class FamilyJars
{
    /// <summary>The person's family, none without one.</summary>
    public static Task<Guid?> FamilyOfAsync(AppDbContext dbContext, Guid userId, CancellationToken cancellationToken) =>
        dbContext.FamilyMembers.AsNoTracking()
            .Where(member => member.UserId == userId)
            .Select(member => (Guid?)member.FamilyId)
            .SingleOrDefaultAsync(cancellationToken);

    /// <summary>The jars the person sees and changes: their own and their family's (<paramref name="familyId"/>).</summary>
    public static IQueryable<Jar> SeenBy(IQueryable<Jar> jars, Guid userId, Guid? familyId) =>
        jars.Where(jar => (jar.FamilyId == null && jar.UserId == userId) || (familyId != null && jar.FamilyId == familyId));

    /// <summary>
    /// Someone leaves the family, or is taken out of it (Q-018 point 4): their part of each of its open jars becomes a jar
    /// of their own with the same name (<paramref name="keep"/>), staying on the same accounts, or is freed. The jars stay
    /// the family's. Saves.
    /// </summary>
    public static async Task LeaveAsync(
        AppDbContext dbContext,
        Guid familyId,
        Guid userId,
        bool keep,
        TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var jars = await dbContext.Jars.AsNoTracking()
            .Where(jar => jar.FamilyId == familyId && jar.ClosedAt == null)
            .ToListAsync(cancellationToken);
        if (jars.Count == 0)
        {
            return;
        }

        var jarIds = jars.Select(jar => jar.Id).ToList();
        var moves = await (
                from move in dbContext.JarMoves.AsNoTracking()
                join account in dbContext.Accounts on move.AccountId equals account.Id
                where jarIds.Contains(move.JarId) && account.UserId == userId
                select move)
            .ToListAsync(cancellationToken);
        var now = clock.GetUtcNow();
        var today = Kyiv.Today(clock);
        foreach (var jar in jars)
        {
            var places = JarMoney.PlacesOf(moves.Where(move => move.JarId == jar.Id));
            if (places.Count == 0)
            {
                continue;
            }

            Guid? ownJarId = null;
            if (keep)
            {
                var own = Jar.Create(userId, jar.Details, now);
                dbContext.Jars.Add(own);
                ownJarId = own.Id;
            }

            dbContext.JarMoves.AddRange(JarParts.Leaving(jar.Id, places, ownJarId, today, now));
        }

        await dbContext.SaveChangesAsync(cancellationToken);
    }

    /// <summary>
    /// The last one leaves (Q-018 point 4): they keep the family's open jars as their own. Saves; call before the family
    /// is deleted.
    /// </summary>
    public static async Task KeepAllAsync(
        AppDbContext dbContext, Guid familyId, Guid userId, CancellationToken cancellationToken)
    {
        var jars = await dbContext.Jars
            .Where(jar => jar.FamilyId == familyId && jar.ClosedAt == null)
            .ToListAsync(cancellationToken);
        foreach (var jar in jars)
        {
            jar.MakeOwn(userId);
        }

        await dbContext.SaveChangesAsync(cancellationToken);
    }

    /// <summary>
    /// Before a family is deleted: the jars still its own are closed, so nobody gets one back by surprise (their money,
    /// if any is left, is free). Saves.
    /// </summary>
    public static async Task CloseAllAsync(
        AppDbContext dbContext, Guid familyId, DateTimeOffset now, CancellationToken cancellationToken)
    {
        var jars = await dbContext.Jars
            .Where(jar => jar.FamilyId == familyId && jar.ClosedAt == null)
            .ToListAsync(cancellationToken);
        foreach (var jar in jars)
        {
            jar.Close(now);
        }

        await dbContext.SaveChangesAsync(cancellationToken);
    }

    /// <summary>
    /// People whose accounts are being deleted leave a family that goes on: the family's jars one of them started are
    /// handed to <paramref name="nextId"/>, so they aren't deleted with the account. Saves.
    /// </summary>
    public static async Task HandOverAsync(
        AppDbContext dbContext,
        Guid familyId,
        IReadOnlyCollection<Guid> userIds,
        Guid nextId,
        CancellationToken cancellationToken)
    {
        var jars = await dbContext.Jars
            .Where(jar => jar.FamilyId == familyId && userIds.Contains(jar.UserId))
            .ToListAsync(cancellationToken);
        foreach (var jar in jars)
        {
            jar.HandTo(nextId);
        }

        await dbContext.SaveChangesAsync(cancellationToken);
    }

    /// <summary>
    /// A jar leaves the plans from this month on (it closed, or it changed whose it is): the people's own months and
    /// the families'. Earlier months keep what they planned. Doesn't save.
    /// </summary>
    public static async Task UnplanAsync(
        AppDbContext dbContext,
        Guid jarId,
        TimeProvider clock,
        bool personal,
        bool family,
        CancellationToken cancellationToken)
    {
        var today = Kyiv.Today(clock);
        var thisMonth = new DateOnly(today.Year, today.Month, 1);
        if (personal)
        {
            var plans = await dbContext.BudgetMonths
                .Where(plan => plan.Month >= thisMonth && plan.Jars.Any(line => line.JarId == jarId))
                .Include(plan => plan.Jars)
                .ToListAsync(cancellationToken);
            foreach (var plan in plans)
            {
                plan.SetJar(jarId, null);
            }
        }

        if (family)
        {
            var plans = await dbContext.FamilyBudgetMonths
                .Where(plan => plan.Month >= thisMonth && plan.Jars.Any(line => line.JarId == jarId))
                .Include(plan => plan.Jars)
                .ToListAsync(cancellationToken);
            foreach (var plan in plans)
            {
                plan.SetJar(jarId, null);
            }
        }
    }
}
