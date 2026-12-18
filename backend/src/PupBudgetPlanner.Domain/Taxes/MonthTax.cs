namespace PupBudgetPlanner.Domain.Taxes;

/// <summary>One tax's part of a month's taxes.</summary>
public sealed record MonthTaxPart(Guid TaxId, string Name, TaxKind Kind, decimal Value, TaxPaid Paid, decimal Amount);

/// <summary>
/// A month's taxes (F-039, ADR 0046), in the plan's currency: each percentage of the month's taxed income (or the
/// expected taxed income typed for the month before any came in) plus each fixed sum, or the sum typed by hand.
/// </summary>
/// <param name="Month">The month's first day.</param>
/// <param name="Parts">Each tax's part, in the taxes' order.</param>
/// <param name="TaxedIncome">What came into taxed accounts or taxed categories this month.</param>
/// <param name="Expected">The expected taxed income typed for the month, if any.</param>
/// <param name="OnExpected">The percentages count <paramref name="Expected"/>: no taxed income has come in yet.</param>
/// <param name="Worked">The worked-out sum.</param>
/// <param name="ByHand">The sum typed by hand for the month, if any.</param>
/// <param name="Total">What the month plans for taxes: <paramref name="ByHand"/>, else <paramref name="Worked"/>.</param>
/// <param name="IntoReserve">The quarterly taxes' part of <paramref name="Total"/>, set aside in the Taxes jar.</param>
/// <param name="ThisMonth">The monthly taxes' part: the tax category's budget for the month.</param>
public sealed record MonthTax(
    DateOnly Month,
    IReadOnlyList<MonthTaxPart> Parts,
    decimal TaxedIncome,
    decimal? Expected,
    bool OnExpected,
    decimal Worked,
    decimal? ByHand,
    decimal Total,
    decimal IntoReserve,
    decimal ThisMonth)
{
    /// <summary>The percentages added up (5% + 1% = 6%).</summary>
    public decimal Rate => Parts.Where(part => part.Kind == TaxKind.Percent).Sum(part => part.Value);

    public static MonthTax Of(
        DateOnly month, IEnumerable<Tax> taxes, decimal taxedIncome, decimal? expected, decimal? byHand)
    {
        var first = new DateOnly(month.Year, month.Month, 1);
        var onExpected = taxedIncome == 0 && expected is > 0;
        var income = onExpected ? expected!.Value : taxedIncome;
        var parts = taxes.OrderBy(tax => tax.Order)
            .Select(tax => new MonthTaxPart(
                tax.Id,
                tax.Name,
                tax.Kind,
                tax.Kind == TaxKind.Percent ? tax.Value : tax.FixedIn(first),
                tax.PaidIn(first),
                tax.Kind == TaxKind.Percent ? Money.Whole(income * tax.Value / 100) : tax.FixedIn(first)))
            .ToList();
        var worked = parts.Sum(part => part.Amount);
        var total = byHand ?? worked;
        var monthly = parts.Where(part => part.Paid == TaxPaid.Month).Sum(part => part.Amount);
        // A sum by hand is split the same way: the monthly taxes keep their part, up to the sum, the rest is reserved
        var thisMonth = Math.Min(total, monthly);
        return new MonthTax(
            first, parts, taxedIncome, expected, onExpected, worked, byHand, total, total - thisMonth, thisMonth);
    }
}
