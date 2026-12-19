namespace PupBudgetPlanner.Domain.Taxes;

/// <summary>How a tax is counted (F-039).</summary>
public enum TaxKind
{
    /// <summary>A percentage of the month's taxed income (Ukraine: the single tax 5%, the military levy 1%).</summary>
    Percent,

    /// <summary>A fixed sum a month, with income or without (Ukraine: ЄСВ).</summary>
    Fixed,
}

/// <summary>How often a tax is paid (F-039, Agreed 5).</summary>
public enum TaxPaid
{
    /// <summary>Once a quarter: each month's part is set aside in the Taxes jar and the payment comes from it.</summary>
    Quarter,

    /// <summary>Every month: it's the month's budget of the tax category, and paying it is an expense against it.</summary>
    Month,
}

/// <summary>
/// When a tax is due, as a rule (round 4, owner 2026-12-18): the <see cref="Day"/> of the month
/// <see cref="MonthsAfter"/> months after the period's last month (the quarter's, or the month's for a monthly tax).
/// ЄСВ: the 20th, 1 month after; the single tax and the levy: the 19th, 2 months after.
/// </summary>
public sealed record TaxDue(int Day, int MonthsAfter)
{
    public const int MaxMonthsAfter = 3;

    /// <summary>The due date for the period that ends with <paramref name="lastMonth"/> (any day of it).</summary>
    public DateOnly For(DateOnly lastMonth)
    {
        var month = new DateOnly(lastMonth.Year, lastMonth.Month, 1).AddMonths(MonthsAfter);
        return new DateOnly(month.Year, month.Month, Math.Min(Day, DateTime.DaysInMonth(month.Year, month.Month)));
    }
}

/// <summary>What a person writes about a tax.</summary>
public sealed record TaxDetails(string Name, TaxKind Kind, decimal Value, TaxPaid Paid, TaxDue? Due, bool Yearly = false);

/// <summary>
/// One of a person's taxes (F-039, ADR 0046): a percentage of taxed income or a fixed sum a month, paid every month or
/// once a quarter, with an optional due date. Each person has their own; none at first.
/// </summary>
public sealed class Tax
{
    public const int NameMaxLength = 40;

    public Guid Id { get; init; }

    public Guid UserId { get; init; }

    public string Name { get; private set; } = string.Empty;

    public TaxKind Kind { get; private set; }

    /// <summary>The percentage (up to two decimals), or the fixed sum a month in hryvnias, whole (ADR 0018).</summary>
    public decimal Value { get; private set; }

    /// <summary>
    /// For a fixed sum: the app keeps it at the year's amount (ЄСВ, 22% of the minimum wage); off once the person types
    /// another sum.
    /// </summary>
    public bool Yearly { get; private set; }

    public TaxPaid Paid { get; private set; }

    /// <summary>The due day; none without a due date.</summary>
    public int? DueDay { get; private set; }

    /// <summary>The due date's months after the period's last month; none without a due date.</summary>
    public int? DueMonthsAfter { get; private set; }

    public TaxDue? Due => DueDay is { } day && DueMonthsAfter is { } after ? new TaxDue(day, after) : null;

    /// <summary>Where it comes in the list.</summary>
    public int Order { get; private set; }

    /// <summary>
    /// The month a change of <see cref="Paid"/> takes effect from (Agreed 5: from the next month), its first day;
    /// before it the tax counts with <see cref="PaidBefore"/>.
    /// </summary>
    public DateOnly? PaidFrom { get; private set; }

    public TaxPaid? PaidBefore { get; private set; }

    public DateTimeOffset CreatedAt { get; init; }

    public static Tax Create(Guid userId, TaxDetails details, int order, DateTimeOffset now)
    {
        var tax = new Tax { Id = Guid.CreateVersion7(), UserId = userId, CreatedAt = now, Order = order };
        tax.Update(details, null);
        return tax;
    }

    /// <summary>
    /// Changes it; a new <see cref="TaxDetails.Paid"/> takes effect from the month after <paramref name="today"/>
    /// (none for a new tax: at once).
    /// </summary>
    public void Update(TaxDetails details, DateOnly? today)
    {
        if (today is { } day && details.Paid != Paid)
        {
            PaidBefore = PaidIn(new DateOnly(day.Year, day.Month, 1));
            PaidFrom = new DateOnly(day.Year, day.Month, 1).AddMonths(1);
        }

        Name = details.Name.Trim();
        Kind = details.Kind;
        Value = details.Kind == TaxKind.Fixed ? Money.Whole(details.Value) : decimal.Round(details.Value, 2);
        Yearly = details.Kind == TaxKind.Fixed && details.Yearly;
        Paid = details.Paid;
        DueDay = details.Due?.Day;
        DueMonthsAfter = details.Due?.MonthsAfter;
    }

    public void MoveTo(int order) => Order = order;

    /// <summary>How it's paid in <paramref name="month"/> (its first day): a change counts from the month after it was made.</summary>
    public TaxPaid PaidIn(DateOnly month) =>
        PaidFrom is { } from && month < from && PaidBefore is { } before ? before : Paid;

    /// <summary>The fixed sum for <paramref name="month"/>: the year's amount when kept by the app, else the one typed.</summary>
    public decimal FixedIn(DateOnly month) => Yearly ? UkrainianPreset.EsvIn(month.Year) : Value;
}
