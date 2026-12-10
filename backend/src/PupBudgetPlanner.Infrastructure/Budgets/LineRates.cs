using PupBudgetPlanner.Application.ExchangeRates;
using PupBudgetPlanner.Domain.ExchangeRates;

namespace PupBudgetPlanner.Infrastructure.Budgets;

/// <summary>Today's NBU rates for the categories' budgets kept in other currencies than the month's (I-041).</summary>
internal static class LineRates
{
    /// <summary>
    /// Units of <paramref name="currency"/> for one of each of <paramref name="codes"/> at today's NBU rate (Kyiv's
    /// day); the month's own is 1, a currency without a rate isn't listed.
    /// </summary>
    public static async Task<IReadOnlyDictionary<string, decimal>> TodayAsync(
        IExchangeRateService rates,
        TimeProvider clock,
        IEnumerable<string> codes,
        string currency,
        CancellationToken cancellationToken)
    {
        var wanted = codes.Distinct().ToList();
        var byCode = new Dictionary<string, decimal>();
        if (wanted.Count == 0)
        {
            return byCode;
        }

        var day = (await rates.RatesOnAsync(Kyiv.Today(clock), cancellationToken)).ToUah;
        foreach (var code in wanted)
        {
            if (code == currency)
            {
                byCode[code] = 1m;
            }
            else if (Conversion.Rate(code, currency, day) is { } rate)
            {
                byCode[code] = rate;
            }
        }

        return byCode;
    }
}
