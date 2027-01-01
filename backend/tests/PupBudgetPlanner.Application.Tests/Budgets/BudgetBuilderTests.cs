using PupBudgetPlanner.Application.Budgets;
using PupBudgetPlanner.Domain.Budgets;
using PupBudgetPlanner.Domain.Categories;
using PupBudgetPlanner.Domain.Jars;

namespace PupBudgetPlanner.Application.Tests.Budgets;

public sealed class BudgetBuilderTests
{
    private static readonly DateOnly November = new(2026, 11, 1);
    private static readonly DateOnly November2 = new(2026, 11, 2);
    private static readonly DateOnly November3 = new(2026, 11, 3);
    private static readonly Guid Person = Guid.CreateVersion7();

    private static readonly Category Food = new() { Id = Guid.CreateVersion7(), Name = "Food", SortOrder = 1 };
    private static readonly Category EatingOut = new() { Id = Guid.CreateVersion7(), Name = "Eating out", SortOrder = 2 };
    private static readonly Category OldCafe =
        new() { Id = Guid.CreateVersion7(), Name = "Old cafe", SortOrder = 3, IsArchived = true };
    private static readonly Category Spotify = new() { Id = Guid.CreateVersion7(), Name = "Spotify", SortOrder = 1 };
    private static readonly Category Salary = new() { Id = Guid.CreateVersion7(), Name = "Salary", SortOrder = 1 };

    private static readonly CategoryGroup Income = GroupOf("Income", CategoryKind.Income, 1, Salary);
    private static readonly CategoryGroup DailyLiving = GroupOf("Daily living", CategoryKind.Expense, 2, Food, EatingOut, OldCafe);
    private static readonly CategoryGroup Subscriptions = GroupOf("Subscriptions", CategoryKind.Expense, 3, Spotify);

    private static readonly CategoryGroup[] Groups = [Income, Subscriptions, DailyLiving];

    /// <summary>A dollar is 41.5 ₴ on the 2nd; the 3rd has no rates.</summary>
    private static readonly Dictionary<DateOnly, IReadOnlyDictionary<string, decimal>> Rates = new()
    {
        [November2] = new Dictionary<string, decimal> { ["USD"] = 41.5m },
    };

    private static CategoryGroup GroupOf(string name, CategoryKind kind, int order, params Category[] categories)
    {
        var group = new CategoryGroup { Id = Guid.CreateVersion7(), Name = name, Kind = kind, SortOrder = order };
        foreach (var category in categories)
        {
            category.GroupId = group.Id;
            group.Categories.Add(category);
        }

        return group;
    }

    private static BudgetMonth Planned()
    {
        var plan = BudgetMonth.Start(Person, November, DateTimeOffset.UnixEpoch);
        plan.SetTotal(30_000, "UAH");
        plan.SetGroup(DailyLiving.Id, 20_000, "UAH");
        plan.SetCategory(Food.Id, 12_000, "UAH");
        return plan;
    }

    [Fact]
    public void Spent_is_in_the_report_currency_at_each_days_rate_per_category_group_and_month()
    {
        var spending = new BudgetSpending[]
        {
            new(November2, "UAH", Food.Id, 1_000),
            new(November2, "USD", Spotify.Id, 10),
            new(November2, "UAH", EatingOut.Id, 400),
        };

        var budget = BudgetBuilder.Build(November, "UAH", Groups, Planned(), null, spending, Rates);

        budget.Month.Should().Be("2026-11");
        budget.Planned.Should().BeTrue();
        budget.StartFrom.Should().BeNull();
        budget.Total.Should().Be(30_000);
        budget.Spent.Should().Be(1_000 + 415 + 400);
        budget.RatesMissing.Should().BeFalse();

        // Expense groups only, in their order; a group's spending counts all its categories, with a budget or not
        budget.Groups.Select(group => group.Name).Should().Equal("Daily living", "Subscriptions");
        var daily = budget.Groups[0];
        daily.Budget.Should().Be(20_000);
        daily.Spent.Should().Be(1_400);
        daily.Unbudgeted.Should().Be(0);
        daily.Categories.Should().Equal(
            new BudgetCategoryLine(Food.Id, "Food", 12_000, 1_000),
            new BudgetCategoryLine(EatingOut.Id, "Eating out", null, 400));
        budget.Groups[1].Budget.Should().BeNull();
        budget.Groups[1].Spent.Should().Be(415);
        budget.Groups[1].Unbudgeted.Should().Be(0);
    }

    [Fact]
    public void A_hidden_category_shows_only_with_a_budget_or_spending()
    {
        var spending = new BudgetSpending[] { new(November2, "UAH", OldCafe.Id, 90) };

        var budget = BudgetBuilder.Build(November, "UAH", Groups, Planned(), null, spending, Rates);

        budget.Groups[0].Categories.Select(category => category.Name).Should().Equal("Food", "Eating out", "Old cafe");
        BudgetBuilder.Build(November, "UAH", Groups, Planned(), null, [], Rates)
            .Groups[0].Categories.Select(category => category.Name).Should().Equal("Food", "Eating out");
    }

    [Fact]
    public void Spending_without_a_rate_is_left_out_and_said_so()
    {
        var spending = new BudgetSpending[] { new(November3, "USD", Spotify.Id, 10), new(November3, "UAH", Food.Id, 50) };

        var budget = BudgetBuilder.Build(November, "UAH", Groups, Planned(), null, spending, Rates);

        budget.Spent.Should().Be(50);
        budget.RatesMissing.Should().BeTrue();
    }

    [Fact]
    public void A_month_not_planned_has_no_amounts_and_names_the_last_planned_one()
    {
        var budget = BudgetBuilder.Build(
            November, "UAH", Groups, null, new DateOnly(2026, 10, 1), [new(November2, "UAH", Food.Id, 70)], Rates);

        budget.Planned.Should().BeFalse();
        budget.StartFrom.Should().Be("2026-10");
        budget.Total.Should().BeNull();
        budget.Spent.Should().Be(70);
        budget.Groups.SelectMany(group => group.Categories).Should().OnlyContain(category => category.Budget == null);
        budget.Groups.Should().OnlyContain(group => group.Budget == null);
    }

    [Fact]
    public void The_rules_check_every_expense_group_with_every_category_hidden_ones_too()
    {
        var shapes = BudgetBuilder.ShapesOf(Groups);

        shapes.Select(shape => shape.Id).Should().BeEquivalentTo([DailyLiving.Id, Subscriptions.Id]);
        shapes.Single(shape => shape.Id == DailyLiving.Id).CategoryIds
            .Should().BeEquivalentTo([Food.Id, EatingOut.Id, OldCafe.Id]);
    }

    [Fact]
    public void Saved_money_is_whats_left_of_the_months_budget_and_income_minus_expenses()
    {
        var spending = new BudgetSpending[]
        {
            new(November2, "UAH", Food.Id, 1_000),
            new(November2, "USD", Spotify.Id, 10),
            new(November2, "UAH", EatingOut.Id, 400),
        };
        var income = new BudgetSpending[]
        {
            new(November2, "UAH", Guid.Empty, 52_000),
            new(November2, "USD", Guid.Empty, 100),
        };
        var car = new BudgetJarLine(Guid.CreateVersion7(), "Car", JarIcon.Car, JarColor.Blue, "UAH", 15_000, 5_000, false);

        var budget = BudgetBuilder.Build(
            November, "UAH", Groups, Planned(), null, spending, income, Rates, [car], 2_000);

        budget.Income.Should().Be(52_000 + 4_150);
        budget.Jars.Should().Equal(car);
        // B-032: the month's 30 000 less all it spent, Subscriptions' 415 ₴ outside the plan too
        budget.Saved.Should().Be(new SavedMoney(30_000 - 1_815, 52_000 + 4_150 - 1_815, 2_000, 0));
    }

    [Fact]
    public void A_group_over_its_budget_takes_from_whats_left_of_the_month()
    {
        var plan = Planned();
        plan.SetGroup(Subscriptions.Id, 300, "UAH");
        var spending = new BudgetSpending[] { new(November2, "UAH", Spotify.Id, 500), new(November2, "UAH", Food.Id, 5_000) };

        var budget = BudgetBuilder.Build(November, "UAH", Groups, plan, null, spending, [], Rates, [], 0);

        budget.Saved.LeftOfBudgets.Should().Be(30_000 - 5_500);
        budget.Saved.Net.Should().Be(-5_500);
    }

    /// <summary>
    /// B-032: Food 10 000 and Car 3 000 of a 13 000 month; 6 000 on Food, 5 000 on Car and 3 000 on Entertainment,
    /// which has no budget. Food's 4 000 left is not saved: the month spent 14 000 of its 13 000.
    /// </summary>
    [Fact]
    public void Overspending_and_spending_outside_the_plan_leave_nothing_saved()
    {
        var food = new Category { Id = Guid.CreateVersion7(), Name = "Groceries", SortOrder = 1 };
        var fuel = new Category { Id = Guid.CreateVersion7(), Name = "Fuel", SortOrder = 1 };
        var cinema = new Category { Id = Guid.CreateVersion7(), Name = "Cinema", SortOrder = 1 };
        CategoryGroup[] groups =
        [
            GroupOf("Food", CategoryKind.Expense, 1, food),
            GroupOf("Car", CategoryKind.Expense, 2, fuel),
            GroupOf("Entertainment", CategoryKind.Expense, 3, cinema),
        ];
        var plan = BudgetMonth.Start(Person, November, DateTimeOffset.UnixEpoch);
        plan.SetTotal(13_000, "UAH");
        plan.SetGroup(groups[0].Id, 10_000, "UAH");
        plan.SetGroup(groups[1].Id, 3_000, "UAH");
        var spending = new BudgetSpending[]
        {
            new(November2, "UAH", food.Id, 6_000),
            new(November2, "UAH", fuel.Id, 5_000),
            new(November2, "UAH", cinema.Id, 3_000),
        };

        var budget = BudgetBuilder.Build(November, "UAH", groups, plan, null, spending, [], Rates, [], 0);

        budget.Saved.LeftOfBudgets.Should().Be(0);
    }

    [Fact]
    public void Whats_left_of_the_month_is_its_budget_less_all_its_spending_wherever_it_went()
    {
        var plan = BudgetMonth.Start(Person, November, DateTimeOffset.UnixEpoch);
        plan.SetTotal(13_000, "UAH");
        plan.SetCategory(Food.Id, 10_000, "UAH");
        var spending = new BudgetSpending[]
        {
            new(November2, "UAH", Food.Id, 6_000),
            new(November2, "UAH", EatingOut.Id, 1_000),
            new(November2, "USD", Spotify.Id, 10),
        };

        var budget = BudgetBuilder.Build(November, "UAH", Groups, plan, null, spending, [], Rates, [], 0);

        // Nothing is planned in Subscriptions and Eating out: their spending counts all the same
        budget.Saved.LeftOfBudgets.Should().Be(13_000 - 6_000 - 1_000 - 415);
    }

    [Fact]
    public void A_month_not_planned_has_nothing_left_of_budgets()
    {
        var budget = BudgetBuilder.Build(
            November, "UAH", Groups, null, null, [], [new(November2, "UAH", Guid.Empty, 1_000)], Rates, [], 0);

        budget.Saved.Should().Be(new SavedMoney(0, 1_000, 0, 0));
    }

    /// <summary>I-037: only one category planned, and spending in the others (a hidden one too).</summary>
    [Fact]
    public void A_group_without_its_own_budget_counts_only_its_planned_categories()
    {
        var plan = BudgetMonth.Start(Person, November, DateTimeOffset.UnixEpoch);
        plan.SetTotal(1_000, "UAH");
        plan.SetCategory(Food.Id, 1_000, "UAH");
        var spending = new BudgetSpending[]
        {
            new(November2, "UAH", Food.Id, 600),
            new(November2, "UAH", EatingOut.Id, 400),
            new(November2, "UAH", OldCafe.Id, 50),
        };

        var budget = BudgetBuilder.Build(November, "UAH", Groups, plan, null, spending, [], Rates, [], 0);

        var daily = budget.Groups.Single(group => group.Id == DailyLiving.Id);
        daily.Budget.Should().BeNull();
        daily.Spent.Should().Be(600);
        daily.Unbudgeted.Should().Be(450);
        // The month counts all of it, and so does what's left of the budgets: 1 000 − 1 050 leaves nothing, not 400
        budget.Spent.Should().Be(1_050);
        budget.Saved.LeftOfBudgets.Should().Be(0);
    }

    [Fact]
    public void A_group_with_its_own_budget_still_counts_all_its_categories()
    {
        var plan = BudgetMonth.Start(Person, November, DateTimeOffset.UnixEpoch);
        plan.SetTotal(2_000, "UAH");
        plan.SetGroup(DailyLiving.Id, 2_000, "UAH");
        plan.SetCategory(Food.Id, 1_000, "UAH");
        var spending = new BudgetSpending[] { new(November2, "UAH", Food.Id, 600), new(November2, "UAH", EatingOut.Id, 400) };

        var budget = BudgetBuilder.Build(November, "UAH", Groups, plan, null, spending, [], Rates, [], 0);

        var daily = budget.Groups.Single(group => group.Id == DailyLiving.Id);
        daily.Spent.Should().Be(1_000);
        daily.Unbudgeted.Should().Be(0);
        budget.Saved.LeftOfBudgets.Should().Be(1_000);
    }

    [Theory]
    [InlineData(300, 700, 900)]
    [InlineData(1_100, 0, 100)]
    public void Money_set_aside_for_taxes_is_no_saved_money(int taxes, int left, int net)
    {
        var plan = BudgetMonth.Start(Person, November, DateTimeOffset.UnixEpoch);
        plan.SetTotal(2_000, "UAH");
        var spending = new BudgetSpending[] { new(November2, "UAH", Food.Id, 1_000) };
        var income = new BudgetSpending[] { new(November2, "UAH", Guid.Empty, 2_200) };

        var budget = BudgetBuilder.Build(
            November, "UAH", Groups, plan, null, spending, income, Rates, [], 50, toTaxes: taxes);

        // B-054: 2 000 − 1 000 and 2 200 − 1 000, both less the taxes, which aren't money put into jars
        budget.Saved.Should().Be(new SavedMoney(left, net, 50, taxes));
    }

    [Fact]
    public void A_dollar_jar_comes_in_its_own_currency_with_todays_rates()
    {
        var pillow = new BudgetJarLine(Guid.CreateVersion7(), "Pillow", JarIcon.Coins, JarColor.Teal, "USD", 100, 40, false);
        var jarRates = new Dictionary<string, decimal> { ["USD"] = 41.35m };

        var budget = BudgetBuilder.Build(
            November, "UAH", Groups, Planned(), null, [], [], Rates, [pillow], 4_135, jarRates);

        budget.Jars.Should().Equal(pillow);
        budget.JarRates.Should().Equal(jarRates);
        budget.Saved.IntoJars.Should().Be(4_135);
    }

    [Fact]
    public void A_categorys_budget_in_dollars_shows_in_dollars_with_whats_spent_at_each_days_rate()
    {
        var plan = BudgetMonth.Start(Person, November, DateTimeOffset.UnixEpoch);
        plan.SetTotal(30_000, "UAH");
        plan.SetCategory(Spotify.Id, 50, "USD");
        var spending = new BudgetSpending[]
        {
            new(November2, "UAH", Spotify.Id, 415),
            new(November2, "USD", Spotify.Id, 5),
        };
        var today = new Dictionary<string, decimal> { ["USD"] = 42m };

        var budget = BudgetBuilder.Build(
            November, "UAH", Groups, plan, null, spending, [], Rates, [], 0, null, today);

        var subscriptions = budget.Groups.Single(group => group.Id == Subscriptions.Id);
        subscriptions.Categories.Should().ContainSingle().Which.Should()
            .Be(new BudgetCategoryLine(Spotify.Id, "Spotify", 50, 15, "USD"));
        // The group and the month count in hryvnias, the budget at today's rate
        subscriptions.Spent.Should().Be(415 + 5 * 41.5m);
        budget.Spent.Should().Be(415 + 5 * 41.5m);
        budget.LineRates.Should().Equal(today);
        budget.Saved.LeftOfBudgets.Should().Be(Money(30_000 - (415 + 5 * 41.5m)));
        budget.RatesMissing.Should().BeFalse();
    }

    [Fact]
    public void Spending_in_a_dollar_budget_on_a_day_without_rates_is_left_out_and_said_so()
    {
        var plan = BudgetMonth.Start(Person, November, DateTimeOffset.UnixEpoch);
        plan.SetCategory(Food.Id, 300, "USD");

        var budget = BudgetBuilder.Build(
            November,
            "UAH",
            Groups,
            plan,
            null,
            [new BudgetSpending(November3, "UAH", Food.Id, 4_200)],
            [],
            Rates,
            [],
            0,
            null,
            new Dictionary<string, decimal> { ["USD"] = 42m });

        budget.Groups.Single(group => group.Id == DailyLiving.Id).Categories
            .Single(category => category.Id == Food.Id).Should().BeEquivalentTo(new { Budget = 300m, Spent = 0m, Currency = "USD" });
        budget.RatesMissing.Should().BeTrue();
    }

    [Fact]
    public void A_total_in_dollars_shows_in_dollars_with_all_the_spending_at_each_days_rate()
    {
        var plan = BudgetMonth.Start(Person, November, DateTimeOffset.UnixEpoch);
        plan.SetTotal(2_000, "USD");
        plan.SetCategory(Food.Id, 12_000, "UAH");
        var spending = new BudgetSpending[]
        {
            new(November2, "UAH", Food.Id, 4_150),
            new(November2, "USD", Spotify.Id, 10),
        };
        var today = new Dictionary<string, decimal> { ["USD"] = 42m };

        var budget = BudgetBuilder.Build(
            November, "UAH", Groups, plan, null, spending, [], Rates, [], 0, null, today);

        budget.Total.Should().Be(2_000);
        budget.TotalCurrency.Should().Be("USD");
        budget.TotalSpent.Should().Be(100 + 10);
        // The month's own numbers stay in hryvnias
        budget.Spent.Should().Be(4_150 + 415);
        budget.LineRates.Should().Equal(today);
        budget.RatesMissing.Should().BeFalse();
    }

    [Fact]
    public void A_groups_budget_in_dollars_shows_in_dollars_and_its_saved_money_in_hryvnias()
    {
        var plan = BudgetMonth.Start(Person, November, DateTimeOffset.UnixEpoch);
        plan.SetTotal(300, "USD");
        plan.SetGroup(DailyLiving.Id, 300, "USD");
        plan.SetCategory(Food.Id, 4_200, "UAH");
        var spending = new BudgetSpending[]
        {
            new(November2, "UAH", Food.Id, 4_150),
            new(November2, "UAH", EatingOut.Id, 830),
        };
        var today = new Dictionary<string, decimal> { ["USD"] = 42m };

        var budget = BudgetBuilder.Build(
            November, "UAH", Groups, plan, null, spending, [], Rates, [], 0, null, today);

        var daily = budget.Groups.Single(group => group.Id == DailyLiving.Id);
        daily.Should().BeEquivalentTo(new { Budget = 300m, Spent = 120m, Unbudgeted = 0m, Currency = "USD" });
        // Food's budget stays in hryvnias
        daily.Categories.Single(category => category.Id == Food.Id).Should()
            .BeEquivalentTo(new { Budget = 4_200m, Spent = 4_150m, Currency = (string?)null });
        budget.LineRates.Should().Equal(today);
        // B-032: the total in dollars at today's rate, less the spending in hryvnias
        budget.Saved.LeftOfBudgets.Should().Be(300 * 42 - 4_150 - 830);
    }

    [Fact]
    public void A_plan_in_hryvnias_read_in_dollars_keeps_its_amounts()
    {
        var plan = BudgetMonth.Start(Person, November, DateTimeOffset.UnixEpoch);
        plan.SetTotal(30_000, "UAH");
        plan.SetGroup(DailyLiving.Id, 20_000, "UAH");
        var today = new Dictionary<string, decimal> { ["UAH"] = 0.025m };

        var budget = BudgetBuilder.Build(November, "USD", Groups, plan, null, [], [], Rates, [], 0, null, today);

        budget.Total.Should().Be(30_000);
        budget.TotalCurrency.Should().Be("UAH");
        budget.Groups.Single(group => group.Id == DailyLiving.Id).Should()
            .BeEquivalentTo(new { Budget = 20_000m, Currency = "UAH" });
        // B-032: the 30 000 ₴ total at today's rate
        budget.Saved.LeftOfBudgets.Should().Be(750);
    }

    [Fact]
    public void An_income_added_raises_the_months_budget_and_says_so()
    {
        // I-049: 30 000 ₴ planned, a 2 000 ₴ gift and $50 at 41.5 ₴ added
        IncomeToBudget[] added =
        [
            new(Guid.CreateVersion7(), Person, November2, "USD", 50, "Salary", null),
            new(Guid.CreateVersion7(), Person, November, "UAH", 2_000, "Gifts", "From mom"),
        ];
        var spending = new BudgetSpending[] { new(November2, "UAH", Food.Id, 1_000) };

        var budget = BudgetBuilder.Build(
            November, "UAH", Groups, Planned(), null, spending, [], Rates, [], 0, added: added);

        budget.Total.Should().Be(30_000 + 2_000 + 2_075);
        // The oldest first, each in the budget's currency at its day's rate
        budget.Added.Select(line => (line.Category, line.Note, line.Amount)).Should().Equal(
            ("Gifts", "From mom", 2_000m), ("Salary", (string?)null, 2_075m));
        budget.Added[0].PersonId.Should().Be(Person);
        // What's left of the month counts the raised budget
        budget.Saved.LeftOfBudgets.Should().Be(30_000 + 2_000 + 2_075 - 1_000);
        budget.RatesMissing.Should().BeFalse();
    }

    [Fact]
    public void An_income_in_dollars_added_to_a_budget_in_dollars_adds_in_dollars()
    {
        var plan = BudgetMonth.Start(Person, November, DateTimeOffset.UnixEpoch);
        plan.SetTotal(1_000, "USD");
        IncomeToBudget[] added = [new(Guid.CreateVersion7(), Person, November2, "USD", 100, "Bonus", null)];
        var today = new Dictionary<string, decimal> { ["USD"] = 42m };

        var budget = BudgetBuilder.Build(
            November, "UAH", Groups, plan, null, [], [], Rates, [], 0, null, today, added);

        budget.Total.Should().Be(1_100);
        budget.TotalCurrency.Should().Be("USD");
        budget.PlannedTotal.Should().Be(1_000);
        budget.PlannedCurrency.Should().BeNull();
        budget.Added.Single().Should().BeEquivalentTo(new { Amount = 100m, Currency = "USD", Original = 100m, InMonth = 4_150m });
        // In hryvnias at today's rate, as the planned part
        budget.Saved.LeftOfBudgets.Should().Be(1_100 * 42);
    }

    [Fact]
    public void An_income_in_hryvnias_added_to_a_budget_in_dollars_sums_it_in_hryvnias()
    {
        // I-060: $1 000 planned at today's 42 ₴ and a 2 000 ₴ gift, each in hryvnias on its own
        var plan = BudgetMonth.Start(Person, November, DateTimeOffset.UnixEpoch);
        plan.SetTotal(1_000, "USD");
        IncomeToBudget[] added = [new(Guid.CreateVersion7(), Person, November2, "UAH", 2_000, "Gifts", null)];
        var today = new Dictionary<string, decimal> { ["USD"] = 42m };
        var spending = new BudgetSpending[] { new(November2, "USD", Food.Id, 100) };

        var budget = BudgetBuilder.Build(
            November, "UAH", Groups, plan, null, spending, [], Rates, [], 0, null, today, added);

        budget.Total.Should().Be(42_000 + 2_000);
        budget.TotalCurrency.Should().BeNull();
        budget.TotalSpent.Should().BeNull();
        budget.PlannedTotal.Should().Be(1_000);
        budget.PlannedCurrency.Should().Be("USD");
        // The editor still converts the planned dollars at today's rate
        budget.LineRates.Should().Contain("USD", 42m);
        budget.Added.Single().Should().BeEquivalentTo(new { Amount = 2_000m, Currency = "UAH", Original = 2_000m, InMonth = 2_000m });
        budget.Saved.LeftOfBudgets.Should().Be(44_000 - 4_150);
    }

    [Fact]
    public void Once_one_part_is_in_another_currency_every_part_is_summed_in_hryvnias()
    {
        // I-060: $1 000 planned, a $100 bonus at its day's 41.5 ₴ and money taken out of a hryvnia jar
        var plan = BudgetMonth.Start(Person, November, DateTimeOffset.UnixEpoch);
        plan.SetTotal(1_000, "USD");
        IncomeToBudget[] added =
        [
            new(Guid.CreateVersion7(), Person, November2, "USD", 100, "Bonus", null),
            new(Guid.CreateVersion7(), Person, November, "UAH", 32_000, null, null, Jar: "New laptop", FromJar: true),
        ];
        var today = new Dictionary<string, decimal> { ["USD"] = 42m };

        var budget = BudgetBuilder.Build(
            November, "UAH", Groups, plan, null, [], [], Rates, [], 0, null, today, added);

        budget.Total.Should().Be(42_000 + 4_150 + 32_000);
        budget.TotalCurrency.Should().BeNull();
        budget.PlannedCurrency.Should().Be("USD");
        budget.Added.Select(line => (line.Amount, line.Currency, line.Original)).Should().Equal(
            (32_000m, "UAH", 32_000m), (4_150m, "USD", 100m));
    }

    [Fact]
    public void An_income_added_without_a_rate_on_its_day_adds_nothing_and_says_so()
    {
        IncomeToBudget[] added = [new(Guid.CreateVersion7(), Person, November3, "USD", 50, "Gifts", null)];

        var budget = BudgetBuilder.Build(November, "UAH", Groups, Planned(), null, [], [], Rates, [], 0, added: added);

        budget.Total.Should().Be(30_000);
        budget.Added.Single().Amount.Should().Be(0);
        budget.RatesMissing.Should().BeTrue();
    }

    [Fact]
    public void A_month_not_planned_has_no_incomes_added()
    {
        IncomeToBudget[] added = [new(Guid.CreateVersion7(), Person, November2, "UAH", 2_000, "Gifts", null)];

        var budget = BudgetBuilder.Build(November, "UAH", Groups, null, null, [], [], Rates, [], 0, added: added);

        budget.Total.Should().BeNull();
        budget.Added.Should().BeEmpty();
    }


    [Fact]
    public void Money_taken_out_of_a_jar_to_spend_raises_the_budget_with_the_jars_name()
    {
        // I-053: 12 000 ₴ out of Summer in the Carpathians and $100 out of a dollar jar at 41.5 ₴, both to spend
        IncomeToBudget[] added =
        [
            new(Guid.CreateVersion7(), Person, November2, "USD", 100, null, null, Jar: "Dollar cushion", FromJar: true),
            new(Guid.CreateVersion7(), Person, November, "UAH", 12_000, null, null, Jar: "Summer in the Carpathians", FromJar: true),
            // In the family's month, another member's own jar comes unnamed (I-053, the owner's review: both budgets)
            new(Guid.CreateVersion7(), Person, November2, "UAH", 500, null, null, Kept: true, FromJar: true),
        ];

        var budget = BudgetBuilder.Build(November, "UAH", Groups, Planned(), null, [], [], Rates, [], 0, added: added);

        budget.Total.Should().Be(30_000 + 12_000 + 4_150 + 500);
        budget.Added.Select(line => (line.Jar, line.FromJar, line.Amount)).Should().Equal(
            ("Summer in the Carpathians", true, 12_000m), ("Dollar cushion", true, 4_150m), ((string?)null, true, 500m));
    }

    [Fact]
    public void An_expense_not_counted_is_left_out_of_the_month_but_not_out_of_its_saved_money()
    {
        // I-053: a 34 000 ₴ laptop and a $10 one, not counted, beside 1 000 ₴ of food that is; 50 000 ₴ earned
        var spending = new BudgetSpending[] { new(November2, "UAH", Food.Id, 1_000) };
        var income = new BudgetSpending[] { new(November2, "UAH", Guid.Empty, 50_000) };
        ExpenseLeftOut[] notCounted =
        [
            new(Guid.CreateVersion7(), Person, November2, "USD", 10, "Electronics", "Cable"),
            new(Guid.CreateVersion7(), Person, November, "UAH", 34_000, "Electronics", "MacBook Air"),
        ];

        var budget = BudgetBuilder.Build(
            November, "UAH", Groups, Planned(), null, spending, income, Rates, [], 0, notCounted: notCounted);

        budget.Spent.Should().Be(1_000);
        budget.Groups.Single(group => group.Id == DailyLiving.Id).Spent.Should().Be(1_000);
        budget.Saved.LeftOfBudgets.Should().Be(30_000 - 1_000);
        // Income minus all the expenses, as the report has it
        budget.Saved.Net.Should().Be(50_000 - 1_000 - 34_000 - 415);
        // The oldest first, in the month's currency at its day's rate
        budget.NotCounted.Select(expense => (expense.Note, expense.Amount)).Should().Equal(
            ("MacBook Air", 34_000m), ("Cable", 415m));
        budget.NotCounted[0].PersonId.Should().Be(Person);
    }
    private static decimal Money(decimal amount) => PupBudgetPlanner.Domain.Money.Whole(amount);
}
