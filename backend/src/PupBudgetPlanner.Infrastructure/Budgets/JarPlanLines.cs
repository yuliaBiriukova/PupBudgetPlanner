using Microsoft.EntityFrameworkCore;
using PupBudgetPlanner.Application.Budgets;
using PupBudgetPlanner.Application.ExchangeRates;
using PupBudgetPlanner.Domain.ExchangeRates;
using PupBudgetPlanner.Infrastructure.Persistence;

namespace PupBudgetPlanner.Infrastructure.Budgets;

/// <param name="ByCurrency">Units of the month's currency for one of each other currency.</param>
/// <param name="ByJar">The same by jar; for the total's rule.</param>
/// <param name="Missing">Jars in a currency without a rate today.</param>
internal sealed record JarRates(
    IReadOnlyDictionary<string, decimal> ByCurrency,
    IReadOnlyDictionary<Guid, decimal> ByJar,
    IReadOnlySet<Guid> Missing)
{
    public static JarRates None { get; } =
        new(new Dictionary<string, decimal>(), new Dictionary<Guid, decimal>(), new HashSet<Guid>());

    /// <summary>
    /// For the total's rule: a jar without a rate counts as nothing both before and after a change, so it neither
    /// blocks other lines nor slips in (planning it is refused, <see cref="BudgetOutcome.NoRate"/>).
    /// </summary>
    public IReadOnlyDictionary<Guid, decimal> ForRules =>
        ByJar.Concat(Missing.Select(id => KeyValuePair.Create(id, 0m))).ToDictionary();
}

/// <summary>One jar's line of a month's plan, a person's (F-034) or the family's (F-037).</summary>
internal sealed record PlannedJar(Guid JarId, decimal Amount, int Order);

/// <summary>What a person's month (F-034) and the family's (F-037) share about planning jars.</summary>
internal static class JarPlanLines
{
    /// <summary>
    /// Today's NBU rates for <paramref name="jars"/> in other currencies than <paramref name="currency"/> (I-039): units of
    /// it for one of each, by currency and by jar; a jar whose currency has no rate is in <see cref="JarRates.Missing"/>.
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
            others.Where(jar => byCurrency.ContainsKey(jar.Currency))
                .ToDictionary(jar => jar.Id, jar => byCurrency[jar.Currency]),
            others.Where(jar => !byCurrency.ContainsKey(jar.Currency)).Select(jar => jar.Id).ToHashSet());
    }

    /// <summary>
    /// The month's plan for jars, in the order they were planned, with what went in that month less what came out: on
    /// any account, so a family jar's is everyone's.
    /// </summary>
    public static async Task<IReadOnlyList<BudgetJarLine>> LinesAsync(
        AppDbContext dbContext,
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
            .Where(move => ids.Contains(move.JarId) && move.Date >= month && move.Date <= last)
            .GroupBy(move => move.JarId)
            .Select(moves => new { JarId = moves.Key, Amount = moves.Sum(move => move.Amount) })
            .ToDictionaryAsync(row => row.JarId, row => row.Amount, cancellationToken);
        return lines
            .Where(line => jars.ContainsKey(line.JarId))
            .OrderBy(line => line.Order)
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
                    setAside.GetValueOrDefault(jar.Id),
                    jar.IsClosed);
            })
            .ToList();
    }
}
