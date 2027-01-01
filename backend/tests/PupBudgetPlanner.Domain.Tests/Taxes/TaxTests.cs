using PupBudgetPlanner.Domain.Jars;
using PupBudgetPlanner.Domain.Taxes;

namespace PupBudgetPlanner.Domain.Tests.Taxes;

/// <summary>F-039: a person's taxes, the month's tax and the reserve's quarters (ADR 0046).</summary>
public sealed class TaxTests
{
    private static readonly Guid Olena = Guid.CreateVersion7();
    private static readonly DateTimeOffset Now = new(2026, 12, 18, 9, 0, 0, TimeSpan.Zero);
    private static readonly DateOnly December = new(2026, 12, 1);
    private static readonly DateOnly October = new(2026, 10, 1);

    private static List<Tax> Preset(int year = 2026) =>
        UkrainianPreset.Taxes(year).Select((details, index) => Tax.Create(Olena, details, index, Now)).ToList();

    [Fact]
    public void The_preset_is_the_single_tax_the_levy_and_the_years_esv_all_quarterly()
    {
        var taxes = Preset();

        taxes.Select(tax => (tax.Name, tax.Value, tax.Paid)).Should().Equal(
            ("Single tax", 5m, TaxPaid.Quarter), ("Military levy", 1m, TaxPaid.Quarter), ("ЄСВ", 1_902m, TaxPaid.Quarter));
        taxes[2].FixedIn(new DateOnly(2027, 1, 1)).Should().Be(2_100);
        taxes[2].FixedIn(new DateOnly(2030, 1, 1)).Should().Be(2_100, "until a new year's law, the last known amount");
    }

    [Fact]
    public void The_reserve_lies_on_the_hryvnia_taxed_account_with_the_most_taxed_income()
    {
        var less = new ReserveAccount(Guid.CreateVersion7(), "UAH", true, 10_000);
        var most = new ReserveAccount(Guid.CreateVersion7(), "UAH", true, 20_000);
        var dollars = new ReserveAccount(Guid.CreateVersion7(), "USD", true, 90_000);
        var salary = new ReserveAccount(Guid.CreateVersion7(), "UAH", false, 50_000);

        TaxReserve.PlaceOf([less, dollars, salary, most], salary.Id).Should().Be(most);
        TaxReserve.PlaceOf([dollars, less with { TaxedIncome = 0 }], null)!.Id
            .Should().Be(less.Id, "also before its first income");
    }

    [Fact]
    public void Without_a_hryvnia_taxed_account_the_reserve_lies_where_the_taxed_income_came()
    {
        var dollars = new ReserveAccount(Guid.CreateVersion7(), "USD", true, 40_000);
        var euros = new ReserveAccount(Guid.CreateVersion7(), "EUR", false, 60_000);
        var card = new ReserveAccount(Guid.CreateVersion7(), "UAH", false, 0);

        TaxReserve.PlaceOf([card, dollars], null).Should().Be(dollars);
        TaxReserve.PlaceOf([card, dollars], card.Id).Should().Be(dollars, "the last payment's account comes after");
        TaxReserve.PlaceOf([dollars, euros], null).Should().Be(euros, "only its category is taxed, and it took more");
        TaxReserve.PlaceOf([dollars, card with { TaxedIncome = 1_000 }], null)!.Id
            .Should().Be(card.Id, "a hryvnia one first");
    }

    [Fact]
    public void Before_any_taxed_income_the_reserve_lies_on_the_last_payments_account_else_a_taxed_one()
    {
        var dollars = new ReserveAccount(Guid.CreateVersion7(), "USD", true, 0);
        var card = new ReserveAccount(Guid.CreateVersion7(), "UAH", false, 0);

        TaxReserve.PlaceOf([dollars, card], card.Id).Should().Be(card);
        TaxReserve.PlaceOf([dollars, card], null).Should().Be(dollars);
        TaxReserve.PlaceOf([card], null).Should().BeNull();
    }

    [Fact]
    public void The_reserves_money_is_in_hryvnias_and_in_the_accounts_currency_at_the_rate()
    {
        var dollars = new ReserveAccount(Guid.CreateVersion7(), "USD", true, 40_000);
        QuarterMoney[] quarters =
        [
            new(October, [], 4_822, [], [], null),
            new(new DateOnly(2027, 1, 1), [], 0, [], [], null),
        ];

        var move = TaxReserve.MovesOf(Olena, quarters, dollars, 1 / 45m, Now).Should().ContainSingle().Subject;
        (move.AccountId, move.Amount, move.AccountAmount).Should().Be((dollars.Id, 4_822m, 107m));

        TaxReserve.MovesOf(Olena, quarters, dollars, null, Now).Should().ContainSingle("the jar still holds it")
            .Which.Should().Match<JarMove>(held => held.AccountId == TaxReserve.NoAccount && held.Amount == 4_822);
        TaxReserve.MovesOf(Olena, quarters, null, null, Now).Should().ContainSingle()
            .Which.AccountId.Should().Be(TaxReserve.NoAccount);
    }

    [Fact]
    public void A_due_date_is_a_day_months_after_the_periods_last_month_and_at_most_its_last_day()
    {
        new TaxDue(20, 1).For(December).Should().Be(new DateOnly(2027, 1, 20));
        new TaxDue(19, 2).For(December).Should().Be(new DateOnly(2027, 2, 19));
        new TaxDue(31, 2).For(December).Should().Be(new DateOnly(2027, 2, 28));
    }

    [Fact]
    public void The_months_tax_is_each_percentage_of_taxed_income_plus_each_fixed_sum()
    {
        var tax = MonthTax.Of(December, Preset(), 52_000, null, null);

        tax.Parts.Select(part => part.Amount).Should().Equal(2_600, 520, 1_902);
        tax.Worked.Should().Be(5_022);
        tax.Total.Should().Be(5_022);
        tax.IntoReserve.Should().Be(5_022);
        tax.ThisMonth.Should().Be(0);
        tax.Rate.Should().Be(6);
    }

    [Fact]
    public void Before_income_comes_in_the_expected_income_counts_and_a_fixed_sum_always_does()
    {
        MonthTax.Of(December, Preset(), 0, 50_000, null).Should().Match<MonthTax>(tax =>
            tax.OnExpected && tax.Worked == 3_000 + 1_902);
        MonthTax.Of(December, Preset(), 0, null, null).Worked.Should().Be(1_902);
        MonthTax.Of(December, Preset(), 10_000, 50_000, null).Should().Match<MonthTax>(tax =>
            !tax.OnExpected && tax.Worked == 600 + 1_902);
    }

    [Fact]
    public void A_sum_by_hand_replaces_the_worked_out_one_and_monthly_taxes_keep_their_part_of_it()
    {
        var taxes = Preset();
        taxes[2].Update(new TaxDetails("ЄСВ", TaxKind.Fixed, 1_902, TaxPaid.Month, new TaxDue(20, 1), true), null);

        var tax = MonthTax.Of(December, taxes, 52_000, null, 6_000);

        tax.Total.Should().Be(6_000);
        tax.ThisMonth.Should().Be(1_902);
        tax.IntoReserve.Should().Be(4_098);
    }

    [Fact]
    public void Switching_how_a_tax_is_paid_counts_from_the_next_month()
    {
        var tax = Preset()[0];

        tax.Update(new TaxDetails("Single tax", TaxKind.Percent, 5, TaxPaid.Month, null), new DateOnly(2026, 12, 18));

        tax.PaidIn(December).Should().Be(TaxPaid.Quarter);
        tax.PaidIn(new DateOnly(2027, 1, 1)).Should().Be(TaxPaid.Month);
    }

    [Fact]
    public void A_quarters_due_dates_name_the_taxes_due_on_each_and_none_for_a_tax_without_one()
    {
        TaxReserve.DueOf(October, Preset()).Should().BeEquivalentTo(
            new[]
            {
                new QuarterDue(new DateOnly(2027, 1, 20), ["ЄСВ"]),
                new QuarterDue(new DateOnly(2027, 2, 19), ["Single tax", "Military levy"]),
            },
            options => options.WithStrictOrdering());
        var own = Tax.Create(Olena, new TaxDetails("Income tax", TaxKind.Percent, 10, TaxPaid.Quarter, null), 0, Now);
        TaxReserve.DueOf(October, [own]).Should().BeEmpty();
    }

    [Fact]
    public void Payments_draw_from_the_quarter_in_date_order_and_the_rest_counts_in_their_month()
    {
        var quarter = TaxReserve.Of(
            October,
            new DateOnly(2027, 1, 10),
            month => month.Month == 10 ? 4_800 : month.Month == 11 ? 5_500 : 5_200,
            [
                new ReservePayment(Guid.CreateVersion7(), new DateOnly(2027, 1, 9), October, 12_000),
                new ReservePayment(Guid.CreateVersion7(), new DateOnly(2026, 12, 15), October, 5_706),
            ],
            Preset(),
            null);

        quarter.SetAside.Should().Be(15_500);
        quarter.Payments.Select(payment => (payment.FromReserve, payment.InMonth)).Should().Equal(
            (5_706m, 0m), (9_794m, 2_206m));
        quarter.Left.Should().Be(0);
        TaxReserve.ShouldClose(quarter, new DateOnly(2027, 1, 10)).Should().Be(new DateOnly(2027, 1, 9));
    }

    [Fact]
    public void A_quarter_with_due_dates_closes_after_the_last_one_and_releases_whats_left()
    {
        var quarter = TaxReserve.Of(
            October, new DateOnly(2027, 2, 20), _ => 5_000, [], Preset(), null);

        quarter.Months.Should().HaveCount(3);
        TaxReserve.ShouldClose(quarter, new DateOnly(2027, 2, 19)).Should().BeNull();
        TaxReserve.ShouldClose(quarter, new DateOnly(2027, 2, 20)).Should().Be(new DateOnly(2027, 2, 20));

        var closed = quarter with { Closed = new ClosedQuarter(October, new DateOnly(2027, 2, 20), 15_000, false) };
        closed.Left.Should().Be(0);
        closed.Released.Should().Be(15_000);
    }

    [Fact]
    public void A_quarter_of_own_taxes_without_due_dates_stays_open_until_used_up_or_closed()
    {
        var own = Tax.Create(Olena, new TaxDetails("Income tax", TaxKind.Percent, 10, TaxPaid.Quarter, null), 0, Now);

        var quarter = TaxReserve.Of(October, new DateOnly(2027, 6, 1), _ => 1_000, [], [own], null);

        quarter.LastDue.Should().BeNull();
        TaxReserve.ShouldClose(quarter, new DateOnly(2027, 6, 1)).Should().BeNull();
        quarter.Left.Should().Be(3_000);
    }

    [Fact]
    public void A_payment_draws_from_the_quarter_before_while_it_is_open_else_from_its_own()
    {
        var open = TaxReserve.Of(October, new DateOnly(2027, 1, 10), _ => 1_000, [], Preset(), null);
        var closed = open with { Closed = new ClosedQuarter(October, new DateOnly(2027, 1, 5), 3_000, true) };

        TaxReserve.QuarterToPay(new DateOnly(2027, 1, 10), [open]).Should().Be(October);
        TaxReserve.QuarterToPay(new DateOnly(2027, 1, 10), [closed]).Should().Be(new DateOnly(2027, 1, 1));
        TaxReserve.QuarterToPay(new DateOnly(2026, 12, 15), [open]).Should().Be(October);
    }

    [Fact]
    public void A_quarter_kept_open_after_its_last_tax_went_holds_its_sum_and_adds_the_months_after()
    {
        // Reset in November with 9 000 ₴ set aside; the preset set up again fills December
        var kept = new TaxQuarter { UserId = Olena, Quarter = October, SetAside = 9_000, KeptIn = new DateOnly(2026, 11, 1) };

        var quarter = TaxReserve.Of(
            October, new DateOnly(2026, 12, 18), _ => 5_022, [], Preset(), kept.ToClosed(), kept.ToKept());

        quarter.SetAside.Should().Be(9_000 + 5_022);
        quarter.Closed.Should().BeNull();
    }

    [Fact]
    public void A_quarter_kept_open_without_a_month_holds_all_its_months()
    {
        var kept = new TaxQuarter { UserId = Olena, Quarter = October, SetAside = 9_000 };

        var quarter = TaxReserve.Of(October, new DateOnly(2026, 12, 18), _ => 5_022, [], [], null, kept.ToKept());

        quarter.SetAside.Should().Be(9_000);
    }

    [Fact]
    public void A_closed_quarter_is_not_kept_open()
    {
        var closed = new TaxQuarter
        {
            UserId = Olena, Quarter = October, SetAside = 9_000, ClosedOn = new DateOnly(2027, 2, 20),
        };

        closed.ToKept().Should().BeNull();
        closed.ToClosed().Should().NotBeNull();
    }

    [Fact]
    public void Money_taken_out_by_hand_draws_from_the_quarter_and_stays_marked_as_taken_out()
    {
        var quarter = TaxReserve.Of(
            October,
            new DateOnly(2026, 12, 18),
            _ => 5_000,
            [new ReservePayment(Guid.CreateVersion7(), new DateOnly(2026, 12, 10), October, 2_000, TakenOut: true)],
            Preset(),
            null);

        quarter.Payments.Should().ContainSingle().Which.TakenOut.Should().BeTrue();
        quarter.Left.Should().Be(13_000);
    }
}
