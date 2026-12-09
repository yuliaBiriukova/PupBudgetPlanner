using PupBudgetPlanner.Domain.Jars;

namespace PupBudgetPlanner.Domain.Tests.Jars;

public sealed class SavedMoneyConversionTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 9, 9, 0, 0, TimeSpan.Zero);
    private static readonly IReadOnlyDictionary<string, decimal> Rates =
        new Dictionary<string, decimal> { ["USD"] = 41.35m, ["EUR"] = 48.2m };

    private static JarMove Saved(decimal intoJar, decimal fromAccount) =>
        JarMove.Of(Guid.Empty, Guid.Empty, new DateOnly(2026, 12, 9), JarMoveKind.SavedMoney, intoJar, fromAccount, Now);

    [Fact]
    public void A_jar_in_the_months_currency_gets_the_part_as_it_is()
    {
        SavedMoneyConversion.Of(3_000.4m, "UAH", "UAH", "UAH", new Dictionary<string, decimal>())
            .Should().Be(new SavedMoneyAmounts(3_000, 3_000));
    }

    [Fact]
    public void A_dollar_jar_gets_the_part_at_the_rate_from_a_hryvnia_account_or_a_dollar_one()
    {
        // 4 135 ₴ is $100; a hryvnia account gives the hryvnias, a dollar account the dollars
        SavedMoneyConversion.Of(4_135, "UAH", "USD", "UAH", Rates).Should().Be(new SavedMoneyAmounts(100, 4_135));
        SavedMoneyConversion.Of(4_135, "UAH", "USD", "USD", Rates).Should().Be(new SavedMoneyAmounts(100, 100));
    }

    [Fact]
    public void Without_a_rate_for_the_jars_currency_there_is_none()
    {
        SavedMoneyConversion.Of(4_135, "UAH", "PLN", "UAH", Rates).Should().BeNull();
    }

    [Fact]
    public void A_part_given_before_comes_back_in_the_months_currency()
    {
        // The jar's side, the account's side, or both in dollars at the day's rate
        SavedMoneyConversion.InMonthCurrency(Saved(3_000, 3_000), "UAH", "UAH", "UAH", Rates).Should().Be(3_000);
        SavedMoneyConversion.InMonthCurrency(Saved(100, 4_135), "UAH", "USD", "UAH", Rates).Should().Be(4_135);
        SavedMoneyConversion.InMonthCurrency(Saved(100, 100), "UAH", "USD", "USD", Rates).Should().Be(4_135);
        SavedMoneyConversion.InMonthCurrency(Saved(100, 100), "UAH", "PLN", "PLN", Rates).Should().BeNull();
    }
}
