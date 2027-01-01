using PupBudgetPlanner.Domain.Accounts;
using PupBudgetPlanner.Domain.Jars;

namespace PupBudgetPlanner.Domain.Taxes;

/// <summary>
/// An account the reserve's money could lie on (B-050). <paramref name="TaxedIncome"/> is the taxed income it took, in
/// hryvnias, so that accounts in different currencies compare.
/// </summary>
public sealed record ReserveAccount(Guid Id, string Currency, bool IsTaxed, decimal TaxedIncome);

/// <summary>
/// A payment of taxes from the reserve: an expense in the tax category, in hryvnias; or, <paramref name="TakenOut"/>,
/// money taken out of the Taxes jar by hand, which draws from a quarter the same way.
/// </summary>
public sealed record ReservePayment(
    Guid TransactionId, DateOnly Date, DateOnly Quarter, decimal Amount, bool TakenOut = false);

/// <summary>
/// A payment as the quarter counts it: what it took from the quarter, and the rest its month pays;
/// <paramref name="TakenOut"/> for money taken out by hand.
/// </summary>
public sealed record QuarterPayment(
    Guid TransactionId, DateOnly Date, decimal Amount, decimal FromReserve, bool TakenOut = false)
{
    /// <summary>What counts against the paying month: the part bigger than what the quarter had left.</summary>
    public decimal InMonth => Amount - FromReserve;
}

/// <summary>A quarter closed and what it held then (ADR 0046): kept, so a later change of income doesn't change it.</summary>
public sealed record ClosedQuarter(DateOnly Quarter, DateOnly ClosedOn, decimal SetAside, bool ByHand);

/// <summary>A due date of the quarter, with the taxes due on it.</summary>
public sealed record QuarterDue(DateOnly Date, IReadOnlyList<string> Taxes);

/// <summary>
/// One quarter of the tax reserve (F-039, ADR 0046): what each of its months set aside, the payments drawn from it,
/// what's left, and whether it's closed. <see cref="Released"/> is what it had left when it closed: free money of the
/// month it closed in.
/// </summary>
public sealed record QuarterMoney(
    DateOnly Quarter,
    IReadOnlyList<(DateOnly Month, decimal Amount)> Months,
    decimal SetAside,
    IReadOnlyList<QuarterPayment> Payments,
    IReadOnlyList<QuarterDue> Due,
    ClosedQuarter? Closed)
{
    public decimal Paid => Payments.Sum(payment => payment.FromReserve);

    /// <summary>What it still holds: nothing once closed.</summary>
    public decimal Left => Closed is null ? Math.Max(0, SetAside - Paid) : 0;

    public decimal Released => Closed is { } closed ? Math.Max(0, closed.SetAside - Paid) : 0;

    /// <summary>The last due date, when it lets go of what's left; none when none of its taxes has a due date.</summary>
    public DateOnly? LastDue => Due.Count == 0 ? null : Due[^1].Date;
}

/// <summary>The tax reserve's quarters, worked out (F-039, ADR 0046). Pure, so it is tested without a database.</summary>
public static class TaxReserve
{
    /// <summary>The quarter's first day for any day in it.</summary>
    public static DateOnly QuarterOf(DateOnly day) => new(day.Year, ((day.Month - 1) / 3 * 3) + 1, 1);

    /// <summary>The quarter's last month (its first day).</summary>
    public static DateOnly LastMonthOf(DateOnly quarter) => QuarterOf(quarter).AddMonths(2);

    /// <summary>
    /// The due dates of <paramref name="quarter"/> for the quarterly taxes that have one, earliest first, each with the
    /// taxes due on it.
    /// </summary>
    public static IReadOnlyList<QuarterDue> DueOf(DateOnly quarter, IEnumerable<Tax> taxes)
    {
        var last = LastMonthOf(quarter);
        return taxes
            .Where(tax => tax.PaidIn(last) == TaxPaid.Quarter && tax.Due is not null)
            .OrderBy(tax => tax.Order)
            .GroupBy(tax => tax.Due!.For(last))
            .OrderBy(group => group.Key)
            .Select(group => new QuarterDue(group.Key, group.Select(tax => tax.Name).ToList()))
            .ToList();
    }

    /// <summary>
    /// The quarter a payment on <paramref name="date"/> draws from by default (owner, 2026-12-18, canvas round 1): the
    /// quarter before its date while that one is open, else its date's own.
    /// </summary>
    public static DateOnly QuarterToPay(DateOnly date, IEnumerable<QuarterMoney> quarters)
    {
        var before = QuarterOf(date).AddMonths(-3);
        return quarters.FirstOrDefault(quarter => quarter.Quarter == before) is { Closed: null } ? before : QuarterOf(date);
    }

    /// <summary>
    /// The quarter's money on <paramref name="today"/>. <paramref name="kept"/>: for a quarter kept open after its
    /// last tax went, what its months up to the month it was kept in had then, in place of theirs; later months add. <paramref name="setAside"/> gives each month's quarterly part
    /// (the months up to today's); <paramref name="payments"/> are the ones that draw from it, in any order;
    /// <paramref name="closed"/> is its row when closed (by hand, or kept when it closed by itself). A quarter not yet
    /// closed closes by itself after its last due date, or once it's over and its money is used up:
    /// <see cref="ShouldClose"/> says when, for the caller to keep.
    /// </summary>
    public static QuarterMoney Of(
        DateOnly quarter,
        DateOnly today,
        Func<DateOnly, decimal> setAside,
        IEnumerable<ReservePayment> payments,
        IEnumerable<Tax> taxes,
        ClosedQuarter? closed,
        KeptQuarter? kept = null)
    {
        var first = QuarterOf(quarter);
        var months = Enumerable.Range(0, 3)
            .Select(index => first.AddMonths(index))
            .Where(month => month <= new DateOnly(today.Year, today.Month, 1))
            .Select(month => (month, setAside(month)))
            .ToList();
        // A quarter kept open holds what its months had up to the month it was kept in, and adds the months after it
        var sum = closed?.SetAside ??
                  (kept is { } held
                      ? held.SetAside + months.Where(month => month.month > held.Through).Sum(month => month.Item2)
                      : months.Sum(month => month.Item2));
        var left = sum;
        var drawn = new List<QuarterPayment>();
        foreach (var payment in payments.Where(payment => payment.Quarter == first)
                     .OrderBy(payment => payment.Date)
                     .ThenBy(payment => payment.TransactionId))
        {
            var fromReserve = Math.Max(0, Math.Min(payment.Amount, left));
            left -= fromReserve;
            drawn.Add(new QuarterPayment(
                payment.TransactionId, payment.Date, payment.Amount, fromReserve, payment.TakenOut));
        }

        return new QuarterMoney(first, months, sum, drawn, DueOf(first, taxes), closed);
    }

    /// <summary>
    /// The account the reserve's money lies on, the first there is (ADR 0046, B-050): the hryvnia taxed account that took
    /// the most taxed income; the account that took the most of it when only its category is taxed or it is in another
    /// currency, a hryvnia one first; the hryvnia account of the last tax payment; a taxed account with no income yet.
    /// None when the person has none of them. <paramref name="accounts"/> are those in use.
    /// </summary>
    public static ReserveAccount? PlaceOf(IReadOnlyCollection<ReserveAccount> accounts, Guid? lastPaidFrom)
    {
        var byIncome = accounts
            .OrderByDescending(account => account.Currency == Currencies.Hryvnia)
            .ThenByDescending(account => account.TaxedIncome)
            .ToList();
        return byIncome.FirstOrDefault(account => account.IsTaxed && account.Currency == Currencies.Hryvnia)
               ?? byIncome.FirstOrDefault(account => account.TaxedIncome > 0)
               ?? byIncome.FirstOrDefault(account =>
                   account.Id == lastPaidFrom && account.Currency == Currencies.Hryvnia)
               ?? byIncome.FirstOrDefault(account => account.IsTaxed);
    }

    /// <summary>
    /// The account of the reserve's money when there is none for it to lie on, or no rate to count it in the account's
    /// currency (B-050): no account has this id, so the jar holds the money and no account shows it.
    /// </summary>
    public static readonly Guid NoAccount = Guid.Empty;

    /// <summary>
    /// The reserve as a jar's moves: one per quarter with money left, on <paramref name="account"/>, where it is counted in
    /// its currency with <paramref name="rate"/>, what one hryvnia is in it.
    /// </summary>
    public static List<JarMove> MovesOf(
        Guid jarId, IEnumerable<QuarterMoney> quarters, ReserveAccount? account, decimal? rate, DateTimeOffset now) =>
        quarters
            .Where(quarter => quarter.Left > 0)
            .Select(quarter => JarMove.Of(
                jarId,
                account is null || rate is null ? NoAccount : account.Id,
                quarter.Quarter,
                JarMoveKind.SavedMoney,
                quarter.Left,
                quarter.Left * (rate ?? 1),
                now))
            .ToList();

    /// <summary>
    /// Whether an open quarter closes by itself on <paramref name="today"/>, and on which day: the day after its last
    /// due date, or the day its money was used up once the quarter is over. None while it stays open.
    /// </summary>
    public static DateOnly? ShouldClose(QuarterMoney quarter, DateOnly today)
    {
        if (quarter.Closed is not null)
        {
            return null;
        }

        if (quarter.LastDue is { } due && today > due)
        {
            return due.AddDays(1);
        }

        var over = LastMonthOf(quarter.Quarter).AddMonths(1);
        if (today >= over && quarter.Payments.Count > 0 && quarter.Paid >= quarter.SetAside)
        {
            var usedUp = quarter.Payments[^1].Date;
            return usedUp < over ? over : usedUp;
        }

        return null;
    }
}
