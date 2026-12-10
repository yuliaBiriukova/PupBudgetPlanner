namespace PupBudgetPlanner.Domain.Jars;

/// <summary>
/// One person's part of a family jar (F-037): what is in it on their accounts, in the jar's currency, and where it lies.
/// </summary>
public sealed record JarPart(Guid PersonId, decimal Amount, IReadOnlyList<JarPlace> Places);

/// <summary>
/// Whose money is in a jar (F-037): a move is the person's whose account it is on, so each one's part is what lies on
/// their accounts, and only they can take it out (Q-018). Pure, so it is tested without a database.
/// </summary>
public static class JarParts
{
    /// <summary>
    /// Each person's part, by <paramref name="ownerOf"/> (an account's owner), biggest first; a move on an account not in
    /// it is left out.
    /// </summary>
    public static IReadOnlyList<JarPart> Of(IEnumerable<JarMove> moves, IReadOnlyDictionary<Guid, Guid> ownerOf) =>
        moves
            .Where(move => ownerOf.ContainsKey(move.AccountId))
            .GroupBy(move => ownerOf[move.AccountId])
            .Select(group => new JarPart(group.Key, JarMoney.SavedIn(group), JarMoney.PlacesOf(group)))
            .OrderByDescending(part => part.Amount)
            .ToList();

    /// <summary>
    /// Whether nobody but <paramref name="personId"/> has ever put money in (Q-018 point 2: a family jar becomes one
    /// person's own again only then): every move is on their accounts.
    /// </summary>
    public static bool OnlyOf(IEnumerable<JarMove> moves, IReadOnlyDictionary<Guid, Guid> ownerOf, Guid personId) =>
        moves.All(move => ownerOf.TryGetValue(move.AccountId, out var owner) && owner == personId);

    /// <summary>
    /// The moves that take someone's <paramref name="places"/> out of a family jar when they leave the family (Q-018
    /// point 4): into <paramref name="ownJarId"/>, their own jar with the same name, staying on the same accounts; or,
    /// without one, back to the accounts, free.
    /// </summary>
    public static IReadOnlyList<JarMove> Leaving(
        Guid familyJarId, IEnumerable<JarPlace> places, Guid? ownJarId, DateOnly date, DateTimeOffset now)
    {
        var moves = new List<JarMove>();
        foreach (var place in places.Where(place => place.Amount != 0 || place.AccountAmount != 0))
        {
            if (ownJarId is { } own)
            {
                moves.Add(JarMove.Of(
                    familyJarId, place.AccountId, date, JarMoveKind.MovedOut, -place.Amount, -place.AccountAmount, now,
                    own));
                moves.Add(JarMove.Of(
                    own, place.AccountId, date, JarMoveKind.MovedIn, place.Amount, place.AccountAmount, now,
                    familyJarId));
            }
            else
            {
                moves.Add(JarMove.Of(
                    familyJarId, place.AccountId, date, JarMoveKind.TakeOut, -place.Amount, -place.AccountAmount, now));
            }
        }

        return moves;
    }
}
