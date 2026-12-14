namespace PupBudgetPlanner.Domain.Transactions;

/// <summary>
/// Whose month's budget an income raises (I-049: "for unexpected income like gifts"): the person's own or the family's.
/// The raise is tied to the income: its amount and day count each time the month is read, so changing the income
/// changes the raise and deleting it takes the raise off.
/// </summary>
public enum AddedToBudget
{
    /// <summary>The person's own month's budget.</summary>
    Mine,

    /// <summary>The family's month's budget (F-036).</summary>
    Family,
}
