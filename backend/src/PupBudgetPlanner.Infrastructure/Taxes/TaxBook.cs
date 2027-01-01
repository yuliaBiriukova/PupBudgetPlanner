using Microsoft.EntityFrameworkCore;
using Npgsql;
using PupBudgetPlanner.Application.ExchangeRates;
using PupBudgetPlanner.Domain.Accounts;
using PupBudgetPlanner.Domain.ExchangeRates;
using PupBudgetPlanner.Domain.Jars;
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

    /// <summary>Drops the person's taxes read so far, after they changed.</summary>
    public void Forget(Guid userId) => taxesOf.Remove(userId);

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

    /// <summary>
    /// The person's tax payments from the reserve, in hryvnias at their day's rate, and the money taken out of the Taxes
    /// jar by hand: it draws from the quarter a payment that day would (ADR 0046), without being an expense.
    /// </summary>
    private async Task<List<ReservePayment>> PaymentsAsync(
        Guid userId, IReadOnlyCollection<TaxQuarter> closed, DateOnly? since, CancellationToken cancellationToken)
    {
        var takenOut = await (
                from move in dbContext.JarMoves.AsNoTracking()
                join jar in dbContext.Jars on move.JarId equals jar.Id
                where jar.UserId == userId && jar.IsTaxReserve && move.Kind == JarMoveKind.TakeOut
                select new { move.Id, move.Date, move.Amount })
            .ToListAsync(cancellationToken);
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

        // The reserve's first quarter: a quarter before it never was, so it can't be drawn from
        var first = payments.Select(payment => (DateOnly?)payment.Quarter).Append(since).Min();
        foreach (var move in takenOut)
        {
            var before = TaxReserve.QuarterOf(move.Date).AddMonths(-3);
            var open = first is { } start && before >= TaxReserve.QuarterOf(start) &&
                       !closed.Any(row => row.Quarter == before && row.ClosedOn is { } on && on <= move.Date);
            payments.Add(new ReservePayment(
                move.Id, move.Date, open ? before : TaxReserve.QuarterOf(move.Date), -move.Amount, TakenOut: true));
        }

        return payments;
    }

    /// <summary>
    /// The Taxes jar's money as moves (ADR 0046), so the Jars page and the accounts' free money read it like any jar's:
    /// one per open quarter, what it holds, on the account it lies on. An account in another currency holds it at today's
    /// NBU rate (B-050). Not kept, and no month's jar money.
    /// </summary>
    public async Task<List<JarMove>> ReserveMovesAsync(Guid userId, Guid jarId, CancellationToken cancellationToken)
    {
        var quarters = await ReserveAsync(userId, cancellationToken);
        if (quarters.All(quarter => quarter.Left == 0))
        {
            return [];
        }

        var account = await PlaceAsync(userId, cancellationToken);
        var rate = account is null ? null : await RateOfUahAsync(account.Currency, cancellationToken);
        return TaxReserve.MovesOf(jarId, quarters, account, rate, clock.GetUtcNow());
    }

    /// <summary>What one hryvnia is in <paramref name="currency"/> today; none without a rate.</summary>
    private async Task<decimal?> RateOfUahAsync(string currency, CancellationToken cancellationToken) =>
        currency == Currencies.Hryvnia
            ? 1
            : Conversion.Rate(
                Currencies.Hryvnia, currency, (await rates.RatesOnAsync(Today, cancellationToken)).ToUah);

    /// <summary>The account the Taxes jar's money lies on (<see cref="TaxReserve.PlaceOf"/>).</summary>
    private async Task<ReserveAccount?> PlaceAsync(Guid userId, CancellationToken cancellationToken)
    {
        var accounts = await dbContext.Accounts.AsNoTracking()
            .Where(account => account.UserId == userId && account.ArchivedAt == null)
            .Select(account => new { account.Id, account.Currency, account.IsTaxed })
            .ToListAsync(cancellationToken);
        var incomes = await (
                from transaction in dbContext.Transactions.AsNoTracking()
                join account in dbContext.Accounts on transaction.AccountId equals account.Id
                join category in dbContext.Categories on transaction.CategoryId equals category.Id
                where transaction.UserId == userId && transaction.Type == TransactionType.Income &&
                      (account.IsTaxed || category.IsTaxed)
                group transaction by account.Id
                into same
                select new { same.Key, Sum = same.Sum(transaction => transaction.Amount) })
            .ToDictionaryAsync(row => row.Key, row => row.Sum, cancellationToken);
        var lastPaidFrom = await (
                from transaction in dbContext.Transactions.AsNoTracking()
                join account in dbContext.Accounts on transaction.AccountId equals account.Id
                where transaction.UserId == userId && transaction.TaxQuarter != null &&
                      account.Currency == Currencies.Hryvnia && account.ArchivedAt == null
                orderby transaction.Date descending
                select (Guid?)account.Id)
            .FirstOrDefaultAsync(cancellationToken);

        var candidates = new List<ReserveAccount>();
        foreach (var account in accounts)
        {
            candidates.Add(new ReserveAccount(
                account.Id,
                account.Currency,
                account.IsTaxed,
                incomes.TryGetValue(account.Id, out var income)
                    ? await InUahAsync(income, account.Currency, Today, cancellationToken)
                    : 0));
        }

        return TaxReserve.PlaceOf(candidates, lastPaidFrom);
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
        var since = taxes.Select(tax => DateOnly.FromDateTime(tax.CreatedAt.UtcDateTime))
            .Concat(closed.Select(row => row.Quarter))
            .Select(day => (DateOnly?)day)
            .Min();
        var payments = await PaymentsAsync(userId, closed, since, cancellationToken);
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
            // A quarter kept open still adds the months after it was kept
            if (row is not { ClosedOn: not null })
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
                row?.ToKept());
            if (TaxReserve.ShouldClose(money, today) is { } closedOn)
            {
                if (row is null)
                {
                    row = new TaxQuarter { UserId = userId, Quarter = quarter };
                    dbContext.TaxQuarters.Add(row);
                }

                row.SetAside = money.SetAside;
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
            try
            {
                await dbContext.SaveChangesAsync(cancellationToken);
            }
            catch (DbUpdateException exception) when (exception.InnerException is PostgresException
            {
                SqlState: PostgresErrorCodes.UniqueViolation,
            })
            {
                // Another page loading at the same time closed the same quarter first: its row stands, with the same sum
                foreach (var entry in exception.Entries)
                {
                    entry.State = EntityState.Detached;
                }
            }
        }

        return quarters;
    }

    /// <summary>What the reserve holds: the open quarters' money, less what was taken out of its jar by hand.</summary>
    public static decimal HeldIn(IEnumerable<QuarterMoney> quarters) => quarters.Sum(quarter => quarter.Left);
}
