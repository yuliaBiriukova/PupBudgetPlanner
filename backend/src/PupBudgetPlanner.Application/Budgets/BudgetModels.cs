using PupBudgetPlanner.Domain.Jars;
using PupBudgetPlanner.Domain.Taxes;

namespace PupBudgetPlanner.Application.Budgets;

/// <summary>
/// A category on the Budget page: its budget this month (none without one) and what was spent on it, in the report
/// currency, or in <paramref name="Currency"/> when its budget is kept in another one (I-041: "rent in dollars", each
/// expense at the NBU rate of its day). Hidden categories come only when they have a budget or spending.
/// </summary>
public sealed record BudgetCategoryLine(Guid Id, string Name, decimal? Budget, decimal Spent, string? Currency = null);

/// <summary>
/// An expense group on the Budget page: its own budget (none when it counts with its categories' sum) and what was spent
/// against it. With its own budget, or nothing planned, <paramref name="Spent"/> is all its categories' spending; without
/// its own budget but with planned categories, only theirs, and <paramref name="Unbudgeted"/> is what the others spent
/// (I-037; otherwise 0). Its own budget and what was spent against it are in <paramref name="Currency"/> when the budget
/// is kept in another currency than the month's (I-042, each expense at the NBU rate of its day); none: the month's.
/// </summary>
public sealed record BudgetGroupLine(
    Guid Id,
    string Name,
    decimal? Budget,
    decimal Spent,
    IReadOnlyList<BudgetCategoryLine> Categories,
    decimal Unbudgeted,
    string? Currency = null);

/// <summary>One tax's part of the month's Taxes line (F-039), in hryvnias.</summary>
public sealed record MonthTaxPartLine(string Name, TaxKind Kind, decimal Value, TaxPaid Paid, decimal Amount);

/// <summary>
/// A family member's part of the family's Taxes line (F-039, Agreed 9) and how it's made (B-035): each of their taxes,
/// the percentages counting <paramref name="Income"/>, the taxed income or, when <paramref name="OnExpected"/>, the
/// expected one. <paramref name="ByHand"/>: they typed the total, so it isn't the parts' sum.
/// </summary>
public sealed record MemberTaxLine(
    Guid PersonId,
    decimal Total,
    decimal Income,
    bool OnExpected,
    bool ByHand,
    IReadOnlyList<MonthTaxPartLine> Parts)
{
    public static MemberTaxLine Of(Guid personId, MonthTax tax) => new(
        personId,
        tax.Total,
        tax.OnExpected ? tax.Expected ?? 0 : tax.TaxedIncome,
        tax.OnExpected,
        tax.ByHand is not null,
        tax.Parts.Select(part => new MonthTaxPartLine(part.Name, part.Kind, part.Value, part.Paid, part.Amount)).ToList());
}

/// <summary>
/// The month's Taxes line (F-039, ADR 0046), in hryvnias, in the tax category's group: how it's made
/// (<paramref name="Parts"/>, the taxed income or the expected one), the worked-out sum, the one typed by hand, and its
/// two parts: <paramref name="IntoReserve"/>, set aside in the Taxes jar like jar money, and <paramref name="ThisMonth"/>,
/// the tax category's budget.
/// </summary>
public sealed record MonthTaxLine(
    Guid? CategoryId,
    IReadOnlyList<MonthTaxPartLine> Parts,
    decimal Rate,
    decimal TaxedIncome,
    decimal? Expected,
    bool OnExpected,
    decimal Worked,
    decimal? ByHand,
    decimal Total,
    decimal IntoReserve,
    decimal ThisMonth,
    IReadOnlyList<MemberTaxLine>? Members = null)
{
    public static MonthTaxLine Of(MonthTax tax, Guid? categoryId) => new(
        categoryId,
        tax.Parts.Select(part => new MonthTaxPartLine(part.Name, part.Kind, part.Value, part.Paid, part.Amount)).ToList(),
        tax.Rate,
        tax.TaxedIncome,
        tax.Expected,
        tax.OnExpected,
        tax.Worked,
        tax.ByHand,
        tax.Total,
        tax.IntoReserve,
        tax.ThisMonth);
}

/// <summary>
/// A jar in the month's plan (F-034): what the month plans to set aside into it and what of it is set aside (its own
/// saved money whenever it went in, the rest by its day, B-053), both in the jar's <paramref name="Currency"/> (I-039: a jar in another currency is planned in its own;
/// <see cref="MonthBudget.JarRates"/> converts it). A closed jar shows in the months it was planned in before it closed.
/// The lines are in the person's own order of their jars (I-056); <paramref name="PlanOrder"/> is the order they were
/// planned in, in which the month's saved money fills them.
/// </summary>
public sealed record BudgetJarLine(
    Guid Id,
    string Name,
    JarIcon Icon,
    JarColor Color,
    string Currency,
    decimal Planned,
    decimal SetAside,
    bool IsClosed,
    int PlanOrder = 0);

/// <summary>
/// The month's saved money two ways (F-034), whole: <paramref name="LeftOfBudgets"/> is what's left of the month's
/// budget, the total less all the month's spending and never below zero (B-032), <paramref name="Net"/> the month's
/// income minus its expenses; both are less <paramref name="ToTaxes"/>, what the month set aside in the Taxes jar
/// (F-039), which can't go into another jar (B-054). <paramref name="IntoJars"/>
/// is the month's jar money (I-043), in the month's currency (I-039): what was put into jars by hand during the month
/// (less what was taken out, never below zero) and the month's saved money put into jars already. It comes out of what's
/// left of the month, so the month's left is its total − spent − taxes − <paramref name="IntoJars"/>, and only
/// <paramref name="LeftOfBudgets"/> − <paramref name="IntoJars"/> can still go into jars.
/// </summary>
public sealed record SavedMoney(decimal LeftOfBudgets, decimal Net, decimal IntoJars, decimal ToTaxes);

/// <summary>
/// An income added to the month's budget (I-049: a gift, a bonus): whose it is, its day, its category and note, and what
/// it adds, in the currency the month's budget is shown in (its <see cref="MonthBudget.TotalCurrency"/> when the total
/// is kept in another one) at the NBU rate of its day, whole. In the family's month someone else's income on a Hidden
/// account or in a private category (F-030) comes without its category and note. Money taken out of a jar to spend
/// (I-053) comes the same way, <paramref name="FromJar"/>, the take-out's id and the jar's name in <paramref name="Jar"/>
/// (none for another member's own jar, which the family doesn't see), without a category.
/// </summary>
public sealed record AddedIncome(
    Guid Id,
    Guid PersonId,
    DateOnly Date,
    string? Category,
    string? Note,
    decimal Amount,
    string? Jar = null,
    bool FromJar = false)
{
    /// <summary>The currency it came in: its account's, or the jar's (I-060).</summary>
    public string Currency { get; init; } = "";

    /// <summary>What it is in <see cref="Currency"/>, as it came (I-060: "Gifts + 2 000 ₴").</summary>
    public decimal Original { get; init; }

    /// <summary>
    /// What it is in the month's currency at the NBU rate of its day, whole (I-060): what it would add once the budget is
    /// summed in the month's currency.
    /// </summary>
    public decimal InMonth { get; init; }
}

/// <summary>
/// An expense left out of the month's budget (I-053: "Don't count in the budget"): whose it is, its day, its category and
/// note, and its amount in the month's currency at the NBU rate of its day, whole.
/// </summary>
public sealed record NotCountedExpense(
    Guid Id, Guid PersonId, DateOnly Date, string? Category, string? Note, decimal Amount);

/// <summary>
/// One person's month on the Budget page (F-033), in their report currency. <paramref name="Planned"/>: the month has a
/// plan (also an empty one); otherwise the amounts are none and <paramref name="StartFrom"/> names the last planned month
/// before it, which "Start from …" copies (none when there is none). <paramref name="Spent"/> is all the month's
/// expenses, what the total counts against. Spending in other currencies is at the NBU rate of each transaction's day;
/// <paramref name="RatesMissing"/>: some had no rate and aren't counted. Amounts are kept as they are and rounded when
/// shown (ADR 0018). <paramref name="Income"/> is the month's income, <paramref name="Jars"/> its plan for jars, in the
/// plan's order, and <paramref name="Saved"/> its saved money (F-034). <paramref name="JarRates"/>: units of the month's
/// currency for one unit of each other currency the person's jars are in, at today's NBU rate (I-039); a currency
/// without a rate isn't listed. <paramref name="LineRates"/>: the same for the currencies its categories' budgets are
/// kept in (I-041), the groups' and the total's (I-042); the groups and the total count those budgets at these rates.
/// <paramref name="Total"/> is in <paramref name="TotalCurrency"/> when it is kept in another currency than the month's
/// (I-042: a salary in dollars), and <paramref name="TotalSpent"/> is then all the month's expenses in it, each at the NBU
/// rate of its day; none: the month's currency and <paramref name="Spent"/>. A month not planned has the budget of the
/// month it starts from (<paramref name="StartFromTotal"/>, which "Start from …" copies, I-044), in
/// <paramref name="StartFromCurrency"/> when that is kept in another currency than the month's. The total is the
/// budget as planned and the incomes <see cref="Added"/> to it (I-049). <paramref name="Spent"/> leaves out the expenses
/// <see cref="NotCounted"/> (I-053).
/// </summary>
public sealed record MonthBudget(
    string Month,
    string Currency,
    bool Planned,
    string? StartFrom,
    decimal? Total,
    decimal Spent,
    IReadOnlyList<BudgetGroupLine> Groups,
    bool RatesMissing,
    decimal Income,
    IReadOnlyList<BudgetJarLine> Jars,
    SavedMoney Saved,
    IReadOnlyDictionary<string, decimal> JarRates,
    IReadOnlyDictionary<string, decimal> LineRates,
    string? TotalCurrency = null,
    decimal? TotalSpent = null,
    decimal? StartFromTotal = null,
    string? StartFromCurrency = null)
{
    /// <summary>
    /// The incomes added to the month's budget (I-049), the oldest first: the total has them in it, so what was planned
    /// is the total less their sum. None for a month not planned.
    /// </summary>
    public required IReadOnlyList<AddedIncome> Added { get; init; }

    /// <summary>
    /// The month's budget as planned, without what was <see cref="Added"/> to it, in the currency it is kept in
    /// (<see cref="PlannedCurrency"/>, else <see cref="TotalCurrency"/>, else the month's); none without a budget.
    /// </summary>
    public decimal? PlannedTotal { get; init; }

    /// <summary>
    /// I-060: the currency the planned budget is kept in, when the total isn't summed in it: a budget kept in another
    /// currency than the month's with something added to it in a third one (a hryvnia gift in a dollar budget) is summed
    /// in the month's currency, each part on its own: the planned part at today's NBU rate, each part added at the rate
    /// of its day. None otherwise.
    /// </summary>
    public string? PlannedCurrency { get; init; }

    /// <summary>
    /// The month's expenses left out of its budget (I-053), the oldest first: not in <see cref="Spent"/> or any line, but
    /// in the saved money's income − expenses.
    /// </summary>
    public IReadOnlyList<NotCountedExpense> NotCounted { get; init; } = [];

    /// <summary>The month's Taxes line (F-039); none for a person (or a family) without taxes.</summary>
    public MonthTaxLine? Tax { get; init; }
}

/// <summary>
/// Sets one budget of <paramref name="Month"/> (<c>yyyy-MM</c>); no amount removes it. The total's, a group's and a
/// category's budget are kept in <paramref name="Currency"/> (I-041, I-042); none: the report currency (the family's
/// currency for the family's plan). A jar's is always in the jar's.
/// </summary>
public sealed record SetBudgetRequest(string Month, decimal? Amount, string? Currency = null);

/// <summary>
/// Plans <paramref name="Month"/>: with <paramref name="CopyLast"/> as a copy of the last planned month before it (all
/// three levels and the jars, its budget too), otherwise empty with <paramref name="Total"/>, the month's budget, what
/// the person (or the family) expects to earn, kept in <paramref name="Currency"/> (none: the report currency, the
/// family's for the family's plan). Every planned month has its budget (I-044).
/// </summary>
public sealed record StartMonthRequest(string Month, bool CopyLast, decimal? Total = null, string? Currency = null);

public enum BudgetOutcome
{
    Done,

    /// <summary>No such expense group, category or open jar of the person's.</summary>
    NotFound,

    /// <summary>The month is planned already (starting it again would lose its amounts).</summary>
    AlreadyPlanned,

    /// <summary>The month has no plan to delete.</summary>
    NotPlanned,

    /// <summary>
    /// No NBU rate today for the jar's (I-039) or the category budget's (I-041) currency, to count it in the month's
    /// currency.
    /// </summary>
    NoRate,

    /// <summary>The person isn't in a family, so there is no family's budget (F-036).</summary>
    NoFamily,

    /// <summary>
    /// The change would leave a planned month without its budget (I-044): removing it, starting from a month that had
    /// none, or planning a line of a month not planned yet.
    /// </summary>
    BudgetRequired,
}

public sealed record BudgetResult(BudgetOutcome Outcome)
{
    public static readonly BudgetResult Done = new(BudgetOutcome.Done);
}

/// <summary>
/// The person's monthly budget (F-033): personal (no family budget), expense groups and categories only, and the jars' plan (F-034). Implemented
/// with EF Core in Infrastructure.
/// </summary>
public interface IBudgetService
{
    Task<MonthBudget> MonthAsync(Guid userId, DateOnly month, CancellationToken cancellationToken);

    /// <summary>
    /// Plans a month not planned yet: a copy of the last planned one, or empty with <paramref name="total"/> in
    /// <paramref name="currency"/> (I-044).
    /// </summary>
    Task<BudgetResult> StartAsync(
        Guid userId,
        DateOnly month,
        bool copyLast,
        decimal? total,
        string? currency,
        CancellationToken cancellationToken);

    /// <summary>Deletes the month's plan: its total, group and category budgets (owner's review of PR #115).</summary>
    Task<BudgetResult> DeleteAsync(Guid userId, DateOnly month, CancellationToken cancellationToken);

    /// <summary>The month's total, in <paramref name="currency"/> (none: the report currency, I-042).</summary>
    Task<BudgetResult> SetTotalAsync(
        Guid userId, DateOnly month, decimal? amount, string? currency, CancellationToken cancellationToken);

    /// <summary>A group's own budget, in <paramref name="currency"/> (none: the report currency, I-042).</summary>
    Task<BudgetResult> SetGroupAsync(
        Guid userId,
        DateOnly month,
        Guid groupId,
        decimal? amount,
        string? currency,
        CancellationToken cancellationToken);

    /// <summary>A category's budget, in <paramref name="currency"/> (none: the report currency, I-041).</summary>
    Task<BudgetResult> SetCategoryAsync(
        Guid userId,
        DateOnly month,
        Guid categoryId,
        decimal? amount,
        string? currency,
        CancellationToken cancellationToken);

    /// <summary>
    /// What the month plans for an open jar, in the jar's currency (F-034, I-039); within the total at today's rate.
    /// </summary>
    Task<BudgetResult> SetJarAsync(
        Guid userId, DateOnly month, Guid jarId, decimal? amount, CancellationToken cancellationToken);
}
