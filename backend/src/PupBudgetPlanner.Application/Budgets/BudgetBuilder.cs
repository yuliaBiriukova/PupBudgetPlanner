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
/// An income added to the month's budget (I-049) as the database has it: in its account's
/// <paramref name="Currency"/>, with its category's name and note. <paramref name="Kept"/>: on a Hidden account or in a
/// private category or group (F-030), so the family's month names it only to its owner. Money taken out of a jar and
/// added to the budget (I-053) comes the same way, in the jar's currency, <paramref name="FromJar"/>, with the jar's name
/// (<paramref name="Jar"/>; none for another member's own jar, which the family doesn't see) and no category.
/// </summary>
public sealed record IncomeToBudget(
    Guid Id,
    Guid PersonId,
    DateOnly Date,
    string Currency,
    decimal Amount,
    string? Category,
    string? Note,
    bool Kept = false,
    string? Jar = null,
    bool FromJar = false);

/// <summary>
/// An expense left out of the budget (I-053) as the database has it: in its account's <paramref name="Currency"/>, with
/// its category's name and note.
/// </summary>
public sealed record ExpenseLeftOut(
    Guid Id, Guid PersonId, DateOnly Date, string Currency, decimal Amount, string? Category, string? Note);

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
        IReadOnlyDictionary<string, decimal>? lineRates = null,
        IReadOnlyList<IncomeToBudget>? added = null,
        IReadOnlyList<ExpenseLeftOut>? notCounted = null,
        decimal toTaxes = 0)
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
            lineRates,
            added: added,
            notCounted: notCounted,
            toTaxes: toTaxes);

    /// <summary>
    /// The same from the month's <paramref name="budgets"/> as the rules see them (none: the month isn't planned), by
    /// the ids of <paramref name="groups"/>; the family's month (F-036) comes this way. A category's budget in another
    /// currency (I-041) shows in it, with what was spent in it from <paramref name="spentInLines"/> (worked out from
    /// <paramref name="spending"/> when none); <paramref name="lineRates"/> are today's rates the page converts it with.
    /// A group's own budget and the total kept in another currency (I-042) show in it the same way, with what was spent
    /// against them in it; the saved money stays in <paramref name="currency"/>. The incomes <paramref name="added"/> to
    /// the month's budget (I-049) raise its total, each at the NBU rate of its day in the total's currency, and so does
    /// money taken out of a jar to spend (I-053). The expenses <paramref name="notCounted"/> (I-053) aren't in
    /// <paramref name="spending"/>: they are listed apart, and count only in the saved money's income − expenses.
    /// What the month sets aside for taxes, <paramref name="toTaxes"/>, is no saved money (B-054).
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
        IReadOnlyDictionary<Guid, decimal>? spentInLines = null,
        IReadOnlyList<IncomeToBudget>? added = null,
        IReadOnlyList<ExpenseLeftOut>? notCounted = null,
        decimal toTaxes = 0)
    {
        var missing = false;
        // I-049: the incomes added raise the month's budget, in the currency it is kept in. I-060: one kept in another
        // currency than the month's with something added in a third one is summed in the month's, each part on its own
        var kept = budgets?.ForeignTotal is { } keptTotal && keptTotal.Currency != currency ? keptTotal : null;
        var plannedTotal = kept?.Amount ?? budgets?.Total;
        var mixed = kept is not null && (added ?? []).Any(income => income.Currency != kept.Currency);
        var addedLines = budgets is null
            ? []
            : AddedIn(kept is null || mixed ? currency : kept.Currency, added ?? [], rates, ref missing, currency);
        if (budgets is not null && addedLines.Count > 0)
        {
            var sum = addedLines.Sum(line => line.Amount);
            budgets = mixed
                ? budgets with { Total = (budgets.Total ?? 0) + sum, ForeignTotal = null }
                : WithAdded(budgets, sum, currency, lineRates);
        }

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
        // I-053: the expenses left out of the budget, in the month's currency, the oldest first
        var leftOut = (notCounted ?? [])
            .OrderBy(expense => expense.Date)
            .Select(expense => new NotCountedExpense(
                expense.Id,
                expense.PersonId,
                expense.Date,
                expense.Category,
                expense.Note,
                Money.Whole(InCurrency(new BudgetSpending(expense.Date, expense.Currency, Guid.Empty, expense.Amount)))))
            .ToList();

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
        // B-032: what's left of the month is its budget (at today's rate when kept in another currency, I-042) less all
        // it spent, over a group's budget or outside the plan too, and the taxes it set aside (B-054); never below zero
        var leftOfMonth = budgets?.Total is { } monthTotal
            ? Math.Max(0, monthTotal - spent.Values.Sum() - toTaxes)
            : 0;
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
                Money.Whole(leftOfMonth),
                Money.Whole(earned - spent.Values.Sum() - leftOut.Sum(expense => expense.Amount) - toTaxes),
                savedIntoJars,
                toTaxes),
            jarRates ?? new Dictionary<string, decimal>(),
            LineRatesOf(budgets, currency, lineRates, mixed ? kept!.Currency : null),
            foreignTotal?.Currency,
            foreignTotal is null ? null : SpentIn(foreignTotal.Currency, spending, rates, ref missing))
        {
            RatesMissing = missing,
            Added = addedLines,
            NotCounted = leftOut,
            PlannedTotal = plannedTotal,
            PlannedCurrency = mixed ? kept!.Currency : null,
        };
    }

    /// <summary>
    /// The incomes added to the month's budget (I-049) in <paramref name="currency"/>, the one its total is summed in:
    /// each at the NBU rate of its day, whole, so the budget's sum adds up as shown; the oldest first. One without a rate
    /// adds nothing and sets <paramref name="missing"/>. Each says what it came as and, in <paramref name="month"/>'s
    /// currency (the month's; none: <paramref name="currency"/>), what it is there (I-060).
    /// </summary>
    public static IReadOnlyList<AddedIncome> AddedIn(
        string currency,
        IEnumerable<IncomeToBudget> added,
        IReadOnlyDictionary<DateOnly, IReadOnlyDictionary<string, decimal>> rates,
        ref bool missing,
        string? month = null)
    {
        var lines = new List<AddedIncome>();
        foreach (var income in added.OrderBy(income => income.Date))
        {
            BudgetSpending[] row = [new(income.Date, income.Currency, Guid.Empty, income.Amount)];
            var amount = SpentIn(currency, row, rates, ref missing);
            var inMonth = month is null || month == currency ? amount : SpentIn(month, row, rates, ref missing);
            lines.Add(new AddedIncome(
                income.Id, income.PersonId, income.Date, income.Category, income.Note, Money.Whole(amount), income.Jar, income.FromJar)
            {
                Currency = income.Currency,
                Original = income.Amount,
                InMonth = Money.Whole(inMonth),
            });
        }

        return lines;
    }

    /// <summary>
    /// <paramref name="budgets"/> with <paramref name="sum"/> added to its total (I-049), in the currency the total is
    /// kept in: a total kept in another currency counts in the month's at today's rate, as its planned part does.
    /// </summary>
    private static BudgetPlan WithAdded(
        BudgetPlan budgets, decimal sum, string currency, IReadOnlyDictionary<string, decimal>? lineRates)
    {
        if (budgets.ForeignTotal is { } kept && kept.Currency != currency)
        {
            var rate = lineRates?.GetValueOrDefault(kept.Currency) ?? 0;
            return budgets with
            {
                Total = (budgets.Total ?? 0) + (sum * rate),
                ForeignTotal = kept with { Amount = kept.Amount + sum },
            };
        }

        return budgets with { Total = (budgets.Total ?? 0) + sum };
    }

    /// <summary>
    /// Today's rates for the currencies the month's budgets are kept in, the categories' (I-041), the groups' and the
    /// total's (I-042), those of <paramref name="lineRates"/>; the page converts them with these. <paramref name="planned"/>:
    /// the planned total's when the total is summed in the month's currency (I-060), for the budget's editor.
    /// </summary>
    private static Dictionary<string, decimal> LineRatesOf(
        BudgetPlan? budgets, string currency, IReadOnlyDictionary<string, decimal>? lineRates, string? planned = null)
    {
        var used = (budgets?.Foreign?.Values ?? [])
            .Concat(budgets?.ForeignGroups?.Values ?? [])
            .Concat(budgets?.ForeignTotal is { } total ? [total] : [])
            .Select(line => line.Currency)
            .Concat(planned is null ? [] : [planned])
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
