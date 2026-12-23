namespace PupBudgetPlanner.Domain.Jars;

/// <summary>
/// One jar's place in a person's own order of the jars they see (I-056, ADR 0047). Each member of a family has their own,
/// also for the family's jars.
/// </summary>
public sealed class JarPosition
{
    public Guid UserId { get; init; }

    public Guid JarId { get; init; }

    /// <summary>From 0, the first one.</summary>
    public int Position { get; set; }
}

/// <summary>The order a person sees their jars in (I-056), wherever jars are listed.</summary>
public static class JarOrder
{
    /// <summary>
    /// <paramref name="jars"/> in the person's order, by <paramref name="positions"/>; the ones without a place come last,
    /// in the order the person got them, so a new jar is at the end. Someone who hasn't moved a jar yet sees the family's
    /// first, then their own, each oldest first.
    /// </summary>
    public static IReadOnlyList<Jar> Sort(IEnumerable<Jar> jars, IReadOnlyDictionary<Guid, int> positions) =>
        positions.Count == 0
            ? [.. jars.OrderBy(jar => !jar.IsFamily).ThenBy(jar => jar.CreatedAt).ThenBy(jar => jar.Id)]
            :
            [
                .. jars
                    .OrderBy(jar => positions.TryGetValue(jar.Id, out var position) ? position : int.MaxValue)
                    .ThenBy(jar => jar.SharedAt ?? jar.CreatedAt)
                    .ThenBy(jar => jar.Id),
            ];

    /// <summary>
    /// The new order: the <paramref name="asked"/> jars that are among the person's <paramref name="current"/> ones, then
    /// the ones the asker didn't know of (added on another device meanwhile) as they were.
    /// </summary>
    public static IReadOnlyList<Guid> Of(IEnumerable<Guid> asked, IReadOnlyList<Guid> current) =>
        [.. asked.Where(current.Contains).Union(current)];
}
