namespace PupBudgetPlanner.Domain.Budgets;

/// <summary>
/// A family's plan for one month (F-036): a total and budgets per Family group and category, each optional, as a
/// person's (F-033), planned and changed by anyone in the family. Groups and categories are kept by their
/// <see cref="PupBudgetPlanner.Domain.Categories.CategoryGroup.FamilyLink"/> and
/// <see cref="PupBudgetPlanner.Domain.Categories.Category.FamilyLink"/>, which every
/// member's copy carries, so the plan is the same whoever looks at it. A new month starts as a copy of the last planned
/// one. Each amount is kept with its currency (I-042): the family's currency, its owner's report currency, by default.
/// </summary>
public sealed class FamilyBudgetMonth
{
    public Guid Id { get; init; }

    public Guid FamilyId { get; init; }

    /// <summary>The month's first day.</summary>
    public DateOnly Month { get; init; }

    /// <summary>In <see cref="TotalCurrency"/>.</summary>
    public decimal? Total { get; private set; }

    /// <summary>The currency the total is kept in (I-042); none without a total.</summary>
    public string? TotalCurrency { get; private set; }

    public DateTimeOffset CreatedAt { get; init; }

    public ICollection<FamilyGroupBudget> Groups { get; } = [];

    public ICollection<FamilyCategoryBudget> Categories { get; } = [];

    /// <summary>What the month plans to set aside into the family's jars (F-037), within the total, as a person's month.</summary>
    public ICollection<FamilyJarBudget> Jars { get; } = [];

    /// <summary>A month planned now, empty or with <paramref name="from"/>'s amounts.</summary>
    public static FamilyBudgetMonth Start(Guid familyId, DateOnly month, DateTimeOffset now, FamilyBudgetMonth? from = null)
    {
        var started = new FamilyBudgetMonth
        {
            Id = Guid.CreateVersion7(),
            FamilyId = familyId,
            Month = BudgetMonth.FirstDayOf(month),
            CreatedAt = now,
            Total = from?.Total,
            TotalCurrency = from?.TotalCurrency,
        };
        foreach (var group in from?.Groups ?? [])
        {
            started.Groups.Add(new FamilyGroupBudget
            {
                FamilyBudgetMonthId = started.Id,
                GroupLink = group.GroupLink,
                Amount = group.Amount,
                Currency = group.Currency,
            });
        }

        foreach (var category in from?.Categories ?? [])
        {
            started.Categories.Add(new FamilyCategoryBudget
            {
                FamilyBudgetMonthId = started.Id,
                CategoryLink = category.CategoryLink,
                Amount = category.Amount,
                Currency = category.Currency,
            });
        }

        foreach (var jar in from?.Jars ?? [])
        {
            started.Jars.Add(new FamilyJarBudget
            {
                FamilyBudgetMonthId = started.Id, JarId = jar.JarId, Amount = jar.Amount, Order = jar.Order,
            });
        }

        return started;
    }

    /// <summary>The currencies the total's, the groups' and the categories' budgets are kept in (I-041, I-042).</summary>
    public IEnumerable<string> LineCurrencies =>
        Groups.Select(group => group.Currency)
            .Concat(Categories.Select(category => category.Currency))
            .Concat(TotalCurrency is { } total ? [total] : [])
            .Distinct();

    /// <summary>
    /// The plan as the rules see it, by the groups' and categories' links, every amount in <paramref name="currency"/>
    /// (the family's): the total, a group's or a category's budget kept in another one (I-041, I-042) converted by
    /// <paramref name="lineRates"/> (units of <paramref name="currency"/> for one of each other, by code), counting as
    /// nothing without one. A jar in another currency is converted by <paramref name="jarRates"/> (by jar), as in a
    /// person's month (I-039).
    /// </summary>
    public BudgetPlan PlanAt(
        string currency,
        IReadOnlyDictionary<string, decimal>? lineRates = null,
        IReadOnlyDictionary<Guid, decimal>? jarRates = null) => new(
        Total is { } total ? CategoryBudget.InMonth(total, TotalCurrency!, currency, lineRates) : null,
        Groups.ToDictionary(
            group => group.GroupLink, group => CategoryBudget.InMonth(group.Amount, group.Currency, currency, lineRates)),
        Categories.ToDictionary(
            category => category.CategoryLink,
            category => CategoryBudget.InMonth(category.Amount, category.Currency, currency, lineRates)),
        Jars.ToDictionary(jar => jar.JarId, jar => jar.Amount * (jarRates?.GetValueOrDefault(jar.JarId, 1m) ?? 1m)),
        CategoryBudget.ForeignOf(
            Categories.Select(category => (category.CategoryLink, category.Amount, category.Currency)), currency),
        Total is { } kept && TotalCurrency != currency ? new ForeignBudget(kept, TotalCurrency!) : null,
        CategoryBudget.ForeignOf(Groups.Select(group => (group.GroupLink, group.Amount, group.Currency)), currency));

    /// <summary>Sets what the month plans for a family jar, in its currency (F-037); none takes it out of the plan.</summary>
    public void SetJar(Guid jarId, decimal? amount)
    {
        var current = Jars.FirstOrDefault(jar => jar.JarId == jarId);
        if (amount is null)
        {
            if (current is not null)
            {
                Jars.Remove(current);
            }
        }
        else if (current is null)
        {
            Jars.Add(new FamilyJarBudget
            {
                FamilyBudgetMonthId = Id,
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

    /// <summary>Sets a Family group's own budget, by its link, in <paramref name="currency"/>; none removes it.</summary>
    public void SetGroup(Guid groupLink, decimal? amount, string currency)
    {
        var current = Groups.FirstOrDefault(group => group.GroupLink == groupLink);
        if (amount is null)
        {
            if (current is not null)
            {
                Groups.Remove(current);
            }
        }
        else if (current is null)
        {
            Groups.Add(new FamilyGroupBudget
            {
                FamilyBudgetMonthId = Id, GroupLink = groupLink, Amount = Money.Whole(amount.Value), Currency = currency,
            });
        }
        else
        {
            current.Amount = Money.Whole(amount.Value);
            current.Currency = currency;
        }
    }

    /// <summary>
    /// Sets a Family category's budget, by its link, in <paramref name="currency"/> (I-041, I-042); no amount removes it.
    /// </summary>
    public void SetCategory(Guid categoryLink, decimal? amount, string currency)
    {
        var current = Categories.FirstOrDefault(category => category.CategoryLink == categoryLink);
        if (amount is null)
        {
            if (current is not null)
            {
                Categories.Remove(current);
            }
        }
        else if (current is null)
        {
            Categories.Add(new FamilyCategoryBudget
            {
                FamilyBudgetMonthId = Id,
                CategoryLink = categoryLink,
                Amount = Money.Whole(amount.Value),
                Currency = currency,
            });
        }
        else
        {
            current.Amount = Money.Whole(amount.Value);
            current.Currency = currency;
        }
    }
}

/// <summary>A Family group's own budget in the family's month, by the group's link.</summary>
public sealed class FamilyGroupBudget
{
    public Guid FamilyBudgetMonthId { get; init; }

    public Guid GroupLink { get; init; }

    /// <summary>In <see cref="Currency"/>.</summary>
    public decimal Amount { get; set; }

    /// <summary>The currency the budget is kept in (I-042).</summary>
    public required string Currency { get; set; }
}

/// <summary>A Family category's budget in the family's month, by the category's link.</summary>
public sealed class FamilyCategoryBudget
{
    public Guid FamilyBudgetMonthId { get; init; }

    public Guid CategoryLink { get; init; }

    /// <summary>In <see cref="Currency"/>.</summary>
    public decimal Amount { get; set; }

    /// <summary>The currency the budget is kept in: the family's by default, or another one (I-041, I-042).</summary>
    public required string Currency { get; set; }
}

/// <summary>What the family's month plans to set aside into a family jar (F-037), in the jar's currency.</summary>
public sealed class FamilyJarBudget
{
    public Guid FamilyBudgetMonthId { get; init; }

    public Guid JarId { get; init; }

    public decimal Amount { get; set; }

    /// <summary>Where it comes in the plan: the order it was planned in.</summary>
    public int Order { get; init; }
}
