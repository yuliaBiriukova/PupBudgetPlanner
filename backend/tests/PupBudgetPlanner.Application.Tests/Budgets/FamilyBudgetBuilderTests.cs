using PupBudgetPlanner.Application.Budgets;
using PupBudgetPlanner.Domain.Budgets;
using PupBudgetPlanner.Domain.Categories;

namespace PupBudgetPlanner.Application.Tests.Budgets;

/// <summary>
/// The family's month (F-036) as Olena sees it, in a family with Andriy: Daily living and Home expenses are Family groups;
/// Groceries and Rent Family categories, Coffee Olena's own in the family's group.
/// </summary>
public sealed class FamilyBudgetBuilderTests
{
    private static readonly DateOnly December = new(2026, 12, 1);
    private static readonly DateOnly December2 = new(2026, 12, 2);
    private static readonly DateOnly December3 = new(2026, 12, 3);
    private static readonly DateOnly December20 = new(2026, 12, 20);

    private static readonly FamilyBudgetPerson Olena = new(Guid.CreateVersion7(), "Olena", true, false);
    private static readonly FamilyBudgetPerson Andriy = new(Guid.CreateVersion7(), "Andriy", false, false);
    private static readonly FamilyBudgetPerson[] People = [Olena, Andriy];

    private static readonly Guid DailyLivingLink = Guid.CreateVersion7();
    private static readonly Guid HomeLink = Guid.CreateVersion7();
    private static readonly Guid GroceriesLink = Guid.CreateVersion7();
    private static readonly Guid EatingOutLink = Guid.CreateVersion7();
    private static readonly Guid RentLink = Guid.CreateVersion7();

    private static readonly Category Groceries = Linked("Groceries", 1, GroceriesLink);
    private static readonly Category EatingOut = Linked("Eating out", 2, EatingOutLink);
    private static readonly Category Coffee = new() { Id = Guid.CreateVersion7(), Name = "Coffee", SortOrder = 3 };
    private static readonly Category Rent = Linked("Rent", 1, RentLink);
    private static readonly Category Clothing = new() { Id = Guid.CreateVersion7(), Name = "Clothing", SortOrder = 1 };

    private static readonly CategoryGroup DailyLiving =
        GroupOf("Daily living", 1, DailyLivingLink, Groceries, EatingOut, Coffee);

    private static readonly CategoryGroup Home = GroupOf("Home expenses", 2, HomeLink, Rent);
    private static readonly CategoryGroup Personal = GroupOf("Personal", 3, null, Clothing);

    /// <summary>A dollar is 42 ₴ on the 2nd; the 3rd has no rates.</summary>
    private static readonly Dictionary<DateOnly, IReadOnlyDictionary<string, decimal>> Rates = new()
    {
        [December2] = new Dictionary<string, decimal> { ["USD"] = 42m },
    };

    private static Category Linked(string name, int order, Guid link) =>
        new() { Id = Guid.CreateVersion7(), Name = name, SortOrder = order, FamilyLink = link };

    private static CategoryGroup GroupOf(string name, int order, Guid? link, params Category[] categories)
    {
        var group = new CategoryGroup
        {
            Id = Guid.CreateVersion7(), Name = name, Kind = CategoryKind.Expense, SortOrder = order, FamilyLink = link,
        };
        foreach (var category in categories)
        {
            category.GroupId = group.Id;
            group.Categories.Add(category);
        }

        return group;
    }

    /// <summary>Olena's Family groups with their Family categories: Eating out is a Family one only for her.</summary>
    private static IReadOnlyList<CategoryGroup> FamilyGroups() =>
        FamilyBudgetBuilder.FamilyGroupsOf(
            [DailyLiving, Home, Personal],
            new HashSet<Guid> { DailyLivingLink, HomeLink },
            new HashSet<Guid> { GroceriesLink, RentLink });

    private static FamilyBudgetMonth Planned()
    {
        var plan = FamilyBudgetMonth.Start(Guid.CreateVersion7(), December, DateTimeOffset.UnixEpoch);
        plan.SetTotal(60_000, "UAH");
        plan.SetCategory(GroceriesLink, 14_000, "UAH");
        plan.SetGroup(HomeLink, 25_000, "UAH");
        return plan;
    }

    private static FamilyMonthBudget Build(FamilyBudgetMonth? plan, params FamilySpending[] spending) =>
        FamilyBudgetBuilder.Build(December, "UAH", FamilyGroups(), plan, null, People, spending, Rates);

    [Fact]
    public void The_family_plan_shows_the_viewers_copies_of_the_family_groups_with_only_their_family_categories()
    {
        var groups = FamilyGroups();

        groups.Select(group => group.Id).Should().Equal(DailyLiving.Id, Home.Id);
        groups[0].Categories.Should().ContainSingle().Which.Id.Should().Be(Groceries.Id);
        FamilyBudgetBuilder.ShapesOf(groups).Should().BeEquivalentTo(new[]
        {
            new BudgetGroupShape(DailyLivingLink, [GroceriesLink]),
            new BudgetGroupShape(HomeLink, [RentLink]),
        });
    }

    [Fact]
    public void Spent_is_everyones_spending_in_the_family_categories_with_the_plan_by_the_viewers_ids()
    {
        var month = Build(
            Planned(),
            new FamilySpending(Olena.Id, December2, "UAH", GroceriesLink, 2_140),
            new FamilySpending(Andriy.Id, December2, "UAH", GroceriesLink, 7_720),
            new FamilySpending(Andriy.Id, December3, "UAH", RentLink, 18_000));

        month.InFamily.Should().BeTrue();
        month.Month.Planned.Should().BeTrue();
        month.Month.Total.Should().Be(60_000);
        month.Month.Spent.Should().Be(27_860);
        var dailyLiving = month.Month.Groups.Single(group => group.Id == DailyLiving.Id);
        dailyLiving.Categories.Should().ContainSingle().Which.Should()
            .Be(new BudgetCategoryLine(Groceries.Id, "Groceries", 14_000, 9_860));
        month.Month.Groups.Single(group => group.Id == Home.Id).Should().BeEquivalentTo(new
        {
            Budget = 25_000m,
            Spent = 18_000m,
        });
    }

    [Fact]
    public void Each_line_says_who_spent_it_in_the_order_of_the_people_and_the_month_adds_them_up()
    {
        var month = Build(
            Planned(),
            new FamilySpending(Olena.Id, December2, "UAH", GroceriesLink, 2_140),
            new FamilySpending(Andriy.Id, December2, "UAH", GroceriesLink, 7_720),
            new FamilySpending(Andriy.Id, December3, "UAH", RentLink, 18_000));

        month.People.Should().Equal(Olena, Andriy);
        month.Splits.Single(split => split.Id == Groceries.Id).Spent.Should().Equal(2_140m, 7_720m);
        month.Splits.Single(split => split.Id == DailyLiving.Id).Spent.Should().Equal(2_140m, 7_720m);
        month.Splits.Single(split => split.Id == Rent.Id).Spent.Should().Equal(0m, 18_000m);
        month.TotalSplit.Should().Equal(2_140m, 25_720m);
    }

    [Fact]
    public void A_groups_split_counts_as_its_spent_does_only_its_planned_categories_without_its_own_budget()
    {
        var plan = FamilyBudgetMonth.Start(Guid.CreateVersion7(), December, DateTimeOffset.UnixEpoch);
        plan.SetCategory(RentLink, 18_000, "UAH");
        var groups = FamilyBudgetBuilder.FamilyGroupsOf(
            [Home], new HashSet<Guid> { HomeLink }, new HashSet<Guid> { RentLink });
        var bills = Linked("Bills", 2, Guid.CreateVersion7());
        groups[0].Categories.Add(bills);

        var month = FamilyBudgetBuilder.Build(
            December,
            "UAH",
            groups,
            plan,
            null,
            People,
            [
                new FamilySpending(Andriy.Id, December2, "UAH", RentLink, 18_000),
                new FamilySpending(Olena.Id, December2, "UAH", bills.FamilyLink!.Value, 1_840),
            ],
            Rates);

        var home = month.Month.Groups.Single();
        home.Spent.Should().Be(18_000);
        home.Unbudgeted.Should().Be(1_840);
        month.Splits.Single(split => split.Id == Home.Id).Spent.Should().Equal(0m, 18_000m);
        month.TotalSplit.Should().Equal(1_840m, 18_000m);
    }

    [Fact]
    public void Spending_in_another_currency_is_at_its_days_rate_and_one_without_a_rate_is_left_out()
    {
        var month = Build(
            Planned(),
            new FamilySpending(Andriy.Id, December2, "USD", GroceriesLink, 10),
            new FamilySpending(Andriy.Id, December3, "USD", GroceriesLink, 5));

        month.Month.Spent.Should().Be(420);
        month.Month.RatesMissing.Should().BeTrue();
        month.Splits.Single(split => split.Id == Groceries.Id).Spent.Should().Equal(0m, 420m);
    }

    [Fact]
    public void Money_kept_from_the_family_is_left_out_and_says_whose_it_is()
    {
        var month = Build(
            Planned(),
            new FamilySpending(Olena.Id, December2, "UAH", GroceriesLink, 500),
            new FamilySpending(Andriy.Id, December2, "UAH", GroceriesLink, 3_000, Kept: true));

        month.Month.Spent.Should().Be(500);
        month.PrivateMoneyOf.Should().Equal(Andriy.Id);
    }

    [Fact]
    public void Spending_in_a_category_that_isnt_the_familys_counts_nowhere()
    {
        var month = Build(
            Planned(),
            new FamilySpending(Olena.Id, December2, "UAH", EatingOutLink, 700),
            new FamilySpending(Olena.Id, December2, "UAH", EatingOutLink, 300, Kept: true));

        month.Month.Spent.Should().Be(0);
        month.PrivateMoneyOf.Should().BeEmpty();
    }

    [Fact]
    public void A_month_not_planned_offers_the_last_planned_one_and_still_shows_the_spending()
    {
        var month = FamilyBudgetBuilder.Build(
            December,
            "UAH",
            FamilyGroups(),
            null,
            new DateOnly(2026, 11, 1),
            People,
            [new FamilySpending(Andriy.Id, December2, "UAH", GroceriesLink, 400)],
            Rates);

        month.Month.Planned.Should().BeFalse();
        month.Month.StartFrom.Should().Be("2026-11");
        month.Month.Total.Should().BeNull();
        month.Month.Spent.Should().Be(400);
    }

    [Fact]
    public void Someone_who_joined_mid_month_counts_from_that_day_and_someone_who_left_until_the_day_they_left()
    {
        FamilySpending[] spending =
        [
            new(Andriy.Id, December2, "UAH", GroceriesLink, 100),
            new(Andriy.Id, December3, "UAH", GroceriesLink, 200),
            new(Andriy.Id, December20, "UAH", GroceriesLink, 400),
        ];

        FamilyBudgetBuilder.WhileIn(new FamilyStay(December3, null), spending).Sum(row => row.Amount)
            .Should().Be(600);
        FamilyBudgetBuilder.WhileIn(new FamilyStay(new DateOnly(2026, 1, 1), December3), spending)
            .Sum(row => row.Amount).Should().Be(300);
    }

    [Fact]
    public void Someone_without_a_family_has_nothing_to_plan_together()
    {
        var month = FamilyBudgetBuilder.NoFamily(December, "USD");

        month.InFamily.Should().BeFalse();
        month.Month.Currency.Should().Be("USD");
        month.Month.Groups.Should().BeEmpty();
        month.People.Should().BeEmpty();
    }

    [Fact]
    public void Rent_planned_in_dollars_counts_everyones_rent_in_dollars_and_who_spent_it()
    {
        var plan = Planned();
        plan.SetCategory(RentLink, 500, "USD");

        var month = FamilyBudgetBuilder.Build(
            December,
            "UAH",
            FamilyGroups(),
            plan,
            null,
            People,
            [
                new FamilySpending(Olena.Id, December2, "UAH", RentLink, 4_200),
                new FamilySpending(Andriy.Id, December2, "USD", RentLink, 250),
            ],
            Rates,
            new Dictionary<string, decimal> { ["USD"] = 42m });

        month.Month.Groups.Single(group => group.Id == Home.Id).Categories.Should().ContainSingle().Which.Should()
            .Be(new BudgetCategoryLine(Rent.Id, "Rent", 500, 350, "USD"));
        month.Splits.Single(split => split.Id == Rent.Id).Spent.Should().Equal(100m, 250m);
        // The group, the month and its split stay in hryvnias
        month.Splits.Single(split => split.Id == Home.Id).Spent.Should().Equal(4_200m, 10_500m);
        month.Month.LineRates.Should().ContainKey("USD");
    }

    [Fact]
    public void A_total_and_a_group_in_dollars_count_and_split_everyones_spending_in_dollars_and_who_spent_the_month_in_hryvnias()
    {
        var plan = Planned();
        plan.SetTotal(2_000, "USD");
        plan.SetGroup(HomeLink, 600, "USD");

        var month = FamilyBudgetBuilder.Build(
            December,
            "UAH",
            FamilyGroups(),
            plan,
            null,
            People,
            [
                new FamilySpending(Olena.Id, December2, "UAH", RentLink, 4_200),
                new FamilySpending(Andriy.Id, December2, "USD", RentLink, 250),
                new FamilySpending(Andriy.Id, December2, "UAH", GroceriesLink, 840),
            ],
            Rates,
            new Dictionary<string, decimal> { ["USD"] = 42m });

        month.Month.Should().BeEquivalentTo(new { Total = 2_000m, TotalCurrency = "USD", TotalSpent = 370m });
        month.Month.Groups.Single(group => group.Id == Home.Id).Should()
            .BeEquivalentTo(new { Budget = 600m, Spent = 350m, Currency = "USD" });
        month.Splits.Single(split => split.Id == Home.Id).Spent.Should().Equal(100m, 250m);
        // Who spent the month and the month's own spending stay in hryvnias
        month.TotalSplit.Should().Equal(4_200m, 10_500m + 840m);
        month.Month.Spent.Should().Be(4_200 + 10_500 + 840);
    }

    [Fact]
    public void The_familys_month_shows_its_jars_with_what_everyone_set_aside_and_their_rates()
    {
        var apartment = new BudgetJarLine(
            Guid.CreateVersion7(), "Apartment", Domain.Jars.JarIcon.Home, Domain.Jars.JarColor.Blue, "UAH", 20_000,
            16_000, false);
        var italy = new BudgetJarLine(
            Guid.CreateVersion7(), "Italy", Domain.Jars.JarIcon.Plane, Domain.Jars.JarColor.Orange, "EUR", 300, 0, false);
        var plan = FamilyBudgetMonth.Start(Guid.CreateVersion7(), December, DateTimeOffset.UtcNow);

        var month = FamilyBudgetBuilder.Build(
            December,
            "UAH",
            FamilyGroups(),
            plan,
            null,
            People,
            [],
            Rates,
            null,
            [apartment, italy],
            new Dictionary<string, decimal> { ["EUR"] = 48.1m });

        month.Month.Jars.Should().Equal(apartment, italy);
        month.Month.JarRates.Should().ContainKey("EUR").WhoseValue.Should().Be(48.1m);
        month.Month.Saved.Should().Be(new SavedMoney(0, 0, 0, 0));
    }

    [Fact]
    public void The_familys_saved_money_is_whats_left_of_its_budget_less_its_jar_money()
    {
        // I-043: 60 000 planned, 27 860 spent by both, 10 000 put into family jars this month
        var month = FamilyBudgetBuilder.Build(
            December,
            "UAH",
            FamilyGroups(),
            Planned(),
            null,
            People,
            [
                new FamilySpending(Olena.Id, December2, "UAH", GroceriesLink, 2_140),
                new FamilySpending(Andriy.Id, December2, "UAH", GroceriesLink, 7_720),
                new FamilySpending(Andriy.Id, December3, "UAH", RentLink, 18_000),
            ],
            Rates,
            intoJars: 10_000,
            income: [new FamilyIncome(Olena.Id, December2, "UAH", 40_000)]);

        // B-033: and its income − expenses, the members' income less all its spending
        month.Month.Saved.Should().Be(new SavedMoney(60_000 - 27_860, 40_000 - 27_860, 10_000, 0));
    }

    [Fact]
    public void The_familys_income_is_everyones_income_and_that_kept_from_the_family_is_left_out()
    {
        // B-033: "Income so far: 0 ₴" though the family received money
        var month = FamilyBudgetBuilder.Build(
            December,
            "UAH",
            FamilyGroups(),
            Planned(),
            null,
            People,
            [new FamilySpending(Andriy.Id, December2, "UAH", GroceriesLink, 6_000)],
            Rates,
            income:
            [
                new FamilyIncome(Olena.Id, December2, "UAH", 18_000),
                new FamilyIncome(Andriy.Id, December2, "USD", 50),
                new FamilyIncome(Andriy.Id, December2, "UAH", 5_000, Kept: true),
            ]);

        // 18 000 + $50 at 42 ₴; the hidden 5 000 isn't counted
        month.Month.Income.Should().Be(20_100);
        month.Month.Saved.Net.Should().Be(20_100 - 6_000);
    }

    [Fact]
    public void Incomes_added_raise_the_familys_budget_and_one_kept_from_the_family_is_named_only_to_its_owner()
    {
        // I-049: Olena's gift, Andriy's $50 bonus and his income on a Hidden account, all added to the family's month
        var month = FamilyBudgetBuilder.Build(
            December,
            "UAH",
            FamilyGroups(),
            Planned(),
            null,
            People,
            [],
            Rates,
            added:
            [
                new IncomeToBudget(Guid.CreateVersion7(), Olena.Id, December2, "UAH", 2_000, "Gifts", "From mom"),
                new IncomeToBudget(Guid.CreateVersion7(), Andriy.Id, December2, "USD", 50, "Bonus", null),
                new IncomeToBudget(
                    Guid.CreateVersion7(), Andriy.Id, December2, "UAH", 1_000, "Side job", "Secret", Kept: true),
                new IncomeToBudget(
                    Guid.CreateVersion7(), Olena.Id, December2, "UAH", 500, "Cashback", "Mine", Kept: true),
            ]);

        var planned = FamilyBudgetBuilder.Build(
            December, "UAH", FamilyGroups(), Planned(), null, People, [], Rates).Month.Total;
        month.Month.Total.Should().Be(planned + 2_000 + 2_100 + 1_000 + 500);
        month.Month.Added.Select(line => (line.PersonId, line.Category, line.Note, line.Amount)).Should().Equal(
            (Olena.Id, "Gifts", "From mom", 2_000m),
            (Andriy.Id, "Bonus", (string?)null, 2_100m),
            (Andriy.Id, (string?)null, (string?)null, 1_000m),
            (Olena.Id, "Cashback", "Mine", 500m));
    }

    [Fact]
    public void A_hryvnia_income_added_to_the_familys_budget_in_dollars_sums_it_in_hryvnias()
    {
        // I-060: the family's $2 000 at today's 42 ₴ and Olena's 2 000 ₴ gift, each in hryvnias on its own
        var plan = FamilyBudgetMonth.Start(Guid.CreateVersion7(), December, DateTimeOffset.UnixEpoch);
        plan.SetTotal(2_000, "USD");
        var today = new Dictionary<string, decimal> { ["USD"] = 42m };

        var month = FamilyBudgetBuilder.Build(
            December,
            "UAH",
            FamilyGroups(),
            plan,
            null,
            People,
            [],
            Rates,
            today,
            added: [new IncomeToBudget(Guid.CreateVersion7(), Olena.Id, December2, "UAH", 2_000, "Gifts", null)]);

        month.Month.Total.Should().Be(84_000 + 2_000);
        month.Month.TotalCurrency.Should().BeNull();
        month.Month.PlannedTotal.Should().Be(2_000);
        month.Month.PlannedCurrency.Should().Be("USD");
        month.Month.Added.Single().Should().BeEquivalentTo(new { Amount = 2_000m, Currency = "UAH", Original = 2_000m });
    }

    [Fact]
    public void Expenses_not_counted_are_left_out_of_the_familys_month_but_not_out_of_its_saved_money()
    {
        // I-053: Andriy's 6 000 ₴ of groceries count; Olena's 34 000 ₴ laptop and Andriy's $10 cable don't
        var month = FamilyBudgetBuilder.Build(
            December,
            "UAH",
            FamilyGroups(),
            Planned(),
            null,
            People,
            [new FamilySpending(Andriy.Id, December2, "UAH", GroceriesLink, 6_000)],
            Rates,
            income: [new FamilyIncome(Olena.Id, December2, "UAH", 50_000)],
            notCounted:
            [
                new ExpenseLeftOut(Guid.CreateVersion7(), Olena.Id, December2, "UAH", 34_000, "Electronics", "Laptop"),
                new ExpenseLeftOut(Guid.CreateVersion7(), Andriy.Id, December2, "USD", 10, "Electronics", null),
            ]);

        month.Month.Spent.Should().Be(6_000);
        month.Month.NotCounted.Select(expense => (expense.PersonId, expense.Amount)).Should().Equal(
            (Olena.Id, 34_000m), (Andriy.Id, 420m));
        month.Month.Saved.Net.Should().Be(50_000 - 6_000 - 34_000 - 420);
    }

    [Fact]
    public void Income_without_a_rate_on_its_day_is_left_out_and_says_so()
    {
        var month = FamilyBudgetBuilder.Build(
            December,
            "UAH",
            FamilyGroups(),
            Planned(),
            null,
            People,
            [],
            Rates,
            income: [new FamilyIncome(Andriy.Id, December3, "USD", 100)]);

        month.Month.Income.Should().Be(0);
        month.Month.RatesMissing.Should().BeTrue();
    }

    [Fact]
    public void Income_counts_only_while_someone_is_in_the_family()
    {
        FamilyIncome[] income =
        [
            new(Andriy.Id, December2, "UAH", 1_000),
            new(Andriy.Id, December20, "UAH", 4_000),
        ];

        FamilyBudgetBuilder.WhileIn(new FamilyStay(December3, null), income).Sum(row => row.Amount).Should().Be(4_000);
        FamilyBudgetBuilder.WhileIn(new FamilyStay(December, December3), income).Sum(row => row.Amount)
            .Should().Be(1_000);
    }
}
