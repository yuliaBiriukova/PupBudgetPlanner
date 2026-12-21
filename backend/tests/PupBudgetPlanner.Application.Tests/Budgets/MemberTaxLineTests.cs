using PupBudgetPlanner.Application.Budgets;
using PupBudgetPlanner.Domain.Taxes;

namespace PupBudgetPlanner.Application.Tests.Budgets;

/// <summary>A member's part of the family's Taxes line, with how it's made (B-035).</summary>
public sealed class MemberTaxLineTests
{
    private static readonly DateOnly December = new(2026, 12, 1);
    private static readonly Guid Olena = Guid.CreateVersion7();

    private static MonthTax TaxOf(decimal taxedIncome, decimal? expected = null, decimal? byHand = null) => new(
        December,
        [
            new MonthTaxPart(Guid.CreateVersion7(), "Single tax", TaxKind.Percent, 5, TaxPaid.Quarter, 2_600),
            new MonthTaxPart(Guid.CreateVersion7(), "ЄСВ", TaxKind.Fixed, 1_902, TaxPaid.Quarter, 1_902),
        ],
        taxedIncome,
        expected,
        taxedIncome == 0 && expected is not null,
        4_502,
        byHand,
        byHand ?? 4_502,
        byHand ?? 4_502,
        0);

    [Fact]
    public void It_has_the_total_each_tax_and_the_taxed_income_they_count()
    {
        var line = MemberTaxLine.Of(Olena, TaxOf(52_000, expected: 60_000));

        line.PersonId.Should().Be(Olena);
        line.Total.Should().Be(4_502);
        line.Income.Should().Be(52_000);
        line.OnExpected.Should().BeFalse();
        line.ByHand.Should().BeFalse();
        line.Parts.Select(part => (part.Name, part.Value, part.Amount)).Should().Equal(
            ("Single tax", 5m, 2_600m), ("ЄСВ", 1_902m, 1_902m));
    }

    [Fact]
    public void Before_income_comes_in_it_counts_the_expected_one()
    {
        var line = MemberTaxLine.Of(Olena, TaxOf(0, expected: 52_000));

        line.Income.Should().Be(52_000);
        line.OnExpected.Should().BeTrue();
    }

    [Fact]
    public void A_total_typed_by_hand_is_marked_and_keeps_the_worked_out_parts()
    {
        var line = MemberTaxLine.Of(Olena, TaxOf(52_000, byHand: 4_000));

        line.Total.Should().Be(4_000);
        line.ByHand.Should().BeTrue();
        line.Parts.Sum(part => part.Amount).Should().Be(4_502);
    }
}
