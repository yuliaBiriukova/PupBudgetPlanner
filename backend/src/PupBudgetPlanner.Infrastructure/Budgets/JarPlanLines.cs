using Microsoft.EntityFrameworkCore;
using PupBudgetPlanner.Application.Budgets;
using PupBudgetPlanner.Application.ExchangeRates;
using PupBudgetPlanner.Domain.ExchangeRates;
using PupBudgetPlanner.Domain.Jars;
using PupBudgetPlanner.Infrastructure.Jars;
using PupBudgetPlanner.Infrastructure.Persistence;

namespace PupBudgetPlanner.Infrastructure.Budgets;

/// <param name="ByCurrency">Units of the month's currency for one of each other currency.</param>
/// <param name="Missing">Jars in a currency without a rate today.</param>
internal sealed record JarRates(
    IReadOnlyDictionary<string, decimal> ByCurrency,
    IReadOnlySet<Guid> Missing)
{
    public static JarRates None { get; } =
        new(new Dictionary<string, decimal>(), new HashSet<Guid>());
}

/// <summary>One jar's line of a month's plan, a person's (F-034) or the family's (F-037).</summary>
internal sealed record PlannedJar(Guid JarId, decimal Amount, int Order);

/// <summary>What a person's month (F-034) and the family's (F-037) share about planning jars.</summary>
internal static class JarPlanLines
{
    /// <summary>
    /// Today's NBU rates for <paramref name="jars"/> in other currencies than <paramref name="currency"/> (I-039): units of
    /// it for one of each currency; a jar whose currency has no rate is in <see cref="JarRates.Missing"/>.
    /// </summary>
    public static async Task<JarRates> RatesAsync(
        IExchangeRateService rates,
        TimeProvider clock,
        IReadOnlyList<(Guid Id, string Currency)> jars,
        string currency,
        CancellationToken cancellationToken)
    {
        var others = jars.Where(jar => jar.Currency != currency).ToList();
        if (others.Count == 0)
        {
            return JarRates.None;
        }

        var day = (await rates.RatesOnAsync(Kyiv.Today(clock), cancellationToken)).ToUah;
        var byCurrency = new Dictionary<string, decimal>();
        foreach (var other in others.Select(jar => jar.Currency).Distinct())
        {
            if (Conversion.Rate(other, currency, day) is { } rate)
            {
                byCurrency[other] = rate;
            }
        }

        return new JarRates(
            byCurrency,
            others.Where(jar => !byCurrency.ContainsKey(jar.Currency)).Select(jar => jar.Id).ToHashSet());
    }

    /// <summary>
    /// The month's plan for jars, in the person's own order of them (I-056; closed ones last, in the order they were
    /// planned), with what went in that month less what came out: on any account, so a family jar's is everyone's. A
    /// take-out added to the month's budget (I-053) isn't counted.
    /// </summary>
    public static async Task<IReadOnlyList<BudgetJarLine>> LinesAsync(
        AppDbContext dbContext,
        Guid userId,
        IReadOnlyCollection<PlannedJar> lines,
        DateOnly month,
        DateOnly last,
        CancellationToken cancellationToken)
    {
        if (lines.Count == 0)
        {
            return [];
        }

        var ids = lines.Select(line => line.JarId).ToList();
        var jars = await dbContext.Jars.AsNoTracking().Where(jar => ids.Contains(jar.Id))
            .ToDictionaryAsync(jar => jar.Id, cancellationToken);
        var setAside = await dbContext.JarMoves.AsNoTracking()
            .Where(move => ids.Contains(move.JarId) && move.Date >= month && move.Date <= last && !move.NotCounted &&
                           !(move.Kind == JarMoveKind.TakeOut && move.Month != null))
            .GroupBy(move => move.JarId)
            .Select(moves => new { JarId = moves.Key, Amount = moves.Sum(move => move.Amount) })
            .ToDictionaryAsync(row => row.JarId, row => row.Amount, cancellationToken);
        var inOrder = JarOrder.Sort(
                jars.Values.Where(jar => !jar.IsClosed),
                await JarPositions.OfAsync(dbContext, userId, cancellationToken))
            .Select((jar, index) => (jar.Id, index))
            .ToDictionary(place => place.Id, place => place.index);
        return lines
            .Where(line => jars.ContainsKey(line.JarId))
            .OrderBy(line => inOrder.GetValueOrDefault(line.JarId, int.MaxValue))
            .ThenBy(line => line.Order)
            .Select(line =>
            {
                var jar = jars[line.JarId];
                return new BudgetJarLine(
                    jar.Id,
                    jar.Name,
                    jar.Icon,
                    jar.Color,
                    jar.Currency,
                    line.Amount,
                    // Never below zero, as the month's jar money (B-045): money put in before the month, or left out of
                    // it, and taken out in it
                    Math.Max(0, setAside.GetValueOrDefault(jar.Id)),
                    jar.IsClosed,
                    line.Order);
            })
            .ToList();
    }
}
