using System.Globalization;
using PupBudgetPlanner.Domain;
using PupBudgetPlanner.Domain.Accounts;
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
    /// What was spent in each category whose budget is in another currency (I-041), in that currency: each expense at
    /// the NBU rate of its day, one in that currency as it is. <paramref name="missing"/> is set when a day had no rate.
    /// </summary>
    public static IReadOnlyDictionary<Guid, decimal> SpentInLines(
        BudgetPlan? budgets,
        IEnumerable<BudgetSpending> spending,
        IReadOnlyDictionary<DateOnly, IReadOnlyDictionary<string, decimal>> rates,
        ref bool missing)
    {
        var spent = new Dictionary<Guid, decimal>();
        if (budgets?.Foreign is not { Count: > 0 } foreign)
        {
            return spent;
        }

        foreach (var row in spending)
        {
            if (foreign.TryGetValue(row.CategoryId, out var line))
            {
                spent[row.CategoryId] = spent.GetValueOrDefault(row.CategoryId) +
                                        SpentIn(line.Currency, [row], rates, ref missing);
            }
        }

        return spent;
    }

    /// <summary>
    /// <paramref name="spending"/> in <paramref name="currency"/>: each expense at the NBU rate of its day, one in that
    /// currency as it is (a budget kept in another currency, I-041, I-042). <paramref name="missing"/> is set when a
    /// day had no rate; that expense counts as nothing.
    /// </summary>
    public static decimal SpentIn(
        string currency,
        IEnumerable<BudgetSpending> spending,
        IReadOnlyDictionary<DateOnly, IReadOnlyDictionary<string, decimal>> rates,
        ref bool missing)
    {
        var sum = 0m;
        foreach (var row in spending)
        {
            if (row.Currency == currency)
            {
                sum += row.Amount;
                continue;
            }

            // Through hryvnias, multiplied before divided: 415 ₴ at 41.5 is $10, not $9.99…
            var day = rates.GetValueOrDefault(row.Date);
            var from = day is null ? null : Conversion.Rate(row.Currency, Currencies.Hryvnia, day);
            var to = day is null ? null : Conversion.Rate(currency, Currencies.Hryvnia, day);
            missing |= from is null || to is null;
            sum += from is { } f && to is { } t && t != 0 ? row.Amount * f / t : 0;
        }

        return sum;
    }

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
        IReadOnlyDictionary<string, decimal>? jarRates = null,
        IReadOnlyDictionary<string, decimal>? lineRates = null)
        => Build(
            month,
            currency,
            groups,
            plan?.PlanAt(currency, null, lineRates ?? new Dictionary<string, decimal>()),
            startFrom,
            spending,
            income,
            rates,
            jars,
            savedIntoJars,
            jarRates,
            lineRates);

    /// <summary>
    /// The same from the month's <paramref name="budgets"/> as the rules see them (none: the month isn't planned), by
    /// the ids of <paramref name="groups"/>; the family's month (F-036) comes this way. A category's budget in another
    /// currency (I-041) shows in it, with what was spent in it from <paramref name="spentInLines"/> (worked out from
    /// <paramref name="spending"/> when none); <paramref name="lineRates"/> are today's rates the page converts it with.
    /// A group's own budget and the total kept in another currency (I-042) show in it the same way, with what was spent
    /// against them in it; the saved money stays in <paramref name="currency"/>.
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
        IReadOnlyDictionary<string, decimal>? jarRates,
        IReadOnlyDictionary<string, decimal>? lineRates = null,
        IReadOnlyDictionary<Guid, decimal>? spentInLines = null)
    {
        var missing = false;
        spentInLines ??= SpentInLines(budgets, spending, rates, ref missing);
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

        // What's left of each group's budget in the month's currency, for the saved money (F-034)
        var leftOf = new Dictionary<Guid, decimal>();
        var lines = groups
            .Where(group => group.Kind == CategoryKind.Expense)
            .OrderBy(group => group.SortOrder)
            .Select(group =>
            {
                var categories = group.Categories
                    .OrderBy(category => category.IsArchived)
                    .ThenBy(category => category.SortOrder)
                    .Select(category => budgets?.ForeignOf(category.Id) is { } foreign && foreign.Currency != currency
                        ? new BudgetCategoryLine(
                            category.Id,
                            category.Name,
                            foreign.Amount,
                            spentInLines.GetValueOrDefault(category.Id),
                            foreign.Currency)
                        : new BudgetCategoryLine(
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
                // A group's saved money (F-034): its budget, or without one its categories' sum, less all it spent
                // (I-037: money spent in an unplanned category isn't saved)
                var inside = categories.Sum(line => budgets?.Categories.GetValueOrDefault(line.Id) ?? 0);
                var counted = own ?? inside;
                leftOf[group.Id] = counted > 0 ? Math.Max(0, counted - all) : 0;
                if (budgets?.ForeignGroupOf(group.Id) is { } kept && kept.Currency != currency)
                {
                    // I-042: a group's own budget in another currency counts all its spending in it
                    var rows = spending.Where(row => group.Categories.Any(category => category.Id == row.CategoryId));
                    return new BudgetGroupLine(
                        group.Id,
                        group.Name,
                        kept.Amount,
                        SpentIn(kept.Currency, rows, rates, ref missing),
                        categories,
                        0,
                        kept.Currency);
                }

                return new BudgetGroupLine(group.Id, group.Name, own, measured, categories, all - measured);
            })
            .Where(line => !groups.First(group => group.Id == line.Id).IsArchived ||
                           line.Budget is not null || line.Categories.Count > 0)
            .ToList();

        // I-042: a total in another currency shows in it, with all the month's spending in it
        var foreignTotal = budgets?.ForeignTotal is { } total && total.Currency != currency ? total : null;
        var shown = lines.Select(line => line.Id).ToHashSet();
        return new MonthBudget(
            MonthText(month),
            currency,
            budgets is not null,
            budgets is null && startFrom is { } from ? MonthText(from) : null,
            foreignTotal?.Amount ?? budgets?.Total,
            spent.Values.Sum(),
            lines,
            missing,
            earned,
            jars,
            new SavedMoney(
                budgets is null ? 0 : Money.Whole(leftOf.Where(pair => shown.Contains(pair.Key)).Sum(pair => pair.Value)),
                Money.Whole(earned - spent.Values.Sum()),
                savedIntoJars),
            jarRates ?? new Dictionary<string, decimal>(),
            LineRatesOf(budgets, currency, lineRates),
            foreignTotal?.Currency,
            foreignTotal is null ? null : SpentIn(foreignTotal.Currency, spending, rates, ref missing))
        {
            RatesMissing = missing,
        };
    }

    /// <summary>
    /// Today's rates for the currencies the month's budgets are kept in, the categories' (I-041), the groups' and the
    /// total's (I-042), those of <paramref name="lineRates"/>; the page converts them with these.
    /// </summary>
    private static Dictionary<string, decimal> LineRatesOf(
        BudgetPlan? budgets, string currency, IReadOnlyDictionary<string, decimal>? lineRates)
    {
        var used = (budgets?.Foreign?.Values ?? [])
            .Concat(budgets?.ForeignGroups?.Values ?? [])
            .Concat(budgets?.ForeignTotal is { } total ? [total] : [])
            .Select(line => line.Currency)
            .Where(code => code != currency)
            .ToHashSet();
        return (lineRates ?? new Dictionary<string, decimal>())
            .Where(pair => used.Contains(pair.Key))
            .ToDictionary(pair => pair.Key, pair => pair.Value);
    }

    private static bool IsHidden(CategoryGroup group, Guid categoryId) =>
        group.IsArchived || group.Categories.First(category => category.Id == categoryId).IsArchived;

    /// <summary>The shapes the rules check: every expense group with every category, hidden ones too.</summary>
    public static IReadOnlyList<BudgetGroupShape> ShapesOf(IEnumerable<CategoryGroup> groups) =>
        groups
            .Where(group => group.Kind == CategoryKind.Expense)
            .Select(group => new BudgetGroupShape(group.Id, group.Categories.Select(category => category.Id).ToList()))
            .ToList();
}
