namespace PupBudgetPlanner.Domain.Taxes;

/// <summary>
/// "Ukraine, ФОП group 3" (F-039, Background, checked 2026-12-12): the single tax 5% and the military levy 1% of income,
/// due by the 19th of the second month after the quarter, and ЄСВ, 22% of the minimum wage a month, due by the 20th of
/// the month after the quarter; all paid once a quarter.
/// </summary>
public static class UkrainianPreset
{
    /// <summary>
    /// ЄСВ a month by year, whole (ADR 0018): 1 902,34 ₴ in 2026, 2 100,12 ₴ from 1 January 2027 (minimum wage 9 546 ₴,
    /// the 2027 budget law of 10 December 2026). A new year's amount is added here when its law passes; until then the
    /// last known one is kept.
    /// </summary>
    public static readonly IReadOnlyDictionary<int, decimal> EsvByYear = new Dictionary<int, decimal>
    {
        [2026] = 1_902,
        [2027] = 2_100,
    };

    /// <summary>The year's ЄСВ, or the latest known before it.</summary>
    public static decimal EsvIn(int year) =>
        EsvByYear.Where(pair => pair.Key <= year).OrderByDescending(pair => pair.Key).Select(pair => pair.Value)
            .DefaultIfEmpty(EsvByYear.OrderBy(pair => pair.Key).First().Value)
            .First();

    public static IReadOnlyList<TaxDetails> Taxes(int year) =>
    [
        new("Single tax", TaxKind.Percent, 5, TaxPaid.Quarter, new TaxDue(19, 2)),
        new("Military levy", TaxKind.Percent, 1, TaxPaid.Quarter, new TaxDue(19, 2)),
        new("ЄСВ", TaxKind.Fixed, EsvIn(year), TaxPaid.Quarter, new TaxDue(20, 1), Yearly: true),
    ];
}
