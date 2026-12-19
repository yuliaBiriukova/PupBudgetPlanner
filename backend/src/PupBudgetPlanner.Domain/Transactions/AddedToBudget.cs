namespace PupBudgetPlanner.Domain.Transactions;

/// <summary>
/// Whose month's budget an income raises (I-049: "for unexpected income like gifts"): the person's own, the family's, or
/// both (I-053, the owner's review of PR #148: the box raises every planned month, as money taken out of a jar does).
/// The raise is tied to the income: its amount and day count each time the month is read, so changing the income
/// changes the raise and deleting it takes the raise off.
/// </summary>
public enum AddedToBudget
{
    /// <summary>The person's own month's budget.</summary>
    Mine,

    /// <summary>The family's month's budget (F-036).</summary>
    Family,

    /// <summary>
    /// Both: the person's own month's and the family's. Asked for, it means every one of them that is planned; kept, both
    /// were (I-053).
    /// </summary>
    Both,
}
