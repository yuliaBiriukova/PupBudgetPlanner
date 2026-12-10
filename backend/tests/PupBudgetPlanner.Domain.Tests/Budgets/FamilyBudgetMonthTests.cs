using PupBudgetPlanner.Domain.Budgets;

namespace PupBudgetPlanner.Domain.Tests.Budgets;

public sealed class FamilyBudgetMonthTests
{
    private static readonly Guid Family = Guid.CreateVersion7();
    private static readonly Guid DailyLiving = Guid.CreateVersion7();
    private static readonly Guid Groceries = Guid.CreateVersion7();

    [Fact]
    public void A_new_month_is_the_families_first_day_and_empty()
    {
        var month = FamilyBudgetMonth.Start(Family, new DateOnly(2026, 12, 9), DateTimeOffset.UnixEpoch);

        month.FamilyId.Should().Be(Family);
        month.Month.Should().Be(new DateOnly(2026, 12, 1));
        month.Total.Should().BeNull();
        month.Groups.Should().BeEmpty();
        month.Categories.Should().BeEmpty();
    }

    [Fact]
    public void A_month_started_from_the_last_one_copies_its_total_groups_and_categories()
    {
        var november = FamilyBudgetMonth.Start(Family, new DateOnly(2026, 11, 1), DateTimeOffset.UnixEpoch);
        november.SetTotal(60_000);
        november.SetGroup(DailyLiving, 22_000);
        november.SetCategory(Groceries, 14_000);

        var december = FamilyBudgetMonth.Start(Family, new DateOnly(2026, 12, 1), DateTimeOffset.UnixEpoch, november);

        december.Plan.Total.Should().Be(60_000);
        december.Plan.Groups.Should().Equal(new Dictionary<Guid, decimal> { [DailyLiving] = 22_000 });
        december.Plan.Categories.Should().Equal(new Dictionary<Guid, decimal> { [Groceries] = 14_000 });
        december.Groups.Should().OnlyContain(group => group.FamilyBudgetMonthId == december.Id);
    }

    [Fact]
    public void Budgets_are_kept_by_link_whole_and_removed_with_no_amount()
    {
        var month = FamilyBudgetMonth.Start(Family, new DateOnly(2026, 12, 1), DateTimeOffset.UnixEpoch);

        month.SetCategory(Groceries, 14_000.4m);
        month.SetCategory(Groceries, 15_000);
        month.SetGroup(DailyLiving, 20_000.6m);
        month.SetTotal(59_999.5m);

        month.Categories.Should().ContainSingle().Which.Amount.Should().Be(15_000);
        month.Plan.Groups[DailyLiving].Should().Be(20_001);
        month.Total.Should().Be(60_000);

        month.SetCategory(Groceries, null);
        month.SetGroup(DailyLiving, null);
        month.SetTotal(null);

        month.Plan.Should().BeEquivalentTo(new BudgetPlan(
            null, new Dictionary<Guid, decimal>(), new Dictionary<Guid, decimal>()));
    }

    [Fact]
    public void A_family_categorys_budget_in_dollars_is_kept_in_dollars_and_copied_to_the_next_month()
    {
        var link = Guid.CreateVersion7();
        var december = FamilyBudgetMonth.Start(Guid.CreateVersion7(), new DateOnly(2026, 12, 1), DateTimeOffset.UnixEpoch);
        december.SetCategory(link, 1_000, "USD");

        december.PlanAt(new Dictionary<string, decimal> { ["USD"] = 42m }).Categories[link].Should().Be(42_000);
        december.Plan.ForeignOf(link).Should().Be(new ForeignBudget(1_000, "USD"));
        FamilyBudgetMonth.Start(december.FamilyId, new DateOnly(2027, 1, 1), DateTimeOffset.UnixEpoch, december)
            .Categories.Should().ContainSingle().Which.Currency.Should().Be("USD");
    }
}
