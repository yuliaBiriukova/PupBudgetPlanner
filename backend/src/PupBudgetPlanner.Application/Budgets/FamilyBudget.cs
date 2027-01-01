using PupBudgetPlanner.Domain.Budgets;
using PupBudgetPlanner.Domain.Categories;
using PupBudgetPlanner.Domain.ExchangeRates;

namespace PupBudgetPlanner.Application.Budgets;

/// <summary>
/// Someone whose spending the family's month shows (F-036): everyone in the family, the viewer first and then the others
/// in the order they joined, and after them anyone who left during the month and spent in it (<paramref name="HasLeft"/>).
/// </summary>
public sealed record FamilyBudgetPerson(Guid Id, string Name, bool IsYou, bool HasLeft);

/// <summary>
/// Who spent what on one line of the family's month (F-036): a group's or category's <paramref name="Id"/> (the viewer's
/// copy), and <paramref name="Spent"/> by person, in the order of <see cref="FamilyMonthBudget.People"/>. A group's adds
/// up to its <see cref="BudgetGroupLine.Spent"/>.
/// </summary>
public sealed record FamilyLineSplit(Guid Id, IReadOnlyList<decimal> Spent);

/// <summary>
/// The family's month on the Budget page (F-036): <paramref name="Month"/> as a person's month reads (its groups and
/// categories the viewer's copies of the Family ones, in the family's currency, and the family's jars (F-037); its income
/// is its members' (B-033), and its saved money both ways, I-043), who spent it,
/// <paramref name="Splits"/> of every group and category and <paramref name="TotalSplit"/> of the month by person, and
/// <paramref name="PrivateMoneyOf"/>: the people some of whose money isn't counted, because it is on a Hidden account or
/// in a private category (Q-017 point 3). Without a family, <paramref name="InFamily"/> is false and the rest empty.
/// </summary>
public sealed record FamilyMonthBudget(
    bool InFamily,
    MonthBudget Month,
    IReadOnlyList<FamilyBudgetPerson> People,
    IReadOnlyList<FamilyLineSplit> Splits,
    IReadOnlyList<decimal> TotalSplit,
    IReadOnlyList<Guid> PrivateMoneyOf);

/// <summary>
/// One person's expenses of one day, one account currency and one Family category (by its link). <paramref name="Kept"/>:
/// on a Hidden account or in a private category or group (F-030), so it never reaches the others and isn't counted.
/// </summary>
public sealed record FamilySpending(
    Guid PersonId, DateOnly Date, string Currency, Guid CategoryLink, decimal Amount, bool Kept = false);

/// <summary>
/// One person's income of one day and one account currency (B-033), in any category. <paramref name="Kept"/>: on a Hidden
/// account or in a private category or group (F-030), so it isn't counted, as spending kept from the family isn't.
/// </summary>
public sealed record FamilyIncome(Guid PersonId, DateOnly Date, string Currency, decimal Amount, bool Kept = false);

/// <summary>
/// When someone was in the family, in Kyiv's days (Q-017 point 6): from the day they joined, until the day they left
/// (none while they are in it).
/// </summary>
public sealed record FamilyStay(DateOnly From, DateOnly? Until)
{
    public bool Covers(DateOnly day) => day >= From && (Until is not { } until || day <= until);
}

/// <summary>
/// Works the family's month out (F-036) from the viewer's copies of the Family groups and categories, the family's
/// plan (by links) and everyone's spending in them. Pure, so it is tested without a database.
/// </summary>
public static class FamilyBudgetBuilder
{
    private static readonly IReadOnlyDictionary<DateOnly, IReadOnlyDictionary<string, decimal>> NoRates =
        new Dictionary<DateOnly, IReadOnlyDictionary<string, decimal>>();

    /// <summary>
    /// The viewer's groups as the family's plan shows them: each of their expense groups that is a Family one
    /// (<paramref name="familyGroupLinks"/>) with only its Family categories (<paramref name="familyCategoryLinks"/>).
    /// Copies: the groups given are left as they are.
    /// </summary>
    public static IReadOnlyList<CategoryGroup> FamilyGroupsOf(
        IEnumerable<CategoryGroup> groups,
        IReadOnlySet<Guid> familyGroupLinks,
        IReadOnlySet<Guid> familyCategoryLinks)
    {
        var shown = new List<CategoryGroup>();
        foreach (var group in groups.Where(group =>
                     group.Kind == CategoryKind.Expense && group.FamilyLink is { } link && familyGroupLinks.Contains(link)))
        {
            var copy = new CategoryGroup
            {
                Id = group.Id,
                UserId = group.UserId,
                Name = group.Name,
                Kind = group.Kind,
                SortOrder = group.SortOrder,
                IsArchived = group.IsArchived,
                FamilyLink = group.FamilyLink,
            };
            foreach (var category in group.Categories.Where(category =>
                         category.FamilyLink is { } link && familyCategoryLinks.Contains(link)))
            {
                copy.Categories.Add(category);
            }

            shown.Add(copy);
        }

        return shown;
    }

    /// <summary>The shapes the plan's rules check, by links: every Family group with its Family categories.</summary>
    public static IReadOnlyList<BudgetGroupShape> ShapesOf(IEnumerable<CategoryGroup> familyGroups) =>
        familyGroups
            .Select(group => new BudgetGroupShape(
                group.FamilyLink!.Value, group.Categories.Select(category => category.FamilyLink!.Value).ToList()))
            .ToList();

    /// <summary>Of one person's spending, what they spent while in the family.</summary>
    public static IEnumerable<FamilySpending> WhileIn(FamilyStay stay, IEnumerable<FamilySpending> spending) =>
        spending.Where(row => stay.Covers(row.Date));

    /// <summary>Of one person's income, what came in while they were in the family (B-033).</summary>
    public static IEnumerable<FamilyIncome> WhileIn(FamilyStay stay, IEnumerable<FamilyIncome> income) =>
        income.Where(row => stay.Covers(row.Date));

    /// <param name="month">The month's first day.</param>
    /// <param name="currency">The family's currency.</param>
    /// <param name="familyGroups">The viewer's copies, from <see cref="FamilyGroupsOf"/>.</param>
    /// <param name="plan">The family's plan of the month; none when it isn't planned.</param>
    /// <param name="startFrom">The last planned month before it, for a month not planned.</param>
    /// <param name="people">Who may have spent, in the order the page lists them.</param>
    /// <param name="spending">Each one's expenses while in the family; those kept from it aren't counted, and say whose
    /// money is private.</param>
    /// <param name="rates">Hryvnias for one unit, by code, per day; a day without them has none.</param>
    /// <param name="lineRates">Today's rates (units of the family's currency for one of each other) for the categories'
    /// budgets kept in other currencies (I-041).</param>
    /// <param name="jars">The family's jars in the plan (F-037), with what everyone set aside in them in the month.</param>
    /// <param name="jarRates">Today's rates for the family's jars in other currencies, as a person's month has them.</param>
    /// <param name="intoJars">The family's month's jar money (I-043), in its currency: what anyone put into the family's
    /// jars by hand during the month and the month's saved money put into them.</param>
    /// <param name="income">Each one's income while in the family (B-033); that kept from the family isn't counted. The
    /// month's income, and its saved money's income − expenses.</param>
    /// <param name="added">The incomes added to the family's month's budget while their owners were in the family
    /// (I-049). They raise it whoever's they are, the owner chose to; one kept from the family is named only to its
    /// owner.</param>
    /// <param name="notCounted">Everyone's expenses in the Family categories left out of the budget (I-053), while in the
    /// family: listed apart, and counted only in the saved money's income − expenses.</param>
    /// <param name="toTaxes">What the members' taxes set aside in the month (F-039), in its currency: no saved money
    /// (B-054).</param>
    public static FamilyMonthBudget Build(
        DateOnly month,
        string currency,
        IReadOnlyList<CategoryGroup> familyGroups,
        FamilyBudgetMonth? plan,
        DateOnly? startFrom,
        IReadOnlyList<FamilyBudgetPerson> people,
        IReadOnlyList<FamilySpending> spending,
        IReadOnlyDictionary<DateOnly, IReadOnlyDictionary<string, decimal>> rates,
        IReadOnlyDictionary<string, decimal>? lineRates = null,
        IReadOnlyList<BudgetJarLine>? jars = null,
        IReadOnlyDictionary<string, decimal>? jarRates = null,
        decimal intoJars = 0,
        IReadOnlyList<FamilyIncome>? income = null,
        IReadOnlyList<IncomeToBudget>? added = null,
        IReadOnlyList<ExpenseLeftOut>? notCounted = null,
        decimal toTaxes = 0)
    {
        // The viewer's copy of each Family category and group, by link
        var categoryOf = familyGroups.SelectMany(group => group.Categories)
            .ToDictionary(category => category.FamilyLink!.Value, category => category.Id);
        var groupOf = familyGroups.ToDictionary(group => group.FamilyLink!.Value, group => group.Id);

        var missing = false;
        var byPerson = new Dictionary<(Guid Person, Guid Category), decimal>();
        foreach (var row in spending.Where(row => !row.Kept))
        {
            if (!categoryOf.TryGetValue(row.CategoryLink, out var categoryId))
            {
                continue;
            }

            decimal amount;
            if (row.Currency == currency)
            {
                amount = row.Amount;
            }
            else
            {
                var rate = rates.TryGetValue(row.Date, out var day) ? Conversion.Rate(row.Currency, currency, day) : null;
                missing |= rate is null;
                amount = row.Amount * rate ?? 0;
            }

            byPerson[(row.PersonId, categoryId)] = byPerson.GetValueOrDefault((row.PersonId, categoryId)) + amount;
        }

        // The plan by the viewer's ids; a line of a group or category the viewer has no copy of isn't shown
        BudgetPlan? budgets = null;
        if (plan is not null)
        {
            var byLinks = plan.PlanAt(currency, lineRates ?? new Dictionary<string, decimal>());
            budgets = new BudgetPlan(
                byLinks.Total,
                byLinks.Groups.Where(group => groupOf.ContainsKey(group.Key))
                    .ToDictionary(group => groupOf[group.Key], group => group.Value),
                byLinks.Categories.Where(category => categoryOf.ContainsKey(category.Key))
                    .ToDictionary(category => categoryOf[category.Key], category => category.Value),
                new Dictionary<Guid, decimal>(),
                (byLinks.Foreign ?? new Dictionary<Guid, ForeignBudget>())
                    .Where(line => categoryOf.ContainsKey(line.Key))
                    .ToDictionary(line => categoryOf[line.Key], line => line.Value),
                byLinks.ForeignTotal,
                (byLinks.ForeignGroups ?? new Dictionary<Guid, ForeignBudget>())
                    .Where(line => groupOf.ContainsKey(line.Key))
                    .ToDictionary(line => groupOf[line.Key], line => line.Value));
        }

        // Everyone's counted expenses by the viewer's category ids; a budget kept in another currency (I-041, I-042)
        // counts them in it, each at the NBU rate of its day
        var rows = spending
            .Where(row => !row.Kept && categoryOf.ContainsKey(row.CategoryLink))
            .Select(row => (row.PersonId,
                Row: new BudgetSpending(row.Date, row.Currency, categoryOf[row.CategoryLink], row.Amount)))
            .ToList();
        var built = BudgetBuilder.Build(
            month,
            currency,
            familyGroups,
            budgets,
            startFrom,
            rows.Select(row => row.Row).ToList(),
            (income ?? []).Where(row => !row.Kept)
                .Select(row => new BudgetSpending(row.Date, row.Currency, Guid.Empty, row.Amount))
                .ToList(),
            rates,
            jars ?? [],
            intoJars,
            jarRates,
            lineRates,
            added: (added ?? [])
                .Select(row => row.Kept && !people.Any(person => person.Id == row.PersonId && person.IsYou)
                    ? row with { Category = null, Note = null }
                    : row)
                .ToList(),
            notCounted: notCounted,
            toTaxes: toTaxes);
        // I-043, B-033: the family's saved money two ways, as a person's: what's left of its budget (its total − all its
        // spending, B-032), and its members' income − all its spending
        built = built with { RatesMissing = missing || built.RatesMissing };

        IReadOnlyList<decimal> SplitOf(IEnumerable<Guid> categoryIds)
        {
            var ids = categoryIds.ToHashSet();
            return people
                .Select(person => byPerson.Where(pair => pair.Key.Person == person.Id && ids.Contains(pair.Key.Category))
                    .Sum(pair => pair.Value))
                .ToList();
        }

        // A line kept in another currency splits in it (I-041, I-042)
        IReadOnlyList<decimal> SplitIn(string? lineCurrency, IEnumerable<Guid> categoryIds)
        {
            if (lineCurrency is null)
            {
                return SplitOf(categoryIds);
            }

            var ids = categoryIds.ToHashSet();
            var unused = false;
            return people
                .Select(person => BudgetBuilder.SpentIn(
                    lineCurrency,
                    rows.Where(row => row.PersonId == person.Id && ids.Contains(row.Row.CategoryId)).Select(row => row.Row),
                    rates,
                    ref unused))
                .ToList();
        }

        var splits = new List<FamilyLineSplit>();
        foreach (var group in built.Groups)
        {
            // As the group's Spent counts it (I-037): with its own budget or nothing planned all of it, otherwise its
            // planned categories'
            var plannedOnly = group.Budget is null && group.Categories.Any(category => category.Budget is not null);
            splits.Add(new FamilyLineSplit(
                group.Id,
                SplitIn(
                    group.Currency,
                    plannedOnly
                        ? group.Categories.Where(category => category.Budget is not null).Select(category => category.Id)
                        : familyGroups.First(shape => shape.Id == group.Id).Categories.Select(category => category.Id))));
            splits.AddRange(group.Categories.Select(category =>
                new FamilyLineSplit(category.Id, SplitIn(category.Currency, [category.Id]))));
        }

        // Whose money is left out (Q-017 point 3): only of the Family categories, so the page says it only when it matters
        var privateMoneyOf = people
            .Where(person => spending.Any(row => row.Kept && row.PersonId == person.Id &&
                                                  categoryOf.ContainsKey(row.CategoryLink)))
            .Select(person => person.Id)
            .ToList();
        return new FamilyMonthBudget(
            true,
            built,
            people,
            splits,
            // Who spent the month: in the family's currency, as the slip's Spent (I-042, owner 2026-12-11)
            SplitOf(categoryOf.Values),
            privateMoneyOf);
    }

    /// <summary>For someone not in a family: nothing to plan together.</summary>
    public static FamilyMonthBudget NoFamily(DateOnly month, string currency) => new(
        false,
        BudgetBuilder.Build(month, currency, [], (BudgetPlan?)null, null, [], [], NoRates, [], 0, null),
        [],
        [],
        [],
        []);
}

/// <summary>
/// The family's monthly budget (F-036): any member reads, plans and changes it; groups and categories are named by the
/// member's own copies of the Family ones. Each change returns <see cref="BudgetOutcome.NoFamily"/> for someone not in a
/// family. Implemented with EF Core in Infrastructure.
/// </summary>
public interface IFamilyBudgetService
{
    Task<FamilyMonthBudget> MonthAsync(Guid userId, DateOnly month, CancellationToken cancellationToken);

    /// <summary>
    /// Plans the family's month: a copy of the family's last planned one, or empty with <paramref name="total"/> in
    /// <paramref name="currency"/>, what the family expects to earn together (I-044).
    /// </summary>
    Task<BudgetResult> StartAsync(
        Guid userId,
        DateOnly month,
        bool copyLast,
        decimal? total,
        string? currency,
        CancellationToken cancellationToken);

    /// <summary>The month's total, in <paramref name="currency"/> (none: the family's currency, I-042).</summary>
    Task<BudgetResult> SetTotalAsync(
        Guid userId, DateOnly month, decimal? amount, string? currency, CancellationToken cancellationToken);

    /// <summary>
    /// A Family group's own budget; <paramref name="groupId"/> is the member's copy of it. Kept in
    /// <paramref name="currency"/> (none: the family's currency, I-042).
    /// </summary>
    Task<BudgetResult> SetGroupAsync(
        Guid userId,
        DateOnly month,
        Guid groupId,
        decimal? amount,
        string? currency,
        CancellationToken cancellationToken);

    /// <summary>
    /// A Family category's budget; <paramref name="categoryId"/> is the member's copy of it. Kept in
    /// <paramref name="currency"/> (none: the family's currency, I-041).
    /// </summary>
    Task<BudgetResult> SetCategoryAsync(
        Guid userId,
        DateOnly month,
        Guid categoryId,
        decimal? amount,
        string? currency,
        CancellationToken cancellationToken);

    /// <summary>
    /// What the month plans for one of the family's open jars, in the jar's currency (F-037); within the total at
    /// today's rate, as in a person's month.
    /// </summary>
    Task<BudgetResult> SetJarAsync(
        Guid userId, DateOnly month, Guid jarId, decimal? amount, CancellationToken cancellationToken);

    /// <summary>
    /// Deletes the family's plan of the month for everyone in it (I-045): its total and every group, category and jar
    /// line. The month is then not planned, as if never started; transactions, jars and money put into them stay.
    /// Anyone in the family may; <see cref="BudgetOutcome.NotPlanned"/> when the month has no plan.
    /// </summary>
    Task<BudgetResult> DeleteAsync(Guid userId, DateOnly month, CancellationToken cancellationToken);
}
