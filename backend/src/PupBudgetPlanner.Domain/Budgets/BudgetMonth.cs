namespace PupBudgetPlanner.Domain.Budgets;

/// <summary>
/// One person's plan for one month (F-033): a total for the month and budgets per expense group and category, each
/// optional. The row itself says the month is planned, also when it was started empty. Nothing carries over between
/// months; a new month starts as a copy of the last planned one.
/// </summary>
public sealed class BudgetMonth
{
    public Guid Id { get; init; }

    public Guid UserId { get; init; }

    /// <summary>The month's first day.</summary>
    public DateOnly Month { get; init; }

    /// <summary>The month's total, in the report currency; none when only groups or categories are planned.</summary>
    public decimal? Total { get; private set; }

    public DateTimeOffset CreatedAt { get; init; }

    public ICollection<GroupBudget> Groups { get; } = [];

    public ICollection<CategoryBudget> Categories { get; } = [];

    /// <summary>What the month plans to set aside into jars (F-034), within the total (Q-015).</summary>
    public ICollection<JarBudget> Jars { get; } = [];

    /// <summary>A month planned now, empty or with <paramref name="from"/>'s amounts (all three levels and the jars).</summary>
    public static BudgetMonth Start(Guid userId, DateOnly month, DateTimeOffset now, BudgetMonth? from = null)
    {
        var started = new BudgetMonth
        {
            Id = Guid.CreateVersion7(),
            UserId = userId,
            Month = FirstDayOf(month),
            CreatedAt = now,
            Total = from?.Total,
        };
        foreach (var group in from?.Groups ?? [])
        {
            started.Groups.Add(new GroupBudget { BudgetMonthId = started.Id, GroupId = group.GroupId, Amount = group.Amount });
        }

        foreach (var category in from?.Categories ?? [])
        {
            started.Categories.Add(new CategoryBudget
            {
                BudgetMonthId = started.Id,
                CategoryId = category.CategoryId,
                Amount = category.Amount,
                Currency = category.Currency,
            });
        }

        foreach (var jar in from?.Jars ?? [])
        {
            started.Jars.Add(new JarBudget
            {
                BudgetMonthId = started.Id, JarId = jar.JarId, Amount = jar.Amount, Order = jar.Order,
            });
        }

        return started;
    }

    public static DateOnly FirstDayOf(DateOnly day) => new(day.Year, day.Month, 1);

    /// <summary>The plan as the rules see it, every jar and category in the month's currency.</summary>
    public BudgetPlan Plan => PlanAt(new Dictionary<Guid, decimal>());

    /// <summary>
    /// The plan as the rules see it, a jar in another currency converted by its <paramref name="jarRates"/> (units of the
    /// month's currency for one of the jar's, I-039); a jar without one is in the month's currency. A category's budget
    /// in another currency (I-041) is converted by <paramref name="lineRates"/> (units of the month's currency for one
    /// of each other currency, by code), counting as nothing without one.
    /// </summary>
    public BudgetPlan PlanAt(
        IReadOnlyDictionary<Guid, decimal> jarRates, IReadOnlyDictionary<string, decimal>? lineRates = null) => new(
        Total,
        Groups.ToDictionary(group => group.GroupId, group => group.Amount),
        Categories.ToDictionary(
            category => category.CategoryId,
            category => CategoryBudget.InMonth(category.Amount, category.Currency, lineRates)),
        Jars.ToDictionary(jar => jar.JarId, jar => jar.Amount * jarRates.GetValueOrDefault(jar.JarId, 1m)),
        CategoryBudget.ForeignOf(Categories.Select(category => (category.CategoryId, category.Amount, category.Currency))));

    /// <summary>Sets what the month plans for a jar (F-034); none takes the jar out of the plan.</summary>
    public void SetJar(Guid jarId, decimal? amount)
    {
        var current = Jars.FirstOrDefault(jar => jar.JarId == jarId);
        if (amount is null)
        {
            if (current is not null)
            {
                Jars.Remove(current);
            }

            return;
        }

        if (current is null)
        {
            Jars.Add(new JarBudget
            {
                BudgetMonthId = Id,
                JarId = jarId,
                Amount = Money.Whole(amount.Value),
                Order = Jars.Count == 0 ? 0 : Jars.Max(jar => jar.Order) + 1,
            });
        }
        else
        {
            current.Amount = Money.Whole(amount.Value);
        }
    }

    /// <summary>Sets the month's total, whole (ADR 0018); none removes it.</summary>
    public void SetTotal(decimal? amount) => Total = amount is { } value ? Money.Whole(value) : null;

    /// <summary>Sets a group's own budget; none removes it (the group then counts with its categories' sum).</summary>
    public void SetGroup(Guid groupId, decimal? amount)
    {
        var current = Groups.FirstOrDefault(group => group.GroupId == groupId);
        if (amount is null)
        {
            if (current is not null)
            {
                Groups.Remove(current);
            }

            return;
        }

        if (current is null)
        {
            Groups.Add(new GroupBudget { BudgetMonthId = Id, GroupId = groupId, Amount = Money.Whole(amount.Value) });
        }
        else
        {
            current.Amount = Money.Whole(amount.Value);
        }
    }

    /// <summary>
    /// Sets a category's budget, in <paramref name="currency"/> when it is another than the month's (I-041; none: the
    /// month's); no amount removes it.
    /// </summary>
    public void SetCategory(Guid categoryId, decimal? amount, string? currency = null)
    {
        var current = Categories.FirstOrDefault(category => category.CategoryId == categoryId);
        if (amount is null)
        {
            if (current is not null)
            {
                Categories.Remove(current);
            }

            return;
        }

        if (current is null)
        {
            Categories.Add(new CategoryBudget
            {
                BudgetMonthId = Id, CategoryId = categoryId, Amount = Money.Whole(amount.Value), Currency = currency,
            });
        }
        else
        {
            current.Amount = Money.Whole(amount.Value);
            current.Currency = currency;
        }
    }
}

/// <summary>An expense group's own budget in one month.</summary>
public sealed class GroupBudget
{
    public Guid BudgetMonthId { get; init; }

    public Guid GroupId { get; init; }

    public decimal Amount { get; set; }
}

/// <summary>What one month plans to set aside into a jar (F-034), in the jar's currency (I-039).</summary>
public sealed class JarBudget
{
    public Guid BudgetMonthId { get; init; }

    public Guid JarId { get; init; }

    public decimal Amount { get; set; }

    /// <summary>Where it comes in the plan: the order it was planned in ("Fill by the plan" follows it).</summary>
    public int Order { get; init; }
}

/// <summary>An expense category's budget in one month.</summary>
public sealed class CategoryBudget
{
    public Guid BudgetMonthId { get; init; }

    public Guid CategoryId { get; init; }

    /// <summary>In <see cref="Currency"/>.</summary>
    public decimal Amount { get; set; }

    /// <summary>
    /// The currency the budget is kept in when it is another than the month's ("rent in dollars", I-041); none: the
    /// month's.
    /// </summary>
    public string? Currency { get; set; }

    /// <summary>
    /// An amount kept in <paramref name="currency"/> in the month's currency by <paramref name="lineRates"/>: as it is
    /// in the month's own (no currency, or no rate needed), nothing in a currency without a rate.
    /// </summary>
    internal static decimal InMonth(decimal amount, string? currency, IReadOnlyDictionary<string, decimal>? lineRates) =>
        currency is null ? amount
        : lineRates is not null && lineRates.TryGetValue(currency, out var rate) ? amount * rate
        : lineRates is null ? amount
        : 0;

    /// <summary>The lines kept in another currency than the month's, by their key; none when there are none.</summary>
    internal static IReadOnlyDictionary<Guid, ForeignBudget>? ForeignOf(
        IEnumerable<(Guid Key, decimal Amount, string? Currency)> lines)
    {
        var foreign = lines.Where(line => line.Currency is not null)
            .ToDictionary(line => line.Key, line => new ForeignBudget(line.Amount, line.Currency!));
        return foreign.Count == 0 ? null : foreign;
    }
}

/// <summary>A category's budget as it is kept in another currency than the month's (I-041): <c>$1 000</c>.</summary>
public sealed record ForeignBudget(decimal Amount, string Currency);
