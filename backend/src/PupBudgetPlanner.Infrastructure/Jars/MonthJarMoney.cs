using Microsoft.EntityFrameworkCore;
using PupBudgetPlanner.Application.ExchangeRates;
using PupBudgetPlanner.Domain;
using PupBudgetPlanner.Domain.Jars;
using PupBudgetPlanner.Infrastructure.Persistence;

namespace PupBudgetPlanner.Infrastructure.Jars;

/// <summary>
/// The month's jar money (I-043), in the month's currency, for a person's month and for the family's: what comes out of
/// what's left of it (<see cref="JarMoney.PutInDuring"/>).
/// </summary>
internal static class MonthJarMoney
{
    /// <summary>
    /// A person's month: what they put by hand into their own jars, and their own month's saved money put into any jar
    /// (a family one too). Money put by hand into a family jar is the family's month's (owner, 2026-12-11).
    /// </summary>
    public static Task<decimal> OfPersonAsync(
        AppDbContext dbContext,
        IExchangeRateService rates,
        Guid userId,
        DateOnly month,
        string currency,
        CancellationToken cancellationToken) =>
        SumAsync(dbContext, rates, userId, familyId: null, month, currency, cancellationToken);

    /// <summary>
    /// The family's month: what anyone put by hand into the family's jars, and the family's month's saved money put
    /// into them.
    /// </summary>
    public static Task<decimal> OfFamilyAsync(
        AppDbContext dbContext,
        IExchangeRateService rates,
        Guid familyId,
        DateOnly month,
        string currency,
        CancellationToken cancellationToken) =>
        SumAsync(dbContext, rates, userId: null, familyId, month, currency, cancellationToken);

    private static async Task<decimal> SumAsync(
        AppDbContext dbContext,
        IExchangeRateService rates,
        Guid? userId,
        Guid? familyId,
        DateOnly month,
        string currency,
        CancellationToken cancellationToken)
    {
        var last = month.AddMonths(1).AddDays(-1);
        var all =
            from move in dbContext.JarMoves.AsNoTracking()
            join jar in dbContext.Jars on move.JarId equals jar.Id
            join account in dbContext.Accounts on move.AccountId equals account.Id
            where ((move.Kind == JarMoveKind.PutIn || move.Kind == JarMoveKind.TakeOut) &&
                   move.Date >= month && move.Date <= last) ||
                  (move.Kind == JarMoveKind.SavedMoney && move.Month == month)
            select new { Move = move, JarFamily = jar.FamilyId, JarCurrency = jar.Currency, account.UserId,
                AccountCurrency = account.Currency };
        var whose = familyId is { } family
            ? all.Where(row => row.JarFamily == family &&
                               (row.Move.Kind != JarMoveKind.SavedMoney || row.Move.ForFamily))
            : all.Where(row => row.UserId == userId &&
                               (row.Move.Kind == JarMoveKind.SavedMoney ? !row.Move.ForFamily : row.JarFamily == null));
        var rows = await whose.ToListAsync(cancellationToken);

        // In the month's currency (I-039); a jar and an account both in another one need the rates of the day
        var converted = new List<(JarMove Move, decimal InMonth)>();
        foreach (var row in rows)
        {
            var day = row.JarCurrency != currency && row.AccountCurrency != currency
                ? (await rates.RatesOnAsync(row.Move.Date, cancellationToken)).ToUah
                : new Dictionary<string, decimal>();
            converted.Add((row.Move, SavedMoneyConversion.InMonthCurrency(
                row.Move, currency, row.JarCurrency, row.AccountCurrency, day) ?? 0));
        }

        return Money.Whole(JarMoney.PutInDuring(month, converted));
    }
}
