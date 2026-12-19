using PupBudgetPlanner.Domain.Taxes;

namespace PupBudgetPlanner.Application.Taxes;

/// <summary>A tax's due date (round 4): the day, of the month <paramref name="MonthsAfter"/> months after the period.</summary>
public sealed record TaxDueItem(int Day, int MonthsAfter);

/// <summary>One of the person's taxes as the Taxes page shows it; <paramref name="Value"/> is this month's for a yearly sum.</summary>
public sealed record TaxItem(
    Guid Id,
    string Name,
    TaxKind Kind,
    decimal Value,
    TaxPaid Paid,
    TaxDueItem? Due,
    bool Yearly,
    TaxPaid? PaidNow);

/// <summary>A due date of a quarter and the taxes due on it.</summary>
public sealed record QuarterDueItem(DateOnly Date, IReadOnlyList<string> Taxes);

/// <summary>One month's part of a quarter.</summary>
public sealed record QuarterMonthItem(string Month, decimal Amount);

/// <summary>
/// A payment drawn from a quarter: what it took from it, and the rest its month paid. <paramref name="TakenOut"/>: money
/// taken out of the Taxes jar by hand, not a payment (its id is the jar move's).
/// </summary>
public sealed record QuarterPaymentItem(
    Guid TransactionId, DateOnly Date, decimal Amount, decimal FromReserve, bool TakenOut);

/// <summary>
/// A quarter of the tax reserve (F-039), in hryvnias: its months, payments, what's left, its due dates, and when it
/// closed and what it let go of.
/// </summary>
public sealed record QuarterItem(
    DateOnly Quarter,
    IReadOnlyList<QuarterMonthItem> Months,
    decimal SetAside,
    decimal Paid,
    decimal Left,
    IReadOnlyList<QuarterPaymentItem> Payments,
    IReadOnlyList<QuarterDueItem> Due,
    DateOnly? ClosedOn,
    bool ClosedByHand,
    decimal Released);

/// <summary>
/// The signed-in person's tax settings (F-039): their taxes, what is taxed, the tax category, the Taxes jar and its
/// quarters (the open ones and the last closed one).
/// </summary>
public sealed record TaxSettingsItem(
    IReadOnlyList<TaxItem> Taxes,
    IReadOnlyList<Guid> TaxedAccounts,
    IReadOnlyList<Guid> TaxedCategories,
    Guid? CategoryId,
    Guid? ReserveJarId,
    IReadOnlyList<QuarterItem> Quarters,
    DateOnly? QuarterToPay);

/// <summary>A tax to add or change. <paramref name="Yearly"/>: a fixed sum the app keeps at the year's ЄСВ.</summary>
public sealed record SaveTaxRequest(
    string Name, TaxKind Kind, decimal Value, TaxPaid Paid, TaxDueItem? Due = null, bool Yearly = false);

/// <summary>What is taxed: the accounts and income categories whose income is.</summary>
public sealed record TaxedRequest(IReadOnlyList<Guid> Accounts, IReadOnlyList<Guid> Categories);

/// <summary>The expense category the tax payments go into.</summary>
public sealed record TaxCategoryRequest(Guid CategoryId);

/// <summary>The month's (<c>yyyy-MM</c>) expected taxed income and its taxes typed by hand; none clears either.</summary>
public sealed record MonthTaxRequest(string Month, decimal? Expected, decimal? ByHand);

public enum TaxOutcome
{
    Done,

    /// <summary>No such tax, account, category or quarter of the person's.</summary>
    NotFound,

    /// <summary>The person has taxes already: the preset adds to none.</summary>
    HasTaxes,

    /// <summary>The quarter is closed already, or not open yet.</summary>
    NotOpen,
}

public sealed record TaxResult(TaxOutcome Outcome, TaxSettingsItem? Settings = null);

/// <summary>A person's taxes (F-039, ADR 0046), implemented with EF Core in Infrastructure.</summary>
public interface ITaxService
{
    Task<TaxSettingsItem> SettingsAsync(Guid userId, CancellationToken cancellationToken);

    /// <summary>
    /// "Ukraine, ФОП group 3": the single tax, the levy and ЄСВ, quarterly with their due dates; the tax category is
    /// Taxes. Only for a person with no taxes.
    /// </summary>
    Task<TaxResult> UsePresetAsync(Guid userId, CancellationToken cancellationToken);

    Task<TaxResult> AddAsync(Guid userId, SaveTaxRequest request, CancellationToken cancellationToken);

    /// <summary>A new way of paying it counts from next month (Agreed 5).</summary>
    Task<TaxResult> UpdateAsync(Guid userId, Guid taxId, SaveTaxRequest request, CancellationToken cancellationToken);

    Task<TaxResult> DeleteAsync(Guid userId, Guid taxId, CancellationToken cancellationToken);

    Task<TaxResult> SetTaxedAsync(Guid userId, TaxedRequest request, CancellationToken cancellationToken);

    Task<TaxResult> SetCategoryAsync(Guid userId, TaxCategoryRequest request, CancellationToken cancellationToken);

    /// <summary>
    /// Round 3 (owner, 2026-12-18): removes the taxes and what is taxed in one go. The Taxes jar keeps what its open
    /// quarters hold until it's paid or the quarters are closed.
    /// </summary>
    Task<TaxResult> ResetAsync(Guid userId, CancellationToken cancellationToken);

    /// <summary>*Close the quarter*: what it has left becomes this month's free money now.</summary>
    Task<TaxResult> CloseQuarterAsync(Guid userId, DateOnly quarter, CancellationToken cancellationToken);

    /// <summary>The month's expected taxed income and its taxes by hand, on the month's plan.</summary>
    Task<TaxResult> SetMonthAsync(Guid userId, MonthTaxRequest request, CancellationToken cancellationToken);
}
