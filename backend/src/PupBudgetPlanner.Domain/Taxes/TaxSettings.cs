namespace PupBudgetPlanner.Domain.Taxes;

/// <summary>
/// A person's tax settings besides the taxes themselves (F-039): the expense category the payments go into (Taxes by
/// default). None until the person sets up taxes.
/// </summary>
public sealed class TaxSettings
{
    public Guid UserId { get; init; }

    public Guid CategoryId { get; set; }
}

/// <summary>
/// A quarter of the tax reserve kept with what it set aside (ADR 0046), so its money never changes after the fact:
/// closed (by hand with *Close the quarter*, or kept when it closed by itself), or still open after the person's taxes
/// were removed (the Taxes jar keeps that money until it's paid or the quarter is closed).
/// </summary>
public sealed class TaxQuarter
{
    public Guid UserId { get; init; }

    /// <summary>The quarter's first day.</summary>
    public DateOnly Quarter { get; init; }

    /// <summary>When it closed; none for a quarter kept open after its taxes were removed.</summary>
    public DateOnly? ClosedOn { get; set; }

    /// <summary>
    /// What its months had set aside when it closed; while it is kept open, what its months up to
    /// <see cref="KeptIn"/> had set aside when its last tax went.
    /// </summary>
    public decimal SetAside { get; set; }

    /// <summary>
    /// For a quarter kept open after its last tax went: the month (its first day) it was kept in. The months after it
    /// are still worked out and added, so taxes set up again fill it.
    /// </summary>
    public DateOnly? KeptIn { get; set; }

    /// <summary>What a quarter kept open holds of its months up to <see cref="KeptIn"/>; none for any other.</summary>
    public KeptQuarter? ToKept() =>
        ClosedOn is null ? new KeptQuarter(SetAside, KeptIn ?? Quarter.AddMonths(2)) : null;

    public bool ByHand { get; set; }

    public ClosedQuarter? ToClosed() => ClosedOn is { } on ? new(Quarter, on, SetAside, ByHand) : null;
}

/// <summary>A quarter kept open after its last tax went: <paramref name="SetAside"/> holds its months up to <paramref name="Through"/>.</summary>
public sealed record KeptQuarter(decimal SetAside, DateOnly Through);
