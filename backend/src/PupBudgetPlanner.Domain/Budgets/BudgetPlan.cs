namespace PupBudgetPlanner.Domain.Budgets;

/// <summary>An expense group as the plan sees it: its id and its categories' ids.</summary>
public sealed record BudgetGroupShape(Guid Id, IReadOnlyCollection<Guid> CategoryIds);

/// <summary>
/// A month's plan: the total, the groups' own budgets and the categories' budgets, each optional (F-033), and what it
/// plans for jars (F-034). It may plan more than a level above holds (I-050): the page warns, nothing is refused. Every amount is in the currency the plan is
/// counted in (the report currency); <see cref="Foreign"/> keeps, for a category's budget in another currency, the
/// amount as it was planned (I-041), and <see cref="ForeignTotal"/> and <see cref="ForeignGroups"/> the same for the
/// total and a group's own budget (I-042).
/// </summary>
public sealed record BudgetPlan(
    decimal? Total,
    IReadOnlyDictionary<Guid, decimal> Groups,
    IReadOnlyDictionary<Guid, decimal> Categories,
    IReadOnlyDictionary<Guid, decimal> Jars,
    IReadOnlyDictionary<Guid, ForeignBudget>? Foreign = null,
    ForeignBudget? ForeignTotal = null,
    IReadOnlyDictionary<Guid, ForeignBudget>? ForeignGroups = null)
{
    /// <summary>A category's budget as planned in another currency; none when it is in the plan's.</summary>
    public ForeignBudget? ForeignOf(Guid categoryId) => Foreign?.GetValueOrDefault(categoryId);

    /// <summary>A group's own budget as planned in another currency; none when it is in the plan's.</summary>
    public ForeignBudget? ForeignGroupOf(Guid groupId) => ForeignGroups?.GetValueOrDefault(groupId);

    /// <summary>A plan without jars.</summary>
    public BudgetPlan(
        decimal? total, IReadOnlyDictionary<Guid, decimal> groups, IReadOnlyDictionary<Guid, decimal> categories)
        : this(total, groups, categories, new Dictionary<Guid, decimal>())
    {
    }
}
