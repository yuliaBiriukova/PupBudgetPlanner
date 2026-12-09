namespace PupBudgetPlanner.Domain.Budgets;

/// <summary>
/// Someone who left a family, or was taken out of it (F-036, Q-017 point 6): their expenses in its Family categories
/// still count in the family's months until the day they left. Leaving makes their categories their own (F-035), so
/// the links their categories had are kept here.
/// </summary>
public sealed class FamilyDeparture
{
    public Guid Id { get; init; }

    public Guid FamilyId { get; init; }

    public Guid UserId { get; init; }

    public DateTimeOffset JoinedAt { get; init; }

    public DateTimeOffset LeftAt { get; init; }

    /// <summary>Their categories that were Family ones when they left, with the link each had.</summary>
    public ICollection<FamilyDepartureCategory> Categories { get; } = [];
}

/// <summary>One of a departed member's categories and the Family link it had (F-036).</summary>
public sealed class FamilyDepartureCategory
{
    public Guid FamilyDepartureId { get; init; }

    public Guid CategoryId { get; init; }

    public Guid FamilyLink { get; init; }
}
