namespace PupBudgetPlanner.Domain.Budgets;

/// <summary>
/// A family's plan for one month (F-036): a total and budgets per Family group and category, each optional, as a
/// person's (F-033), planned and changed by anyone in the family. Groups and categories are kept by their
/// <see cref="PupBudgetPlanner.Domain.Categories.CategoryGroup.FamilyLink"/> and
/// <see cref="PupBudgetPlanner.Domain.Categories.Category.FamilyLink"/>, which every
/// member's copy carries, so the plan is the same whoever looks at it. A new month starts as a copy of the last planned
/// one. Its amounts are in the family's currency, its owner's report currency.
/// </summary>
public sealed class FamilyBudgetMonth
{
    public Guid Id { get; init; }

    public Guid FamilyId { get; init; }

    /// <summary>The month's first day.</summary>
    public DateOnly Month { get; init; }

    public decimal? Total { get; private set; }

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
        };
        foreach (var group in from?.Groups ?? [])
        {
            started.Groups.Add(new FamilyGroupBudget
            {
                FamilyBudgetMonthId = started.Id, GroupLink = group.GroupLink, Amount = group.Amount,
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

    /// <summary>The plan as the rules see it, by the groups' and categories' links, every line in the family's currency.</summary>
    public BudgetPlan Plan => PlanAt(null);

    /// <summary>
    /// The same with a category's budget in another currency (I-041) converted by <paramref name="lineRates"/> (units of
    /// the family's currency for one of each other, by code), counting as nothing without one; none: as kept. A jar in
    /// another currency is converted by <paramref name="jarRates"/> (by jar), as in a person's month (I-039).
    /// </summary>
    public BudgetPlan PlanAt(
        IReadOnlyDictionary<string, decimal>? lineRates, IReadOnlyDictionary<Guid, decimal>? jarRates = null) => new(
        Total,
        Groups.ToDictionary(group => group.GroupLink, group => group.Amount),
        Categories.ToDictionary(
            category => category.CategoryLink,
            category => CategoryBudget.InMonth(category.Amount, category.Currency, lineRates)),
        Jars.ToDictionary(jar => jar.JarId, jar => jar.Amount * (jarRates?.GetValueOrDefault(jar.JarId, 1m) ?? 1m)),
        CategoryBudget.ForeignOf(
            Categories.Select(category => (category.CategoryLink, category.Amount, category.Currency))));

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

    /// <summary>Sets the month's total, whole (ADR 0018); none removes it.</summary>
    public void SetTotal(decimal? amount) => Total = amount is { } value ? Money.Whole(value) : null;

    /// <summary>Sets a Family group's own budget, by its link; none removes it.</summary>
    public void SetGroup(Guid groupLink, decimal? amount)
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
                FamilyBudgetMonthId = Id, GroupLink = groupLink, Amount = Money.Whole(amount.Value),
            });
        }
        else
        {
            current.Amount = Money.Whole(amount.Value);
        }
    }

    /// <summary>
    /// Sets a Family category's budget, by its link, in <paramref name="currency"/> when it is another than the family's
    /// (I-041); no amount removes it.
    /// </summary>
    public void SetCategory(Guid categoryLink, decimal? amount, string? currency = null)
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

    public decimal Amount { get; set; }
}

/// <summary>A Family category's budget in the family's month, by the category's link.</summary>
public sealed class FamilyCategoryBudget
{
    public Guid FamilyBudgetMonthId { get; init; }

    public Guid CategoryLink { get; init; }

    /// <summary>In <see cref="Currency"/>.</summary>
    public decimal Amount { get; set; }

    /// <summary>Another currency than the family's it is kept in (I-041); none: the family's.</summary>
    public string? Currency { get; set; }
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
