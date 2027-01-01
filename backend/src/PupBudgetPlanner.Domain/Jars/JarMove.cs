namespace PupBudgetPlanner.Domain.Jars;

/// <summary>Why money went into a jar or out of it (F-034): the jar's history names each.</summary>
public enum JarMoveKind
{
    /// <summary>Set aside from an account.</summary>
    PutIn,

    /// <summary>
    /// Given back to the account, free again; with <see cref="JarMove.Month"/>, added to that month's budgets to spend
    /// (I-053): the person's own (<see cref="JarMove.ForOwnMonth"/>) and the family's (<see cref="JarMove.ForFamily"/>).
    /// </summary>
    TakeOut,

    /// <summary>Came from another jar (<see cref="JarMove.OtherJarId"/>), staying on its account.</summary>
    MovedIn,

    /// <summary>Went to another jar (<see cref="JarMove.OtherJarId"/>), staying on its account.</summary>
    MovedOut,

    /// <summary>Part of a month's saved money (<see cref="JarMove.Month"/>), from the Budget page.</summary>
    SavedMoney,
}

/// <summary>
/// Money set aside into a jar (a positive <see cref="Amount"/>) or taken out of it (negative), on one of the jar
/// owner's accounts (F-034). Neither income nor expense: the account's balance doesn't change, only how much of it is
/// free. <see cref="Amount"/> is in the jar's currency, <see cref="AccountAmount"/> in the account's: the same number
/// when they match, otherwise converted at the NBU rate of the day it went in (Q-014, 1). Whole amounts (ADR 0018).
/// </summary>
public sealed class JarMove
{
    public Guid Id { get; init; }

    public Guid JarId { get; init; }

    public Guid AccountId { get; init; }

    /// <summary>The day, Kyiv's.</summary>
    public DateOnly Date { get; init; }

    public JarMoveKind Kind { get; init; }

    public decimal Amount { get; init; }

    public decimal AccountAmount { get; init; }

    /// <summary>The jar money came from or went to, for <see cref="JarMoveKind.MovedIn"/> and <see cref="JarMoveKind.MovedOut"/>.</summary>
    public Guid? OtherJarId { get; init; }

    /// <summary>
    /// The month whose saved money it was (its first day), for <see cref="JarMoveKind.SavedMoney"/>. For
    /// <see cref="JarMoveKind.TakeOut"/>, the month whose budgets the money was added to (I-053), the take-out's own; none
    /// for a take-out that only frees the money. A take-out added to the budget isn't in the month's jar money
    /// (<see cref="JarMoney.PutInDuring"/>), so the money isn't counted twice.
    /// </summary>
    public DateOnly? Month { get; private set; }

    /// <summary>
    /// For <see cref="JarMoveKind.SavedMoney"/>: the family's month's saved money, from its Budget page (I-043), rather
    /// than the account owner's own month's. For a <see cref="JarMoveKind.TakeOut"/> added to the budget (I-053): it raises
    /// the family's month's budget, whichever jar it came from.
    /// </summary>
    public bool ForFamily { get; init; }

    /// <summary>
    /// For a <see cref="JarMoveKind.TakeOut"/> added to the budget (I-053): it raises the account owner's own month's budget.
    /// One take-out raises both months when both are planned (the owner, 2026-12-14).
    /// </summary>
    public bool ForOwnMonth { get; init; }

    /// <summary>
    /// For <see cref="JarMoveKind.PutIn"/>: money earned before its month, left out of the month's jar money and so of its
    /// budget (B-045). The jar and what is free on the account count it as any other.
    /// </summary>
    public bool NotCounted { get; private set; }

    /// <summary>A take-out added to its month's budget (I-053).</summary>
    public bool AddedToBudget => Kind == JarMoveKind.TakeOut && Month is not null;

    public DateTimeOffset CreatedAt { get; init; }

    /// <summary>Changed from the jar's history (B-045); only a <see cref="JarMoveKind.PutIn"/> has the choice.</summary>
    public void LeaveOutOfMonth(bool notCounted) => NotCounted = Kind == JarMoveKind.PutIn && notCounted;

    public static JarMove Of(
        Guid jarId,
        Guid accountId,
        DateOnly date,
        JarMoveKind kind,
        decimal amount,
        decimal accountAmount,
        DateTimeOffset now,
        Guid? otherJarId = null,
        DateOnly? month = null,
        bool forFamily = false,
        bool forOwnMonth = false,
        bool notCounted = false) =>
        new()
        {
            Id = Guid.CreateVersion7(),
            JarId = jarId,
            AccountId = accountId,
            Date = date,
            Kind = kind,
            Amount = Money.Whole(amount),
            AccountAmount = Money.Whole(accountAmount),
            OtherJarId = otherJarId,
            Month = month,
            ForFamily = forFamily,
            ForOwnMonth = forOwnMonth,
            NotCounted = kind == JarMoveKind.PutIn && notCounted,
            CreatedAt = now,
        };
}
