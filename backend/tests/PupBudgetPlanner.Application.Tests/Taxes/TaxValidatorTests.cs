using PupBudgetPlanner.Application.Taxes;
using PupBudgetPlanner.Domain.Taxes;

namespace PupBudgetPlanner.Application.Tests.Taxes;

public sealed class TaxValidatorTests
{
    private readonly SaveTaxRequestValidator taxValidator = new();
    private readonly MonthTaxRequestValidator monthValidator = new();

    private static SaveTaxRequest Save(
        string name = "Single tax", TaxKind kind = TaxKind.Percent, decimal value = 5, TaxDueItem? due = null) =>
        new(name, kind, value, TaxPaid.Quarter, due);

    [Fact]
    public void A_percentage_or_a_sum_with_a_name_is_fine()
    {
        taxValidator.Validate(Save()).IsValid.Should().BeTrue();
        taxValidator.Validate(Save("ЄСВ", TaxKind.Fixed, 1_902)).IsValid.Should().BeTrue();
        taxValidator.Validate(Save(due: new TaxDueItem(19, 2))).IsValid.Should().BeTrue();
    }

    [Theory]
    [InlineData("", TaxKind.Percent, 5)]
    [InlineData("  ", TaxKind.Percent, 5)]
    [InlineData("Single tax", TaxKind.Percent, 0)]
    [InlineData("Single tax", TaxKind.Percent, 101)]
    [InlineData("ЄСВ", TaxKind.Fixed, 0)]
    [InlineData("ЄСВ", TaxKind.Fixed, -1_902)]
    public void A_tax_without_a_name_or_a_value_is_a_mistake(string name, TaxKind kind, int value) =>
        taxValidator.Validate(Save(name, kind, value)).IsValid.Should().BeFalse();

    [Fact]
    public void A_name_is_at_most_its_length() =>
        taxValidator.Validate(Save(new string('a', Tax.NameMaxLength + 1))).IsValid.Should().BeFalse();

    [Theory]
    [InlineData(0, 1)]
    [InlineData(32, 1)]
    [InlineData(19, 0)]
    [InlineData(19, TaxDue.MaxMonthsAfter + 1)]
    public void A_due_date_is_a_day_of_1_to_31_in_one_of_the_months_after(int day, int monthsAfter) =>
        taxValidator.Validate(Save(due: new TaxDueItem(day, monthsAfter))).IsValid.Should().BeFalse();

    [Fact]
    public void A_months_taxes_need_a_month_and_no_amount_below_zero()
    {
        monthValidator.Validate(new MonthTaxRequest("2026-12", 60_000, null)).IsValid.Should().BeTrue();
        monthValidator.Validate(new MonthTaxRequest("2026-12", null, 0)).IsValid.Should().BeTrue();
        monthValidator.Validate(new MonthTaxRequest("December", null, null)).IsValid.Should().BeFalse();
        monthValidator.Validate(new MonthTaxRequest("2026-12", -1, null)).IsValid.Should().BeFalse();
        monthValidator.Validate(new MonthTaxRequest("2026-12", null, -1)).IsValid.Should().BeFalse();
    }
}
