namespace PupBudgetPlanner.Domain.Jars;

/// <summary>A jar's money on one account: in the jar's currency and in the account's.</summary>
public sealed record JarPlace(Guid AccountId, decimal Amount, decimal AccountAmount);

/// <summary>
/// Where jar money lies and what of an account is free (F-034). Pure, so it is tested without a database.
/// </summary>
public static class JarMoney
{
    /// <summary>What is in the jar: everything put in less everything taken out, in its currency.</summary>
    public static decimal SavedIn(IEnumerable<JarMove> moves) => moves.Sum(move => move.Amount);

    /// <summary>A jar's money per account, biggest first; accounts it all went back to are left out.</summary>
    public static IReadOnlyList<JarPlace> PlacesOf(IEnumerable<JarMove> moves) =>
        moves
            .GroupBy(move => move.AccountId)
            .Select(group => new JarPlace(
                group.Key, group.Sum(move => move.Amount), group.Sum(move => move.AccountAmount)))
            .Where(place => place.Amount != 0 || place.AccountAmount != 0)
            .OrderByDescending(place => place.Amount)
            .ToList();

    /// <summary>
    /// What of each account is in jars, in the account's currency, from the moves of the jars still open (a closed
    /// jar's money is free again).
    /// </summary>
    public static IReadOnlyDictionary<Guid, decimal> InJarsOf(IEnumerable<JarMove> openJarsMoves) =>
        openJarsMoves
            .GroupBy(move => move.AccountId)
            .ToDictionary(group => group.Key, group => group.Sum(move => move.AccountAmount));

    /// <summary>
    /// The month's jar money (I-043), what comes out of what's left of it: what was put in by hand during the month
    /// (<see cref="JarMoveKind.PutIn"/> less <see cref="JarMoveKind.TakeOut"/>, by their day) and the month's own saved
    /// money put into jars (<see cref="JarMoveKind.SavedMoney"/> of <paramref name="month"/>, whenever it went in).
    /// Moves between jars don't count, nor a take-out added to the month's budget (I-053): it raises the budget instead;
    /// nor money earned before the month (<see cref="JarMove.NotCounted"/>, B-045).
    /// Never below zero: taking out old savings doesn't make the month bigger.
    /// <paramref name="moves"/> come with their amount in the month's currency; whose they are is picked by the caller.
    /// </summary>
    public static decimal PutInDuring(DateOnly month, IEnumerable<(JarMove Move, decimal InMonth)> moves)
    {
        var last = month.AddMonths(1).AddDays(-1);
        var sum = moves
            .Where(row => row.Move.Kind switch
            {
                JarMoveKind.PutIn or JarMoveKind.TakeOut => !row.Move.AddedToBudget && !row.Move.NotCounted &&
                                                             row.Move.Date >= month && row.Move.Date <= last,
                JarMoveKind.SavedMoney => row.Move.Month == month,
                _ => false,
            })
            .Sum(row => row.InMonth);
        return Math.Max(0, sum);
    }

    /// <summary>
    /// What a jar's plan in <paramref name="month"/> has set aside, in the jar's currency: the month's own saved money,
    /// whenever it went in (B-053), and everything else by its day, moves between jars too. Not a take-out added to the
    /// month's budget (I-053), nor money earned before the month (<see cref="JarMove.NotCounted"/>, B-045). Never below
    /// zero, as the month's jar money: money put in before the month and taken out in it.
    /// </summary>
    public static decimal SetAsideIn(DateOnly month, IEnumerable<JarMove> moves)
    {
        var last = month.AddMonths(1).AddDays(-1);
        var sum = moves
            .Where(move => move.Kind == JarMoveKind.SavedMoney
                ? move.Month == month
                : !move.AddedToBudget && !move.NotCounted && move.Date >= month && move.Date <= last)
            .Sum(move => move.Amount);
        return Math.Max(0, sum);
    }

    /// <summary>
    /// What leaves the account's jar money when <paramref name="amount"/> of the jar's currency is taken out of
    /// <paramref name="place"/>: its share of the account amount, so taking out everything leaves nothing behind even
    /// when the money went in at another rate.
    /// </summary>
    public static decimal AccountShareOf(JarPlace place, decimal amount)
    {
        if (amount >= place.Amount || place.Amount == 0)
        {
            return place.AccountAmount;
        }

        return Money.Whole(amount * place.AccountAmount / place.Amount);
    }
}
