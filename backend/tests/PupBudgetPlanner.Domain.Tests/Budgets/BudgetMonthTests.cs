using PupBudgetPlanner.Domain.Budgets;

namespace PupBudgetPlanner.Domain.Tests.Budgets;

public sealed class BudgetMonthTests
{
    private static readonly Guid Person = Guid.CreateVersion7();
    private static readonly Guid Group = Guid.CreateVersion7();
    private static readonly Guid Category = Guid.CreateVersion7();
    private static readonly DateTimeOffset Now = new(2026, 11, 1, 7, 0, 0, TimeSpan.Zero);

    [Fact]
    public void A_month_is_kept_by_its_first_day()
    {
        var month = BudgetMonth.Start(Person, new DateOnly(2026, 11, 17), Now);

        month.Month.Should().Be(new DateOnly(2026, 11, 1));
        month.Total.Should().BeNull();
        month.Groups.Should().BeEmpty();
        month.Categories.Should().BeEmpty();
    }

    [Fact]
    public void A_new_month_started_from_the_last_has_all_three_levels_of_it()
    {
        var october = BudgetMonth.Start(Person, new DateOnly(2026, 10, 1), Now);
        october.SetTotal(50_000, "UAH");
        october.SetGroup(Group, 22_000, "UAH");
        october.SetCategory(Category, 13_000, "UAH");

        var november = BudgetMonth.Start(Person, new DateOnly(2026, 11, 1), Now, october);

        november.PlanAt("UAH").Total.Should().Be(50_000);
        november.PlanAt("UAH").Groups.Should().Equal(new Dictionary<Guid, decimal> { [Group] = 22_000 });
        november.PlanAt("UAH").Categories.Should().Equal(new Dictionary<Guid, decimal> { [Category] = 13_000 });
        november.Groups.Should().OnlyContain(group => group.BudgetMonthId == november.Id);
    }

    [Fact]
    public void Amounts_are_whole_and_none_removes_a_budget()
    {
        var month = BudgetMonth.Start(Person, new DateOnly(2026, 11, 1), Now);
        month.SetTotal(49_999.5m, "UAH");
        month.SetGroup(Group, 100.4m, "UAH");
        month.SetCategory(Category, 10, "UAH");
        month.SetCategory(Category, 20, "UAH");

        month.Total.Should().Be(50_000);
        month.PlanAt("UAH").Groups[Group].Should().Be(100);
        month.PlanAt("UAH").Categories[Category].Should().Be(20);

        month.SetTotal(null, "UAH");
        month.SetGroup(Group, null, "UAH");
        month.SetCategory(Category, null, "UAH");
        month.Total.Should().BeNull();
        month.Groups.Should().BeEmpty();
        month.Categories.Should().BeEmpty();
    }

    [Fact]
    public void A_jar_in_another_currency_is_kept_in_its_own_and_counted_in_the_months_by_its_rate()
    {
        var pillow = Guid.CreateVersion7();
        var car = Guid.CreateVersion7();
        var month = BudgetMonth.Start(Person, new DateOnly(2026, 12, 1), Now);
        month.SetTotal(11_000, "UAH");
        month.SetGroup(Group, 5_000, "UAH");
        month.SetJar(car, 1_000);
        month.SetJar(pillow, 100);
        var rates = new Dictionary<Guid, decimal> { [pillow] = 41.35m };

        month.Jars.Single(line => line.JarId == pillow).Amount.Should().Be(100);
        month.PlanAt("UAH", rates).Jars.Should().Equal(new Dictionary<Guid, decimal> { [car] = 1_000, [pillow] = 4_135 });
        month.PlanAt("UAH", rates).Overflows([new BudgetGroupShape(Group, [])]).Should().BeEmpty();

        // $100 more is 4 135 more: the groups and jars then go over the total by 3 270
        var before = month.PlanAt("UAH", rates);
        month.SetJar(pillow, 200);
        month.PlanAt("UAH", rates).WorseThan(before, [new BudgetGroupShape(Group, [])])
            .Should().Be(new BudgetOverflow(null, 14_270, 11_000, 9_270));
    }

    [Fact]
    public void A_categorys_budget_in_dollars_is_kept_in_dollars_and_counted_at_todays_rate()
    {
        var month = BudgetMonth.Start(Person, new DateOnly(2026, 12, 1), Now);
        month.SetCategory(Category, 1_000.4m, "USD");

        month.Categories.Should().ContainSingle().Which.Should().BeEquivalentTo(new { Amount = 1_000m, Currency = "USD" });
        var plan = month.PlanAt("UAH", new Dictionary<Guid, decimal>(), new Dictionary<string, decimal> { ["USD"] = 41.35m });
        plan.Categories[Category].Should().Be(41_350);
        plan.ForeignOf(Category).Should().Be(new ForeignBudget(1_000, "USD"));

        // Without a rate today it counts as nothing in the rules
        month.PlanAt("UAH", new Dictionary<Guid, decimal>(), new Dictionary<string, decimal>()).Categories[Category]
            .Should().Be(0);
    }

    [Fact]
    public void A_budget_set_again_in_the_months_currency_is_no_longer_in_dollars_and_the_next_month_copies_it()
    {
        var month = BudgetMonth.Start(Person, new DateOnly(2026, 12, 1), Now);
        month.SetCategory(Category, 1_000, "USD");
        var january = BudgetMonth.Start(Person, new DateOnly(2027, 1, 1), Now, month);

        january.Categories.Should().ContainSingle().Which.Currency.Should().Be("USD");

        month.SetCategory(Category, 40_000, "UAH");
        month.Categories.Should().ContainSingle().Which.Currency.Should().Be("UAH");
        month.PlanAt("UAH").ForeignOf(Category).Should().BeNull();
    }

    [Fact]
    public void The_total_and_a_groups_budget_in_dollars_are_kept_in_dollars_and_counted_at_todays_rate()
    {
        var month = BudgetMonth.Start(Person, new DateOnly(2026, 12, 1), Now);
        month.SetTotal(2_000.4m, "USD");
        month.SetGroup(Group, 300, "USD");

        month.Total.Should().Be(2_000);
        month.TotalCurrency.Should().Be("USD");
        month.Groups.Should().ContainSingle().Which.Currency.Should().Be("USD");
        var plan = month.PlanAt("UAH", null, new Dictionary<string, decimal> { ["USD"] = 41.35m });
        plan.Total.Should().Be(82_700);
        plan.Groups[Group].Should().Be(12_405);
        plan.ForeignTotal.Should().Be(new ForeignBudget(2_000, "USD"));
        plan.ForeignGroupOf(Group).Should().Be(new ForeignBudget(300, "USD"));
        month.LineCurrencies.Should().Equal("USD");

        // Counted in dollars, nothing is foreign
        var inDollars = month.PlanAt("USD");
        inDollars.Total.Should().Be(2_000);
        inDollars.ForeignTotal.Should().BeNull();
        inDollars.ForeignGroups.Should().BeNull();
    }

    [Fact]
    public void A_report_currency_change_leaves_the_amounts_as_they_were()
    {
        var month = BudgetMonth.Start(Person, new DateOnly(2026, 12, 1), Now);
        month.SetTotal(30_000, "UAH");
        month.SetGroup(Group, 20_000, "UAH");
        month.SetCategory(Category, 12_000, "UAH");

        // Read in dollars, the plan stays 30 000 ₴ (at today's rate), not $30 000
        var plan = month.PlanAt("USD", null, new Dictionary<string, decimal> { ["UAH"] = 0.025m });
        plan.Total.Should().Be(750);
        plan.Groups[Group].Should().Be(500);
        plan.Categories[Category].Should().Be(300);
        plan.ForeignTotal.Should().Be(new ForeignBudget(30_000, "UAH"));
    }

    [Fact]
    public void A_new_month_copies_the_totals_and_the_groups_currencies()
    {
        var december = BudgetMonth.Start(Person, new DateOnly(2026, 12, 1), Now);
        december.SetTotal(2_000, "USD");
        december.SetGroup(Group, 300, "EUR");

        var january = BudgetMonth.Start(Person, new DateOnly(2027, 1, 1), Now, december);

        january.TotalCurrency.Should().Be("USD");
        january.Groups.Should().ContainSingle().Which.Currency.Should().Be("EUR");
    }

    [Fact]
    public void Removing_the_total_removes_its_currency()
    {
        var month = BudgetMonth.Start(Person, new DateOnly(2026, 12, 1), Now);
        month.SetTotal(2_000, "USD");
        month.SetTotal(null, "UAH");

        month.Total.Should().BeNull();
        month.TotalCurrency.Should().BeNull();
    }

    [Fact]
    public void A_total_in_dollars_going_over_says_it_in_dollars()
    {
        var month = BudgetMonth.Start(Person, new DateOnly(2026, 12, 1), Now);
        month.SetTotal(2_000, "USD");
        var rates = new Dictionary<string, decimal> { ["USD"] = 40m };
        var shape = new BudgetGroupShape(Group, []);
        var before = month.PlanAt("UAH", null, rates);

        month.SetGroup(Group, 84_000, "UAH");

        month.PlanAt("UAH", null, rates).WorseThan(before, [shape])
            .Should().Be(new BudgetOverflow(null, 2_100, 2_000, 0, "USD"));
    }

    [Fact]
    public void A_groups_budget_in_dollars_going_over_says_it_in_dollars()
    {
        var month = BudgetMonth.Start(Person, new DateOnly(2026, 12, 1), Now);
        month.SetGroup(Group, 100, "USD");
        var rates = new Dictionary<string, decimal> { ["USD"] = 40m };
        var shape = new BudgetGroupShape(Group, [Category]);
        var before = month.PlanAt("UAH", null, rates);

        month.SetCategory(Category, 6_000, "UAH");

        month.PlanAt("UAH", null, rates).WorseThan(before, [shape])
            .Should().Be(new BudgetOverflow(Group, 150, 100, 0, "USD"));
    }
}
