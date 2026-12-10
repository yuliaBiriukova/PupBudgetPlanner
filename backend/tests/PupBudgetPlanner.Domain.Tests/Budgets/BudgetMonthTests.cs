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
        october.SetTotal(50_000);
        october.SetGroup(Group, 22_000);
        october.SetCategory(Category, 13_000);

        var november = BudgetMonth.Start(Person, new DateOnly(2026, 11, 1), Now, october);

        november.Plan.Total.Should().Be(50_000);
        november.Plan.Groups.Should().Equal(new Dictionary<Guid, decimal> { [Group] = 22_000 });
        november.Plan.Categories.Should().Equal(new Dictionary<Guid, decimal> { [Category] = 13_000 });
        november.Groups.Should().OnlyContain(group => group.BudgetMonthId == november.Id);
    }

    [Fact]
    public void Amounts_are_whole_and_none_removes_a_budget()
    {
        var month = BudgetMonth.Start(Person, new DateOnly(2026, 11, 1), Now);
        month.SetTotal(49_999.5m);
        month.SetGroup(Group, 100.4m);
        month.SetCategory(Category, 10);
        month.SetCategory(Category, 20);

        month.Total.Should().Be(50_000);
        month.Plan.Groups[Group].Should().Be(100);
        month.Plan.Categories[Category].Should().Be(20);

        month.SetTotal(null);
        month.SetGroup(Group, null);
        month.SetCategory(Category, null);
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
        month.SetTotal(11_000);
        month.SetGroup(Group, 5_000);
        month.SetJar(car, 1_000);
        month.SetJar(pillow, 100);
        var rates = new Dictionary<Guid, decimal> { [pillow] = 41.35m };

        month.Jars.Single(line => line.JarId == pillow).Amount.Should().Be(100);
        month.PlanAt(rates).Jars.Should().Equal(new Dictionary<Guid, decimal> { [car] = 1_000, [pillow] = 4_135 });
        month.PlanAt(rates).Overflows([new BudgetGroupShape(Group, [])]).Should().BeEmpty();

        // $100 more is 4 135 more: the groups and jars then go over the total by 3 270
        var before = month.PlanAt(rates);
        month.SetJar(pillow, 200);
        month.PlanAt(rates).WorseThan(before, [new BudgetGroupShape(Group, [])])
            .Should().Be(new BudgetOverflow(null, 14_270, 11_000, 9_270));
    }

    [Fact]
    public void A_categorys_budget_in_dollars_is_kept_in_dollars_and_counted_at_todays_rate()
    {
        var month = BudgetMonth.Start(Person, new DateOnly(2026, 12, 1), Now);
        month.SetCategory(Category, 1_000.4m, "USD");

        month.Categories.Should().ContainSingle().Which.Should().BeEquivalentTo(new { Amount = 1_000m, Currency = "USD" });
        var plan = month.PlanAt(new Dictionary<Guid, decimal>(), new Dictionary<string, decimal> { ["USD"] = 41.35m });
        plan.Categories[Category].Should().Be(41_350);
        plan.ForeignOf(Category).Should().Be(new ForeignBudget(1_000, "USD"));

        // Without a rate today it counts as nothing in the rules
        month.PlanAt(new Dictionary<Guid, decimal>(), new Dictionary<string, decimal>()).Categories[Category]
            .Should().Be(0);
    }

    [Fact]
    public void A_budget_set_again_in_the_months_currency_is_no_longer_in_dollars_and_the_next_month_copies_it()
    {
        var month = BudgetMonth.Start(Person, new DateOnly(2026, 12, 1), Now);
        month.SetCategory(Category, 1_000, "USD");
        var january = BudgetMonth.Start(Person, new DateOnly(2027, 1, 1), Now, month);

        january.Categories.Should().ContainSingle().Which.Currency.Should().Be("USD");

        month.SetCategory(Category, 40_000);
        month.Categories.Should().ContainSingle().Which.Currency.Should().BeNull();
        month.Plan.ForeignOf(Category).Should().BeNull();
    }
}
