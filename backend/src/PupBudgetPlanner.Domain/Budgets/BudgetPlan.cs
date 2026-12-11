namespace PupBudgetPlanner.Domain.Budgets;

/// <summary>An expense group as the budget rules see it: its id and its categories' ids.</summary>
public sealed record BudgetGroupShape(Guid Id, IReadOnlyCollection<Guid> CategoryIds);

/// <summary>
/// A level that holds more than it may (F-033): a group whose categories' budgets add up to more than its own
/// (<see cref="GroupId"/> set), or groups adding up to more than the month's total (no <see cref="GroupId"/>).
/// <see cref="Inside"/> is what it holds, <see cref="Budget"/> what it may hold; the difference is how much it goes over.
/// For the total, <see cref="Jars"/> is the part of <see cref="Inside"/> planned for jars (F-034). In
/// <see cref="Currency"/> when the level's budget is kept in another currency than the plan is counted in (I-042: a total
/// in dollars), otherwise (none) in that one.
/// </summary>
public sealed record BudgetOverflow(
    Guid? GroupId, decimal Inside, decimal Budget, decimal Jars = 0, string? Currency = null)
{
    public decimal Over => Inside - Budget;

    public bool IsTotal => GroupId is null;
}

/// <summary>
/// A month's plan: the total, the groups' own budgets and the categories' budgets, each optional (F-033), and what it
/// plans for jars (F-034). Pure, so the rules are tested without a database. Every amount is in the currency the plan is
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

    /// <summary>What the month plans to set aside into jars: part of the total (Q-015), not spending.</summary>
    public decimal JarsPlanned => Jars.Values.Sum();

    /// <summary>The sum of a group's categories' budgets.</summary>
    public decimal InsideOf(BudgetGroupShape group) =>
        group.CategoryIds.Sum(id => Categories.GetValueOrDefault(id));

    /// <summary>What a group takes of the total: its own budget, or without one its categories' sum.</summary>
    public decimal TakenBy(BudgetGroupShape group) =>
        Groups.TryGetValue(group.Id, out var own) ? own : InsideOf(group);

    /// <summary>
    /// Each level fits within the one above it: a group's own budget holds its categories' budgets, and the groups (one
    /// without its own counting with its categories' sum) and the jars hold within the total. Every level that doesn't.
    /// </summary>
    public IReadOnlyList<BudgetOverflow> Overflows(IReadOnlyCollection<BudgetGroupShape> groups)
    {
        var overflows = new List<BudgetOverflow>();
        foreach (var group in groups)
        {
            var inside = InsideOf(group);
            if (Groups.TryGetValue(group.Id, out var own) && inside > own)
            {
                overflows.Add(new BudgetOverflow(group.Id, inside, own));
            }
        }

        var planned = groups.Sum(TakenBy) + JarsPlanned;
        if (Total is { } total && planned > total)
        {
            overflows.Add(new BudgetOverflow(null, planned, total, JarsPlanned));
        }

        return overflows;
    }

    /// <summary>
    /// The first level this plan breaks that <paramref name="before"/> kept, or broke by less: a change is refused only for
    /// what it makes worse, so a plan already over (a category moved to another group, F-029) can still be put right one
    /// line at a time. Said in the level's own currency when its budget is kept in another one (I-042).
    /// </summary>
    public BudgetOverflow? WorseThan(BudgetPlan before, IReadOnlyCollection<BudgetGroupShape> groups)
    {
        var earlier = before.Overflows(groups);
        var worse = Overflows(groups).FirstOrDefault(overflow =>
            earlier.FirstOrDefault(old => old.GroupId == overflow.GroupId) is not { } old || overflow.Over > old.Over);
        return worse is null ? null : InOwnCurrency(worse);
    }

    /// <summary>
    /// An overflow of a level whose budget is kept in another currency (I-042) in that currency, at the rate its budget
    /// was converted by; others as they are.
    /// </summary>
    public BudgetOverflow InOwnCurrency(BudgetOverflow overflow)
    {
        var kept = overflow.GroupId is { } groupId ? ForeignGroupOf(groupId) : ForeignTotal;
        if (kept is null || overflow.Budget == 0)
        {
            return overflow;
        }

        var factor = kept.Amount / overflow.Budget;
        return new BudgetOverflow(
            overflow.GroupId, overflow.Inside * factor, kept.Amount, overflow.Jars * factor, kept.Currency);
    }
}
