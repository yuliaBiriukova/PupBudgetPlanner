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

    /// <summary>The month's total, in <see cref="TotalCurrency"/>; none when only groups or categories are planned.</summary>
    public decimal? Total { get; private set; }

    /// <summary>
    /// The currency the total is kept in (I-042: "my salary is in dollars"); the person's report currency by default,
    /// kept as it was when the report currency changes. None without a total.
    /// </summary>
    public string? TotalCurrency { get; private set; }

    public DateTimeOffset CreatedAt { get; init; }

    public ICollection<GroupBudget> Groups { get; } = [];

    public ICollection<CategoryBudget> Categories { get; } = [];

    /// <summary>What the month plans to set aside into jars (F-034), within the total (Q-015).</summary>
    public ICollection<JarBudget> Jars { get; } = [];

    /// <summary>The taxed income expected this month (F-039), counted by the taxes until some comes in; copied by a new month.</summary>
    public decimal? TaxExpected { get; private set; }

    /// <summary>The month's taxes typed by hand (F-039), in place of the worked-out sum; for this month only.</summary>
    public decimal? TaxByHand { get; private set; }

    public void SetTaxExpected(decimal? amount) => TaxExpected = amount is { } value ? Money.Whole(value) : null;

    public void SetTaxByHand(decimal? amount) => TaxByHand = amount is { } value ? Money.Whole(value) : null;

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
            TotalCurrency = from?.TotalCurrency,
            TaxExpected = from?.TaxExpected,
        };
        foreach (var group in from?.Groups ?? [])
        {
            started.Groups.Add(new GroupBudget
            {
                BudgetMonthId = started.Id, GroupId = group.GroupId, Amount = group.Amount, Currency = group.Currency,
            });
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

    /// <summary>The currencies the total's, the groups' and the categories' budgets are kept in (I-041, I-042).</summary>
    public IEnumerable<string> LineCurrencies =>
        Groups.Select(group => group.Currency)
            .Concat(Categories.Select(category => category.Currency))
            .Concat(TotalCurrency is { } total ? [total] : [])
            .Distinct();

    /// <summary>
    /// The plan as the rules see it, every amount in <paramref name="currency"/> (the report currency, I-042): the
    /// total, a group's or a category's budget kept in another one is converted by <paramref name="lineRates"/> (units
    /// of <paramref name="currency"/> for one of each other currency, by code), counting as nothing without one (I-041).
    /// A jar in another currency is converted by its <paramref name="jarRates"/> (I-039); a jar without one is in
    /// <paramref name="currency"/>.
    /// </summary>
    public BudgetPlan PlanAt(
        string currency,
        IReadOnlyDictionary<Guid, decimal>? jarRates = null,
        IReadOnlyDictionary<string, decimal>? lineRates = null) => new(
        Total is { } total ? CategoryBudget.InMonth(total, TotalCurrency!, currency, lineRates) : null,
        Groups.ToDictionary(
            group => group.GroupId, group => CategoryBudget.InMonth(group.Amount, group.Currency, currency, lineRates)),
        Categories.ToDictionary(
            category => category.CategoryId,
            category => CategoryBudget.InMonth(category.Amount, category.Currency, currency, lineRates)),
        Jars.ToDictionary(jar => jar.JarId, jar => jar.Amount * (jarRates?.GetValueOrDefault(jar.JarId, 1m) ?? 1m)),
        CategoryBudget.ForeignOf(
            Categories.Select(category => (category.CategoryId, category.Amount, category.Currency)), currency),
        Total is { } kept && TotalCurrency != currency ? new ForeignBudget(kept, TotalCurrency!) : null,
        CategoryBudget.ForeignOf(Groups.Select(group => (group.GroupId, group.Amount, group.Currency)), currency));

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

    /// <summary>Sets the month's total, whole (ADR 0018), in <paramref name="currency"/> (I-042); none removes it.</summary>
    public void SetTotal(decimal? amount, string currency)
    {
        Total = amount is { } value ? Money.Whole(value) : null;
        TotalCurrency = amount is null ? null : currency;
    }

    /// <summary>
    /// Sets a group's own budget, in <paramref name="currency"/> (I-042); none removes it (the group then counts with its
    /// categories' sum).
    /// </summary>
    public void SetGroup(Guid groupId, decimal? amount, string currency)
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
            Groups.Add(new GroupBudget
            {
                BudgetMonthId = Id, GroupId = groupId, Amount = Money.Whole(amount.Value), Currency = currency,
            });
        }
        else
        {
            current.Amount = Money.Whole(amount.Value);
            current.Currency = currency;
        }
    }

    /// <summary>Sets a category's budget, in <paramref name="currency"/> (I-041, I-042); no amount removes it.</summary>
    public void SetCategory(Guid categoryId, decimal? amount, string currency)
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

    /// <summary>In <see cref="Currency"/>.</summary>
    public decimal Amount { get; set; }

    /// <summary>The currency the budget is kept in (I-042): the report currency by default, or another one.</summary>
    public required string Currency { get; set; }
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
    /// The currency the budget is kept in: the report currency by default, or another one ("rent in dollars", I-041);
    /// kept as it was when the report currency changes (I-042).
    /// </summary>
    public required string Currency { get; set; }

    /// <summary>
    /// An amount kept in <paramref name="kept"/> in <paramref name="currency"/> by <paramref name="lineRates"/> (units
    /// of <paramref name="currency"/> for one of each other): as it is when both are the same, nothing in a currency
    /// without a rate.
    /// </summary>
    internal static decimal InMonth(
        decimal amount, string kept, string currency, IReadOnlyDictionary<string, decimal>? lineRates) =>
        kept == currency ? amount
        : lineRates is not null && lineRates.TryGetValue(kept, out var rate) ? amount * rate
        : 0;

    /// <summary>The lines kept in another currency than <paramref name="currency"/>, by their key; none when there are none.</summary>
    internal static IReadOnlyDictionary<Guid, ForeignBudget>? ForeignOf(
        IEnumerable<(Guid Key, decimal Amount, string Currency)> lines, string currency)
    {
        var foreign = lines.Where(line => line.Currency != currency)
            .ToDictionary(line => line.Key, line => new ForeignBudget(line.Amount, line.Currency));
        return foreign.Count == 0 ? null : foreign;
    }
}

/// <summary>
/// A budget as it is kept in another currency than the one the plan is counted in: a category's (I-041), a group's or
/// the month's total (I-042), <c>$1 000</c>.
/// </summary>
public sealed record ForeignBudget(decimal Amount, string Currency);
