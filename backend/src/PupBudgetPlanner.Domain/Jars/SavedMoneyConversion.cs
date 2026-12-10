using PupBudgetPlanner.Domain.ExchangeRates;

namespace PupBudgetPlanner.Domain.Jars;

/// <summary>What a part of a month's saved money comes to in the jar's currency and the account's.</summary>
public sealed record SavedMoneyAmounts(decimal IntoJar, decimal FromAccount);

/// <summary>
/// A month's saved money is in the month's currency; a jar or an account in another one gets its part at the NBU rate
/// of the day (I-039), as Put in does (F-034). The account is in the month's currency or the jar's. Pure, so it is tested
/// without a database.
/// </summary>
public static class SavedMoneyConversion
{
    /// <summary>
    /// <paramref name="amount"/> of the month's saved money into a jar from an account, whole; null without a rate.
    /// </summary>
    public static SavedMoneyAmounts? Of(
        decimal amount,
        string monthCurrency,
        string jarCurrency,
        string accountCurrency,
        IReadOnlyDictionary<string, decimal> ratesToUah)
    {
        amount = Money.Whole(amount);
        var intoJar = amount;
        if (jarCurrency != monthCurrency)
        {
            if (Conversion.Rate(monthCurrency, jarCurrency, ratesToUah) is not { } rate)
            {
                return null;
            }

            intoJar = Money.Whole(amount * rate);
        }

        return new SavedMoneyAmounts(intoJar, accountCurrency == monthCurrency ? amount : intoJar);
    }

    /// <summary>
    /// A part given before, back in the month's currency: as it was given on the jar's or the account's side, or with
    /// both in another currency at the rate of the day it went in (<paramref name="ratesToUah"/>); null without one.
    /// </summary>
    public static decimal? InMonthCurrency(
        JarMove move,
        string monthCurrency,
        string jarCurrency,
        string accountCurrency,
        IReadOnlyDictionary<string, decimal> ratesToUah) =>
        jarCurrency == monthCurrency ? move.Amount
        : accountCurrency == monthCurrency ? move.AccountAmount
        : move.Amount * Conversion.Rate(jarCurrency, monthCurrency, ratesToUah);
}
