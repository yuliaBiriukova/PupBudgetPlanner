using Microsoft.EntityFrameworkCore;
using PupBudgetPlanner.Application.ExchangeRates;
using PupBudgetPlanner.Domain.Accounts;
using PupBudgetPlanner.Domain.ExchangeRates;
using PupBudgetPlanner.Domain.Taxes;
using PupBudgetPlanner.Domain.Transactions;
using PupBudgetPlanner.Infrastructure.Persistence;

namespace PupBudgetPlanner.Infrastructure.Taxes;

/// <summary>
/// A person's taxes as the other services read them (F-039, ADR 0046): the month's tax and the reserve's quarters,
/// worked out from the person's taxes, their taxed income and their tax payments. Taxes are in hryvnias: ЄСВ's sum is,
/// and income in another currency is counted at the NBU rate of its day (Background).
/// </summary>
internal sealed class TaxBook(AppDbContext dbContext, IExchangeRateService rates, TimeProvider clock)
{
    private readonly Dictionary<Guid, List<Tax>> taxesOf = [];

    public DateOnly Today => Kyiv.Today(clock);

    public async Task<List<Tax>> TaxesAsync(Guid userId, CancellationToken cancellationToken)
    {
        if (!taxesOf.TryGetValue(userId, out var taxes))
        {
            taxes = await dbContext.Taxes.AsNoTracking()
                .Where(tax => tax.UserId == userId)
                .OrderBy(tax => tax.Order)
                .ToListAsync(cancellationToken);
            taxesOf[userId] = taxes;
        }

        return taxes;
    }

    /// <summary>The taxes that count in <paramref name="month"/>: those set up by its end (no tax counts back in time).</summary>
    private static List<Tax> CountingIn(IEnumerable<Tax> taxes, DateOnly month)
    {
        var end = month.AddMonths(1);
        return taxes.Where(tax => DateOnly.FromDateTime(tax.CreatedAt.UtcDateTime) < end).ToList();
    }

    /// <summary>
    /// The person's taxed income in <paramref name="month"/> in hryvnias: income into a taxed account or in a taxed
    /// category, each at the NBU rate of its day; with <paramref name="hidden"/>, income on those accounts is left out
    /// (the family's month, Q-017).
    /// </summary>
    public async Task<decimal> TaxedIncomeAsync(
        Guid userId, DateOnly month, CancellationToken cancellationToken, ISet<Guid>? hidden = null)
    {
        var last = month.AddMonths(1).AddDays(-1);
        var rows = await (
                from transaction in dbContext.Transactions.AsNoTracking()
                where transaction.UserId == userId && transaction.Type == TransactionType.Income &&
                      transaction.Date >= month && transaction.Date <= last
                join account in dbContext.Accounts on transaction.AccountId equals account.Id
                join category in dbContext.Categories on transaction.CategoryId equals category.Id
                where account.IsTaxed || category.IsTaxed
                select new { transaction.Date, transaction.AccountId, account.Currency, transaction.Amount })
            .ToListAsync(cancellationToken);
        var sum = 0m;
        foreach (var row in rows.Where(row => hidden?.Contains(row.AccountId) != true))
        {
            sum += await InUahAsync(row.Amount, row.Currency, row.Date, cancellationToken);
        }

        return Domain.Money.Whole(sum);
    }

    private async Task<decimal> InUahAsync(decimal amount, string currency, DateOnly day, CancellationToken cancellationToken)
    {
        if (currency == Currencies.Hryvnia)
        {
            return amount;
        }

        var rate = Conversion.Rate(currency, Currencies.Hryvnia, (await rates.RatesOnAsync(day, cancellationToken)).ToUah);
        return amount * (rate ?? 0);
    }

    /// <summary>The person's month's taxes; none for a person without taxes then.</summary>
    public async Task<MonthTax?> MonthAsync(
        Guid userId, DateOnly month, CancellationToken cancellationToken, ISet<Guid>? hidden = null)
    {
        var taxes = CountingIn(await TaxesAsync(userId, cancellationToken), month);
        if (taxes.Count == 0)
        {
            return null;
        }

        var plan = await dbContext.BudgetMonths.AsNoTracking()
            .Where(other => other.UserId == userId && other.Month == month)
            .Select(other => new { other.TaxExpected, other.TaxByHand })
            .SingleOrDefaultAsync(cancellationToken);
        var income = await TaxedIncomeAsync(userId, month, cancellationToken, hidden);
        return MonthTax.Of(month, taxes, income, plan?.TaxExpected, plan?.TaxByHand);
    }

    /// <summary>The person's tax payments from the reserve, in hryvnias at their day's rate.</summary>
    private async Task<List<ReservePayment>> PaymentsAsync(Guid userId, CancellationToken cancellationToken)
    {
        var rows = await (
                from transaction in dbContext.Transactions.AsNoTracking()
                where transaction.UserId == userId && transaction.TaxQuarter != null
                join account in dbContext.Accounts on transaction.AccountId equals account.Id
                select new { transaction.Id, transaction.Date, Quarter = transaction.TaxQuarter!.Value, account.Currency,
                    transaction.Amount })
            .ToListAsync(cancellationToken);
        var payments = new List<ReservePayment>();
        foreach (var row in rows)
        {
            payments.Add(new ReservePayment(
                row.Id, row.Date, row.Quarter, Domain.Money.Whole(await InUahAsync(row.Amount, row.Currency, row.Date,
                    cancellationToken))));
        }

        return payments;
    }

    /// <summary>
    /// The reserve's quarters, the oldest first: every quarter since the person's first quarterly tax, up to today's.
    /// A quarter whose time has come is closed here and kept (ADR 0046), so what it let go of never changes.
    /// </summary>
    public async Task<IReadOnlyList<QuarterMoney>> ReserveAsync(Guid userId, CancellationToken cancellationToken)
    {
        var taxes = await TaxesAsync(userId, cancellationToken);
        if (taxes.Count == 0 && !await dbContext.TaxQuarters.AnyAsync(row => row.UserId == userId, cancellationToken))
        {
            return [];
        }

        var today = Today;
        var closed = await dbContext.TaxQuarters.Where(row => row.UserId == userId).ToListAsync(cancellationToken);
        var payments = await PaymentsAsync(userId, cancellationToken);
        var starts = taxes.Select(tax => DateOnly.FromDateTime(tax.CreatedAt.UtcDateTime))
            .Concat(closed.Select(row => row.Quarter))
            .Concat(payments.Select(payment => payment.Quarter))
            .ToList();
        var quarter = TaxReserve.QuarterOf(starts.Count == 0 ? today : starts.Min());
        var current = TaxReserve.QuarterOf(today);
        var monthTaxes = new Dictionary<DateOnly, decimal>();
        var quarters = new List<QuarterMoney>();
        var changed = false;
        for (; quarter <= current; quarter = quarter.AddMonths(3))
        {
            var row = closed.FirstOrDefault(other => other.Quarter == quarter);
            if (row is null)
            {
                foreach (var month in Enumerable.Range(0, 3).Select(index => quarter.AddMonths(index))
                             .Where(month => month <= new DateOnly(today.Year, today.Month, 1)))
                {
                    monthTaxes[month] = (await MonthAsync(userId, month, cancellationToken))?.IntoReserve ?? 0;
                }
            }

            var money = TaxReserve.Of(
                quarter,
                today,
                month => monthTaxes.GetValueOrDefault(month),
                payments,
                taxes,
                row?.ToClosed(),
                row is { ClosedOn: null } ? row.SetAside : null);
            if (TaxReserve.ShouldClose(money, today) is { } closedOn)
            {
                if (row is null)
                {
                    row = new TaxQuarter { UserId = userId, Quarter = quarter, SetAside = money.SetAside };
                    dbContext.TaxQuarters.Add(row);
                }

                row.ClosedOn = closedOn;
                changed = true;
                money = money with { Closed = row.ToClosed() };
            }

            // A quarter with nothing set aside and nothing paid is left out
            if (money.SetAside != 0 || money.Payments.Count > 0)
            {
                quarters.Add(money);
            }
        }

        if (changed)
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        return quarters;
    }

    /// <summary>What the reserve holds: the open quarters' money, less what was taken out of its jar by hand.</summary>
    public static decimal HeldIn(IEnumerable<QuarterMoney> quarters) => quarters.Sum(quarter => quarter.Left);
}
