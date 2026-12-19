namespace PupBudgetPlanner.Domain.Jars;

/// <summary>The picture on a jar (F-034): one of Tabler's icons, no paw or dog images.</summary>
public enum JarIcon
{
    Car,
    Home,
    Plane,
    Beach,
    Device,
    Coins,
    Gift,
    School,
}

/// <summary>A jar's colour: one of Mantine's palette colours from the theme, true in both schemes (F-034).</summary>
public enum JarColor
{
    Blue,
    Teal,
    Orange,
    Yellow,
    Pink,
    Gray,
}

/// <summary>What a person writes about a jar: everything but its money.</summary>
public sealed record JarDetails(
    string Name,
    JarIcon Icon,
    JarColor Color,
    string Currency,
    decimal? Goal,
    DateOnly? TargetMonth,
    string? Note);

/// <summary>
/// A saving jar (F-034, ADR 0038): a goal (a car, an apartment) that sets money aside inside the person's real
/// accounts. The money stays where it lies; the jar only says how much of it is meant for the goal. One currency per
/// jar. A person's own, or the family's (F-037, ADR 0041): every member sees a family jar and puts money in from their
/// own accounts; each move is its account owner's. Closed when the goal is used or given up: it leaves the list, its
/// history stays, its money is free.
/// </summary>
public sealed class Jar
{
    public const int NameMaxLength = 40;

    public const int NoteMaxLength = 200;

    public Guid Id { get; init; }

    /// <summary>
    /// Whose jar it is; for a family jar, who started it or shared it with the family (its history says so).
    /// </summary>
    public Guid UserId { get; private set; }

    /// <summary>The family whose jar it is (F-037); none for a person's own.</summary>
    public Guid? FamilyId { get; private set; }

    /// <summary>When it became the family's: when it was started, for one started as the family's.</summary>
    public DateTimeOffset? SharedAt { get; private set; }

    public bool IsFamily => FamilyId is not null;

    /// <summary>
    /// The person's Taxes jar (F-039, ADR 0046): filled by the app with the quarterly taxes, its money worked out from
    /// the quarters rather than moved; money can only be taken out of it by hand. One a person; never the family's.
    /// </summary>
    public bool IsTaxReserve { get; private set; }

    /// <summary>The person's Taxes jar, in hryvnias, made with their first quarterly tax.</summary>
    public static Jar TaxReserve(Guid userId, DateTimeOffset now)
    {
        var jar = Create(userId, new JarDetails("Taxes", JarIcon.Coins, JarColor.Gray, "UAH", null, null, null), now);
        jar.IsTaxReserve = true;
        return jar;
    }

    public string Name { get; private set; } = string.Empty;

    public JarIcon Icon { get; private set; }

    public JarColor Color { get; private set; }

    /// <summary>ISO 4217 code; fixed once money has gone in.</summary>
    public string Currency { get; private set; } = string.Empty;

    /// <summary>The amount saved for, whole (ADR 0018); none for a jar without a goal.</summary>
    public decimal? Goal { get; private set; }

    /// <summary>The month the goal is meant for, as its first day; none without a date.</summary>
    public DateOnly? TargetMonth { get; private set; }

    public string? Note { get; private set; }

    public DateTimeOffset CreatedAt { get; init; }

    public DateTimeOffset? ClosedAt { get; private set; }

    public bool IsClosed => ClosedAt is not null;

    /// <summary>What was written about it: a jar of one's own with the same name is started from it (Q-018 point 4).</summary>
    public JarDetails Details => new(Name, Icon, Color, Currency, Goal, TargetMonth, Note);

    /// <summary>A new jar: the person's own, or with <paramref name="familyId"/> the family's from the start.</summary>
    public static Jar Create(Guid userId, JarDetails details, DateTimeOffset now, Guid? familyId = null)
    {
        var jar = new Jar
        {
            Id = Guid.CreateVersion7(),
            UserId = userId,
            CreatedAt = now,
            FamilyId = familyId,
            SharedAt = familyId is null ? null : now,
        };
        jar.Update(details);
        return jar;
    }

    /// <summary>Whether it was started as the family's, rather than shared with it later.</summary>
    public bool StartedAsFamily => SharedAt == CreatedAt;

    /// <summary>
    /// Shares the person's own jar with their family (Q-018 point 2), with its money and history: the history says its
    /// owner shared it.
    /// </summary>
    public void ShareWith(Guid familyId, DateTimeOffset now)
    {
        FamilyId = familyId;
        SharedAt = now;
    }

    /// <summary>
    /// A family jar becomes <paramref name="userId"/>'s own (Q-018 point 2: only while nobody else has put money in; the
    /// service checks it), or the last one in the family keeps it when they leave (point 4).
    /// </summary>
    public void MakeOwn(Guid userId)
    {
        UserId = userId;
        FamilyId = null;
        SharedAt = null;
    }

    /// <summary>
    /// The one who started a family jar is deleting their account: someone still in the family is named in its place, so
    /// the jar stays with the family.
    /// </summary>
    public void HandTo(Guid userId) => UserId = userId;

    public void Update(JarDetails details)
    {
        Name = details.Name.Trim();
        Icon = details.Icon;
        Color = details.Color;
        Currency = details.Currency;
        Goal = details.Goal is { } goal ? Money.Whole(goal) : null;
        TargetMonth = details.TargetMonth is { } month ? new DateOnly(month.Year, month.Month, 1) : null;
        Note = string.IsNullOrWhiteSpace(details.Note) ? null : details.Note.Trim();
    }

    public void Close(DateTimeOffset now) => ClosedAt ??= now;
}
