using System.Globalization;
using PupBudgetPlanner.Domain;
using PupBudgetPlanner.Domain.Budgets;
using PupBudgetPlanner.Domain.Categories;
using PupBudgetPlanner.Domain.ExchangeRates;

namespace PupBudgetPlanner.Application.Budgets;

/// <summary>A month's expenses of one day, one account currency and one category, summed by the database.</summary>
public sealed record BudgetSpending(DateOnly Date, string Currency, Guid CategoryId, decimal Amount);

/// <summary>
/// Works the Budget page's month out (F-033) from the person's expense groups, the month's plan and expenses, and the
/// NBU rates of their days. Pure, so it is tested without a database.
/// </summary>
public static class BudgetBuilder
{
    public static string MonthText(DateOnly month) => month.ToString("yyyy-MM", CultureInfo.InvariantCulture);

    /// <summary>
    /// <paramref name="groups"/> are the person's expense groups with every category; hidden ones show only with a
    /// budget or spending. <paramref name="rates"/>: hryvnias for one unit, by code, per day; a day without them has none.
    /// </summary>
    public static MonthBudget Build(
        DateOnly month,
        string currency,
        IReadOnlyList<CategoryGroup> groups,
        BudgetMonth? plan,
        DateOnly? startFrom,
        IReadOnlyList<BudgetSpending> spending,
        IReadOnlyDictionary<DateOnly, IReadOnlyDictionary<string, decimal>> rates)
        => Build(month, currency, groups, plan, startFrom, spending, [], rates, [], 0);

    /// <summary>
    /// With the month's <paramref name="income"/> (summed the same way, for its saved money), its
    /// <paramref name="jars"/> plan and what went into jars from its saved money already (F-034), and today's
    /// <paramref name="jarRates"/> for jars in other currencies (I-039).
    /// </summary>
    public static MonthBudget Build(
        DateOnly month,
        string currency,
        IReadOnlyList<CategoryGroup> groups,
        BudgetMonth? plan,
        DateOnly? startFrom,
        IReadOnlyList<BudgetSpending> spending,
        IReadOnlyList<BudgetSpending> income,
        IReadOnlyDictionary<DateOnly, IReadOnlyDictionary<string, decimal>> rates,
        IReadOnlyList<BudgetJarLine> jars,
        decimal savedIntoJars,
        IReadOnlyDictionary<string, decimal>? jarRates = null)
        => Build(
            month,
            currency,
            groups,
            plan?.Plan,
            startFrom,
            spending,
            income,
            rates,
            jars,
            savedIntoJars,
            jarRates);

    /// <summary>
    /// The same from the month's <paramref name="budgets"/> as the rules see them (none: the month isn't planned), by
    /// the ids of <paramref name="groups"/>; the family's month (F-036) comes this way.
    /// </summary>
    public static MonthBudget Build(
        DateOnly month,
        string currency,
        IReadOnlyList<CategoryGroup> groups,
        BudgetPlan? budgets,
        DateOnly? startFrom,
        IReadOnlyList<BudgetSpending> spending,
        IReadOnlyList<BudgetSpending> income,
        IReadOnlyDictionary<DateOnly, IReadOnlyDictionary<string, decimal>> rates,
        IReadOnlyList<BudgetJarLine> jars,
        decimal savedIntoJars,
        IReadOnlyDictionary<string, decimal>? jarRates)
    {
        var missing = false;
        decimal InCurrency(BudgetSpending row)
        {
            if (row.Currency == currency)
            {
                return row.Amount;
            }

            var rate = rates.TryGetValue(row.Date, out var day) ? Conversion.Rate(row.Currency, currency, day) : null;
            missing |= rate is null;
            return row.Amount * rate ?? 0;
        }

        var spent = new Dictionary<Guid, decimal>();
        foreach (var row in spending)
        {
            spent[row.CategoryId] = spent.GetValueOrDefault(row.CategoryId) + InCurrency(row);
        }

        var earned = income.Sum(InCurrency);

        var lines = groups
            .Where(group => group.Kind == CategoryKind.Expense)
            .OrderBy(group => group.SortOrder)
            .Select(group =>
            {
                var categories = group.Categories
                    .OrderBy(category => category.IsArchived)
                    .ThenBy(category => category.SortOrder)
                    .Select(category => new BudgetCategoryLine(
                        category.Id,
                        category.Name,
                        budgets?.Categories.TryGetValue(category.Id, out var budget) == true ? budget : null,
                        spent.GetValueOrDefault(category.Id)))
                    .Where(line => !IsHidden(group, line.Id) || line.Budget is not null || line.Spent != 0)
                    .ToList();
                var own = budgets?.Groups.TryGetValue(group.Id, out var budget) == true ? budget : (decimal?)null;
                var all = group.Categories.Sum(category => spent.GetValueOrDefault(category.Id));
                // I-037: a group without its own budget, measured against its planned categories' sum, counts only
                // their spending; the rest is shown apart. With its own budget, or nothing planned, it counts all.
                var planned = group.Categories.Where(category => budgets?.Categories.ContainsKey(category.Id) == true)
                    .Sum(category => spent.GetValueOrDefault(category.Id));
                var measured = own is null && categories.Any(line => line.Budget is not null) ? planned : all;
                return new BudgetGroupLine(group.Id, group.Name, own, measured, categories, all - measured);
            })
            .Where(line => !groups.First(group => group.Id == line.Id).IsArchived ||
                           line.Budget is not null || line.Categories.Count > 0)
            .ToList();

        return new MonthBudget(
            MonthText(month),
            currency,
            budgets is not null,
            budgets is null && startFrom is { } from ? MonthText(from) : null,
            budgets?.Total,
            spent.Values.Sum(),
            lines,
            missing,
            earned,
            jars,
            new SavedMoney(
                budgets is null ? 0 : LeftOfBudgets(lines), Money.Whole(earned - spent.Values.Sum()), savedIntoJars),
            jarRates ?? new Dictionary<string, decimal>());
    }

    /// <summary>
    /// What's left of the groups' budgets, nothing over counted (F-034): a group without its own budget counts with its
    /// categories' sum, as on the page, against all its spending (I-037: money spent in an unplanned category isn't
    /// saved); whole.
    /// </summary>
    public static decimal LeftOfBudgets(IEnumerable<BudgetGroupLine> groups) =>
        Money.Whole(groups.Sum(group =>
        {
            var inside = group.Categories.Sum(category => category.Budget ?? 0);
            var budget = group.Budget ?? inside;
            return budget > 0 ? Math.Max(0, budget - group.Spent - group.Unbudgeted) : 0;
        }));

    private static bool IsHidden(CategoryGroup group, Guid categoryId) =>
        group.IsArchived || group.Categories.First(category => category.Id == categoryId).IsArchived;

    /// <summary>The shapes the rules check: every expense group with every category, hidden ones too.</summary>
    public static IReadOnlyList<BudgetGroupShape> ShapesOf(IEnumerable<CategoryGroup> groups) =>
        groups
            .Where(group => group.Kind == CategoryKind.Expense)
            .Select(group => new BudgetGroupShape(group.Id, group.Categories.Select(category => category.Id).ToList()))
            .ToList();
}
