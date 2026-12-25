using Microsoft.EntityFrameworkCore;
using PupBudgetPlanner.Application.Categories;
using PupBudgetPlanner.Application.ExchangeRates;
using PupBudgetPlanner.Application.Families;
using PupBudgetPlanner.Application.Reports;
using PupBudgetPlanner.Domain.Transactions;
using PupBudgetPlanner.Infrastructure.Persistence;

namespace PupBudgetPlanner.Infrastructure.Reports;

internal sealed class ReportService(AppDbContext dbContext, IExchangeRateService rates, TimeProvider clock)
    : IReportService
{
    public async Task<Report> ReportAsync(
        MoneyScope scope, ReportPeriod period, string? currency, CancellationToken cancellationToken)
    {
        // The viewer's own, whoever's money it is (F-024)
        currency ??= await dbContext.Users.AsNoTracking()
            .Where(user => user.Id == scope.ViewerId)
            .Select(user => user.ReportCurrency)
            .SingleOrDefaultAsync(cancellationToken) ?? ReportCurrency.Default;
        var today = Kyiv.Today(clock);
        var data = await DataAsync(scope, period, cancellationToken);

        // Rates are kept once asked for (ADR 0019): only days not kept yet ask the NBU, one at a time
        var ratesOf = new Dictionary<DateOnly, DayRates>();
        foreach (var day in ReportBuilder.RateDaysOf(period, currency, today, data))
        {
            ratesOf[day] = await rates.RatesOnAsync(day, cancellationToken);
        }

        return ReportBuilder.Build(period, currency, today, data, ratesOf);
    }

    private async Task<ReportData> DataAsync(MoneyScope scope, ReportPeriod period, CancellationToken cancellationToken)
    {
        var people = scope.People;
        var kept = scope.Kept;
        // The others' private categories aren't rows of the viewer's report (F-030)
        var groups = kept.Shown(await dbContext.CategoryGroups.AsNoTracking()
            .Where(group => people.Contains(group.UserId))
            .Include(group => group.Categories)
            .ToListAsync(cancellationToken));

        var transactions = dbContext.Transactions.AsNoTracking()
            .Where(transaction => people.Contains(transaction.UserId));
        // What the others keep is left out of the totals by category; a balance-only account's still count (F-030)
        var counted = transactions.CountedFor(kept);

        // Transfers are neither income nor expense (business rule 2): they only move the balances below
        var amounts = await (
                from transaction in counted
                where transaction.Type != TransactionType.Transfer &&
                      transaction.Date >= period.First && transaction.Date <= period.Last
                join account in dbContext.Accounts on transaction.AccountId equals account.Id
                group transaction by new { transaction.Date, transaction.Type, account.Currency, transaction.CategoryId }
                into same
                select new ReportAmount(
                    same.Key.Date,
                    same.Key.Type,
                    same.Key.Currency,
                    same.Key.CategoryId!.Value,
                    same.Sum(transaction => transaction.Amount)))
            .ToListAsync(cancellationToken);

        // Imported months (F-040, ADR 0048) are on no account: they count here and never in the balances below
        var privateCategories = kept.PrivateCategories;
        var imported = dbContext.ImportedEntries.AsNoTracking()
            .Where(entry => people.Contains(entry.UserId) && !privateCategories.Contains(entry.CategoryId));
        amounts.AddRange(await imported
            .Where(entry => entry.Date >= period.First && entry.Date <= period.Last)
            .GroupBy(entry => new { entry.Date, entry.Type, entry.Currency, entry.CategoryId })
            .Select(same => new ReportAmount(
                same.Key.Date,
                same.Key.Type,
                same.Key.Currency,
                same.Key.CategoryId,
                same.Sum(entry => entry.Amount)))
            .ToListAsync(cancellationToken));

        var accounts = (await dbContext.Accounts.AsNoTracking()
                .Where(account => people.Contains(account.UserId))
                .ToListAsync(cancellationToken))
            .Where(account => kept.Shows(account.Id))
            .Select(account => new ReportAccount(
                account.Id,
                account.Currency,
                account.OpeningBalance,
                account.OpeningDate,
                account.ArchivedAt is { } archivedAt ? Kyiv.DateOf(archivedAt) : null))
            .ToList();

        // Each account's movement a month up to the period's end, on both sides of a transfer (F-019): every
        // transaction, as the balances are; only a hidden account's are left out (F-030)
        var hidden = kept.HiddenAccounts;
        var upToEnd = transactions.Where(transaction => transaction.Date <= period.Last);
        var outgoing = await upToEnd
            .Where(transaction => !hidden.Contains(transaction.AccountId))
            .GroupBy(transaction => new
            {
                transaction.AccountId, transaction.Type, transaction.Date.Year, transaction.Date.Month,
            })
            .Select(same => new
            {
                same.Key.AccountId,
                same.Key.Type,
                same.Key.Year,
                same.Key.Month,
                Amount = same.Sum(transaction => transaction.Amount),
            })
            .ToListAsync(cancellationToken);
        var incoming = await upToEnd
            .Where(transaction => transaction.ToAccountId != null && !hidden.Contains(transaction.ToAccountId.Value))
            .GroupBy(transaction => new { AccountId = transaction.ToAccountId!.Value, transaction.Date.Year, transaction.Date.Month })
            .Select(same => new MonthMovement(
                same.Key.AccountId, same.Key.Year, same.Key.Month, same.Sum(transaction => transaction.ToAmount ?? 0)))
            .ToListAsync(cancellationToken);
        var movements = outgoing
            .Select(sum => new MonthMovement(
                sum.AccountId, sum.Year, sum.Month, Transaction.MovementOf(sum.Type, sum.Amount)))
            .Concat(incoming)
            .ToList();

        var firstTransaction = await counted.MinAsync(transaction => (DateOnly?)transaction.Date, cancellationToken);
        var firstOpening = accounts.Count == 0 ? (DateOnly?)null : accounts.Min(account => account.OpeningDate);
        var firstImported = await imported.MinAsync(entry => (DateOnly?)entry.Date, cancellationToken);
        var firstDay = new[] { firstTransaction, firstOpening, firstImported }.Min();

        if (!scope.IsTogether)
        {
            return new ReportData(groups, amounts, accounts, movements, firstDay);
        }

        // Together, categories of the same group and name are one row (F-024, open point 5)
        var merged = FamilyCategories.Of(people, groups);
        var mergedAmounts = amounts
            .Select(amount => amount with { CategoryId = merged.MergedIdOf(amount.CategoryId) })
            .ToList();
        return new ReportData(merged.Groups, mergedAmounts, accounts, movements, firstDay);
    }
}
