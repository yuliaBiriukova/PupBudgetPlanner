using Microsoft.EntityFrameworkCore;
using PupBudgetPlanner.Application.Budgets;
using PupBudgetPlanner.Application.ExchangeRates;
using PupBudgetPlanner.Domain.Budgets;
using PupBudgetPlanner.Domain.Categories;
using PupBudgetPlanner.Domain.Jars;
using PupBudgetPlanner.Domain.Transactions;
using PupBudgetPlanner.Infrastructure.Jars;
using PupBudgetPlanner.Infrastructure.Persistence;
using PupBudgetPlanner.Infrastructure.Taxes;

namespace PupBudgetPlanner.Infrastructure.Budgets;

internal sealed class BudgetService(
    AppDbContext dbContext, IExchangeRateService rates, TimeProvider clock, TaxBook taxBook)
    : IBudgetService
{
    public async Task<MonthBudget> MonthAsync(Guid userId, DateOnly month, CancellationToken cancellationToken)
    {
        month = BudgetMonth.FirstDayOf(month);
        var currency = await dbContext.Users.AsNoTracking()
            .Where(user => user.Id == userId)
            .Select(user => user.ReportCurrency)
            .SingleOrDefaultAsync(cancellationToken) ?? ReportCurrency.Default;
        var groups = await ExpenseGroupsAsync(userId, cancellationToken);
        var plan = await PlanOfAsync(userId, month, tracked: false, cancellationToken);
        var startFrom = plan is null ? await LastPlannedBeforeAsync(userId, month, cancellationToken) : null;

        var last = month.AddMonths(1).AddDays(-1);
        var spending = await (
                from transaction in dbContext.Transactions.AsNoTracking()
                where transaction.UserId == userId && transaction.Type == TransactionType.Expense &&
                      !transaction.NotCounted && transaction.TaxQuarter == null && transaction.Date >= month &&
                      transaction.Date <= last
                join account in dbContext.Accounts on transaction.AccountId equals account.Id
                group transaction by new { transaction.Date, account.Currency, transaction.CategoryId }
                into same
                select new BudgetSpending(
                    same.Key.Date, same.Key.Currency, same.Key.CategoryId!.Value, same.Sum(t => t.Amount)))
            .ToListAsync(cancellationToken);
        // The month's income, for its saved money (F-034)
        var income = await (
                from transaction in dbContext.Transactions.AsNoTracking()
                where transaction.UserId == userId && transaction.Type == TransactionType.Income &&
                      transaction.Date >= month && transaction.Date <= last
                join account in dbContext.Accounts on transaction.AccountId equals account.Id
                group transaction by new { transaction.Date, account.Currency }
                into same
                select new BudgetSpending(same.Key.Date, same.Key.Currency, Guid.Empty, same.Sum(t => t.Amount)))
            .ToListAsync(cancellationToken);

        // I-049: the incomes added to the month's budget, tied to them, so each change counts; I-053: and the money
        // taken out of the person's own jars to spend
        var added = plan is null
            ? []
            : (await AddedAsync(userId, month, last, cancellationToken))
            .Concat(await TakenOutAsync(userId, month, cancellationToken))
            .ToList();
        // I-053: the expenses left out of the budget, for the saved money and to say how much
        var notCounted = await NotCountedAsync(userId, month, last, cancellationToken);

        // F-039: the month's taxes, the payments from the Taxes jar (only what the quarter didn't have counts here) and
        // what a quarter closed this month let go of
        var tax = await TaxOfAsync(userId, month, last, plan, spending, added, cancellationToken);

        // Only the days with money in another currency need their rates (kept once asked for, ADR 0019), and, when a
        // budget is kept in another one (I-041, I-042), those with spending in a third
        var foreign = plan?.LineCurrencies.Where(code => code != currency).ToList() ?? [];
        var ratesOf = new Dictionary<DateOnly, IReadOnlyDictionary<string, decimal>>();
        foreach (var day in spending.Concat(income)
                     .Where(row => row.Currency != currency || foreign.Any(code => code != row.Currency))
                     .Select(row => row.Date)
                     .Concat(added.Where(row => row.Currency != currency || foreign.Count > 0).Select(row => row.Date))
                     .Concat(notCounted.Where(row => row.Currency != currency).Select(row => row.Date))
                     .Distinct())
        {
            ratesOf[day] = (await rates.RatesOnAsync(day, cancellationToken)).ToUah;
        }

        var jars = await JarLinesAsync(userId, plan, month, last, cancellationToken);
        // The month's jar money (I-043): it comes out of what's left of the month
        var intoJars = await MonthJarMoney.OfPersonAsync(dbContext, rates, userId, month, currency, cancellationToken);
        // The quarterly taxes are set aside like jar money (ADR 0046), but are no saved money (B-054)
        var toTaxes = tax is { IntoReserve: > 0 } reserved
            ? await InCurrencyAsync(reserved.IntoReserve, currency, cancellationToken)
            : 0;

        var jarRates = await JarRatesAsync(userId, currency, cancellationToken);
        var lineRates = await LineRates.TodayAsync(rates, clock, foreign, currency, cancellationToken);
        var built = BudgetBuilder.Build(
            month,
            currency,
            groups,
            plan,
            startFrom,
            spending,
            income,
            ratesOf,
            jars,
            intoJars,
            jarRates.ByCurrency,
            lineRates,
            added,
            notCounted,
            toTaxes);

        built = built with { Tax = tax };

        // The budget Start from … copies (I-044), as the page says it
        if (startFrom is not { } from)
        {
            return built;
        }

        var copied = await dbContext.BudgetMonths.AsNoTracking()
            .Where(other => other.UserId == userId && other.Month == from)
            .Select(other => new { other.Total, other.TotalCurrency })
            .SingleAsync(cancellationToken);
        return built with
        {
            StartFromTotal = copied.Total,
            StartFromCurrency = copied.TotalCurrency is { } kept && kept != currency ? kept : null,
        };
    }

    /// <summary>Hryvnias in <paramref name="currency"/> at today's NBU rate; nothing without one.</summary>
    private async Task<decimal> InCurrencyAsync(decimal uah, string currency, CancellationToken cancellationToken)
    {
        if (currency == Domain.Accounts.Currencies.Hryvnia)
        {
            return uah;
        }

        var day = await rates.RatesOnAsync(Kyiv.Today(clock), cancellationToken);
        return uah * (Domain.ExchangeRates.Conversion.Rate(Domain.Accounts.Currencies.Hryvnia, currency, day.ToUah) ?? 0);
    }

    /// <summary>
    /// The month's Taxes line (F-039, ADR 0046). Its monthly part is the tax category's budget, in place of one the plan
    /// has for it; the month's payments from the Taxes jar count in its spending only past what their quarter had
    /// left; a quarter closed in the month adds what it let go of to the month's budget, as money taken out of a jar to
    /// spend does (I-053).
    /// </summary>
    private async Task<MonthTaxLine?> TaxOfAsync(
        Guid userId,
        DateOnly month,
        DateOnly last,
        BudgetMonth? plan,
        List<BudgetSpending> spending,
        List<IncomeToBudget> added,
        CancellationToken cancellationToken)
    {
        var tax = await taxBook.MonthAsync(userId, month, cancellationToken);
        var categoryId = tax is null && !await dbContext.TaxQuarters.AnyAsync(row => row.UserId == userId, cancellationToken)
            ? null
            : (await dbContext.TaxSettings.AsNoTracking()
                .Where(settings => settings.UserId == userId)
                .Select(settings => (Guid?)settings.CategoryId)
                .SingleOrDefaultAsync(cancellationToken));
        var payments = await (
                from transaction in dbContext.Transactions.AsNoTracking()
                where transaction.UserId == userId && transaction.Type == TransactionType.Expense &&
                      !transaction.NotCounted && transaction.TaxQuarter != null && transaction.Date >= month &&
                      transaction.Date <= last
                join account in dbContext.Accounts on transaction.AccountId equals account.Id
                select new { transaction.Id, transaction.Date, transaction.CategoryId, account.Currency, transaction.Amount })
            .ToListAsync(cancellationToken);
        var quarters = payments.Count > 0 || plan is not null
            ? await taxBook.ReserveAsync(userId, cancellationToken)
            : [];
        foreach (var payment in payments)
        {
            var drawn = quarters.SelectMany(quarter => quarter.Payments)
                .FirstOrDefault(other => other.TransactionId == payment.Id);
            // What the quarter had covers its share, in the payment's own currency
            var share = drawn is null || drawn.Amount == 0 ? 1 : drawn.InMonth / drawn.Amount;
            if (share > 0)
            {
                spending.Add(new BudgetSpending(
                    payment.Date, payment.Currency, payment.CategoryId!.Value, payment.Amount * share));
            }
        }

        if (plan is not null)
        {
            var jarId = await dbContext.Jars.AsNoTracking()
                .Where(jar => jar.UserId == userId && jar.IsTaxReserve)
                .Select(jar => jar.Id)
                .FirstOrDefaultAsync(cancellationToken);
            foreach (var quarter in quarters.Where(quarter =>
                         quarter.Closed is { } closed && closed.ClosedOn >= month && closed.ClosedOn <= last &&
                         quarter.Released > 0))
            {
                added.Add(new IncomeToBudget(
                    jarId,
                    userId,
                    quarter.Closed!.ClosedOn,
                    Domain.Accounts.Currencies.Hryvnia,
                    quarter.Released,
                    null,
                    null,
                    Jar: "Taxes",
                    FromJar: true));
            }

            if (tax is not null && categoryId is { } taxCategory)
            {
                // The worked-out taxes take the place of a budget the plan has for the tax category (a line planned by
                // hand before taxes were set up, copied by Start from), so they aren't counted twice: the monthly part
                // is its budget, the quarterly part is added on the page. Not saved: the plan was read without tracking.
                plan.SetCategory(
                    taxCategory, tax.ThisMonth > 0 ? tax.ThisMonth : null, Domain.Accounts.Currencies.Hryvnia);
            }
        }

        return tax is null ? null : MonthTaxLine.Of(tax, categoryId);
    }

    /// <summary>The person's incomes added to their own month's budget (I-049), with their accounts' currencies.</summary>
    private Task<List<IncomeToBudget>> AddedAsync(
        Guid userId, DateOnly month, DateOnly last, CancellationToken cancellationToken) =>
        (from transaction in dbContext.Transactions.AsNoTracking()
         where transaction.UserId == userId &&
               (transaction.AddedTo == AddedToBudget.Mine || transaction.AddedTo == AddedToBudget.Both) &&
               transaction.Date >= month && transaction.Date <= last
         join account in dbContext.Accounts on transaction.AccountId equals account.Id
         join category in dbContext.Categories on transaction.CategoryId equals category.Id
         orderby transaction.Date, transaction.CreatedAt
         select new IncomeToBudget(
             transaction.Id,
             transaction.UserId,
             transaction.Date,
             account.Currency,
             transaction.Amount,
             category.Name,
             transaction.Note,
             false))
        .ToListAsync(cancellationToken);

    /// <summary>
    /// The money the person took out of their jars (their own or the family's) in <paramref name="month"/> and added to
    /// its budget (I-053), in the jars' currencies, with their names.
    /// </summary>
    private Task<List<IncomeToBudget>> TakenOutAsync(Guid userId, DateOnly month, CancellationToken cancellationToken) =>
        (from move in dbContext.JarMoves.AsNoTracking()
         where move.Kind == JarMoveKind.TakeOut && move.Month == month && move.ForOwnMonth
         join account in dbContext.Accounts on move.AccountId equals account.Id
         where account.UserId == userId
         join jar in dbContext.Jars on move.JarId equals jar.Id
         orderby move.Date, move.CreatedAt
         select new IncomeToBudget(
             move.Id, account.UserId, move.Date, jar.Currency, -move.Amount, null, null, false, jar.Name, true))
        .ToListAsync(cancellationToken);

    /// <summary>The person's expenses of the month left out of the budget (I-053), with their accounts' currencies.</summary>
    private Task<List<ExpenseLeftOut>> NotCountedAsync(
        Guid userId, DateOnly month, DateOnly last, CancellationToken cancellationToken) =>
        (from transaction in dbContext.Transactions.AsNoTracking()
         where transaction.UserId == userId && transaction.Type == TransactionType.Expense && transaction.NotCounted &&
               transaction.Date >= month && transaction.Date <= last
         join account in dbContext.Accounts on transaction.AccountId equals account.Id
         join category in dbContext.Categories on transaction.CategoryId equals category.Id
         orderby transaction.Date, transaction.CreatedAt
         select new ExpenseLeftOut(
             transaction.Id,
             transaction.UserId,
             transaction.Date,
             account.Currency,
             transaction.Amount,
             category.Name,
             transaction.Note))
        .ToListAsync(cancellationToken);

    /// <summary>
    /// Today's NBU rates for the person's jars in other currencies than <paramref name="currency"/> (I-039). The family's
    /// jars too (F-037): the month's saved money goes into them as well.
    /// </summary>
    private async Task<JarRates> JarRatesAsync(Guid userId, string currency, CancellationToken cancellationToken)
    {
        var familyId = await FamilyJars.FamilyOfAsync(dbContext, userId, cancellationToken);
        var jars = await FamilyJars.SeenBy(dbContext.Jars.AsNoTracking(), userId, familyId)
            .Where(jar => jar.Currency != currency)
            .Select(jar => new { jar.Id, jar.Currency })
            .ToListAsync(cancellationToken);
        return await JarPlanLines.RatesAsync(
            rates, clock, jars.Select(jar => (jar.Id, jar.Currency)).ToList(), currency, cancellationToken);
    }

    /// <summary>The month's plan for jars, in the person's order (I-056), with what of it is set aside.</summary>
    private Task<IReadOnlyList<BudgetJarLine>> JarLinesAsync(
        Guid userId, BudgetMonth? plan, DateOnly month, DateOnly last, CancellationToken cancellationToken) =>
        JarPlanLines.LinesAsync(
            dbContext,
            userId,
            plan?.Jars.Select(line => new PlannedJar(line.JarId, line.Amount, line.Order)).ToList() ?? [],
            month,
            last,
            cancellationToken);

    public async Task<BudgetResult> StartAsync(
        Guid userId,
        DateOnly month,
        bool copyLast,
        decimal? total,
        string? currency,
        CancellationToken cancellationToken)
    {
        month = BudgetMonth.FirstDayOf(month);
        if (await PlanOfAsync(userId, month, tracked: false, cancellationToken) is not null)
        {
            return new BudgetResult(BudgetOutcome.AlreadyPlanned);
        }

        BudgetMonth? from = null;
        if (copyLast && await LastPlannedBeforeAsync(userId, month, cancellationToken) is { } last)
        {
            from = await PlanOfAsync(userId, last, tracked: false, cancellationToken);
        }

        // A copy keeps only the groups and categories that are still the person's expense ones
        var shapes = BudgetBuilder.ShapesOf(await ExpenseGroupsAsync(userId, cancellationToken));
        var started = BudgetMonth.Start(userId, month, clock.GetUtcNow(), from);
        var groupIds = shapes.Select(shape => shape.Id).ToHashSet();
        var categoryIds = shapes.SelectMany(shape => shape.CategoryIds).ToHashSet();
        foreach (var gone in started.Groups.Where(group => !groupIds.Contains(group.GroupId)).ToList())
        {
            started.Groups.Remove(gone);
        }

        foreach (var gone in started.Categories.Where(category => !categoryIds.Contains(category.CategoryId)).ToList())
        {
            started.Categories.Remove(gone);
        }

        // And only the jars still open (F-034)
        var openJars = (await OpenJarsAsync(userId, null, cancellationToken)).Select(jar => jar.Id).ToHashSet();
        foreach (var gone in started.Jars.Where(jar => !openJars.Contains(jar.JarId)).ToList())
        {
            started.Jars.Remove(gone);
        }

        // Every planned month has its budget (I-044): an empty one starts with it, a copy brings last month's
        if (!copyLast && total is not null)
        {
            var report = await ReportCurrencyOfAsync(userId, cancellationToken);
            var kept = currency ?? report;
            if (kept != report &&
                !(await LineRates.TodayAsync(rates, clock, [kept], report, cancellationToken)).ContainsKey(kept))
            {
                return new BudgetResult(BudgetOutcome.NoRate);
            }

            started.SetTotal(total, kept);
        }

        if (started.Total is null)
        {
            return new BudgetResult(BudgetOutcome.BudgetRequired);
        }

        dbContext.BudgetMonths.Add(started);
        await dbContext.SaveChangesAsync(cancellationToken);
        return BudgetResult.Done;
    }

    public async Task<BudgetResult> SetTotalAsync(
        Guid userId, DateOnly month, decimal? amount, string? currency, CancellationToken cancellationToken)
    {
        // Every planned month has its budget: it is changed, never removed (I-044)
        if (amount is null)
        {
            return new BudgetResult(BudgetOutcome.BudgetRequired);
        }

        // Kept with its currency, the report currency by default (I-042)
        var kept = currency ?? await ReportCurrencyOfAsync(userId, cancellationToken);
        return await ChangeAsync(
            userId,
            month,
            _ => true,
            plan => plan.SetTotal(amount, kept),
            cancellationToken,
            lineCurrency: kept,
            startsMonth: true);
    }

    public async Task<BudgetResult> SetGroupAsync(
        Guid userId,
        DateOnly month,
        Guid groupId,
        decimal? amount,
        string? currency,
        CancellationToken cancellationToken)
    {
        var kept = currency ?? await ReportCurrencyOfAsync(userId, cancellationToken);
        return await ChangeAsync(
            userId,
            month,
            shapes => shapes.Any(shape => shape.Id == groupId),
            plan => plan.SetGroup(groupId, amount, kept),
            cancellationToken,
            lineCurrency: amount is null ? null : kept);
    }

    public async Task<BudgetResult> SetCategoryAsync(
        Guid userId,
        DateOnly month,
        Guid categoryId,
        decimal? amount,
        string? currency,
        CancellationToken cancellationToken)
    {
        var kept = currency ?? await ReportCurrencyOfAsync(userId, cancellationToken);
        return await ChangeAsync(
            userId,
            month,
            shapes => shapes.Any(shape => shape.CategoryIds.Contains(categoryId)),
            plan => plan.SetCategory(categoryId, amount, kept),
            cancellationToken,
            lineCurrency: amount is null ? null : kept);
    }

    public async Task<BudgetResult> SetJarAsync(
        Guid userId, DateOnly month, Guid jarId, decimal? amount, CancellationToken cancellationToken)
    {
        // An open jar in any currency can be planned, in its own (I-039); one already planned can be taken out
        // whatever it is now
        var plannable = (await OpenJarsAsync(userId, null, cancellationToken)).Any(jar => jar.Id == jarId);
        var planned = await dbContext.BudgetMonths.AsNoTracking()
            .AnyAsync(
                plan => plan.UserId == userId && plan.Month == BudgetMonth.FirstDayOf(month) &&
                        plan.Jars.Any(line => line.JarId == jarId),
                cancellationToken);
        return await ChangeAsync(
            userId,
            month,
            _ => plannable || (amount is null && planned),
            plan => plan.SetJar(jarId, amount),
            cancellationToken,
            jarId);
    }

    private async Task<string> ReportCurrencyOfAsync(Guid userId, CancellationToken cancellationToken) =>
        await dbContext.Users.AsNoTracking()
            .Where(user => user.Id == userId)
            .Select(user => user.ReportCurrency)
            .SingleOrDefaultAsync(cancellationToken) ?? ReportCurrency.Default;

    private Task<List<Jar>> OpenJarsAsync(Guid userId, string? currency, CancellationToken cancellationToken) =>
        dbContext.Jars.AsNoTracking()
            .Where(jar => jar.UserId == userId && jar.FamilyId == null && jar.ClosedAt == null && !jar.IsTaxReserve &&
                          (currency == null || jar.Currency == currency))
            .ToListAsync(cancellationToken);

    public async Task<BudgetResult> DeleteAsync(Guid userId, DateOnly month, CancellationToken cancellationToken)
    {
        month = BudgetMonth.FirstDayOf(month);
        // The incomes added to it are taken off (I-049): planned again, the month starts without them. One added to the
        // family's month too stays there (I-053)
        var last = month.AddMonths(1).AddDays(-1);
        var incomes = dbContext.Transactions.Where(transaction =>
            transaction.UserId == userId && transaction.Date >= month && transaction.Date <= last);
        await incomes.Where(transaction => transaction.AddedTo == AddedToBudget.Mine)
            .ExecuteUpdateAsync(
                set => set.SetProperty(transaction => transaction.AddedTo, (AddedToBudget?)null), cancellationToken);
        await incomes.Where(transaction => transaction.AddedTo == AddedToBudget.Both)
            .ExecuteUpdateAsync(
                set => set.SetProperty(transaction => transaction.AddedTo, AddedToBudget.Family), cancellationToken);
        // And so is the money taken out of the person's jars to spend (I-053): it no longer raises this month, and is plain
        // money taken out again unless it still raises the family's
        var takenOut = dbContext.JarMoves.Where(move =>
            move.Kind == JarMoveKind.TakeOut && move.Month == month && move.ForOwnMonth &&
            dbContext.Accounts.Any(account => account.Id == move.AccountId && account.UserId == userId));
        await takenOut.Where(move => !move.ForFamily)
            .ExecuteUpdateAsync(set => set.SetProperty(move => move.Month, (DateOnly?)null), cancellationToken);
        await takenOut.ExecuteUpdateAsync(set => set.SetProperty(move => move.ForOwnMonth, false), cancellationToken);

        // Its group, category and jar budgets go with it (cascade)
        var deleted = await dbContext.BudgetMonths
            .Where(plan => plan.UserId == userId && plan.Month == month)
            .ExecuteDeleteAsync(cancellationToken);
        return new BudgetResult(deleted == 0 ? BudgetOutcome.NotPlanned : BudgetOutcome.Done);
    }

    /// <summary>
    /// Changes one line of the month's plan; only the month's budget (<paramref name="startsMonth"/>) plans a month not
    /// planned yet, any other line is refused there (I-044). A line
    /// may make a level hold more than it does (I-050): the page warns. Jars (I-039) and the total's, groups' and categories' budgets (I-041, I-042)
    /// in other currencies count at today's NBU rate, in the report currency; planning one without a rate today is
    /// refused (<paramref name="lineCurrency"/>: the currency the budget is set in).
    /// </summary>
    private async Task<BudgetResult> ChangeAsync(
        Guid userId,
        DateOnly month,
        Func<IReadOnlyList<BudgetGroupShape>, bool> exists,
        Action<BudgetMonth> change,
        CancellationToken cancellationToken,
        Guid? jarId = null,
        string? lineCurrency = null,
        bool startsMonth = false)
    {
        month = BudgetMonth.FirstDayOf(month);
        var shapes = BudgetBuilder.ShapesOf(await ExpenseGroupsAsync(userId, cancellationToken));
        if (!exists(shapes))
        {
            return new BudgetResult(BudgetOutcome.NotFound);
        }

        var plan = await PlanOfAsync(userId, month, tracked: true, cancellationToken);
        if (plan is null)
        {
            // Only the month's budget plans a month (I-044): a line alone would leave it without one
            if (!startsMonth)
            {
                return new BudgetResult(BudgetOutcome.BudgetRequired);
            }

            plan = BudgetMonth.Start(userId, month, clock.GetUtcNow());
            dbContext.BudgetMonths.Add(plan);
        }

        var currency = await ReportCurrencyOfAsync(userId, cancellationToken);
        var jarRates = await JarRatesAsync(userId, currency, cancellationToken);
        var lineRates = await LineRates.TodayAsync(
            rates,
            clock,
            plan.LineCurrencies.Append(lineCurrency).OfType<string>(),
            currency,
            cancellationToken);
        change(plan);
        if (jarId is { } changed && jarRates.Missing.Contains(changed) && plan.Jars.Any(line => line.JarId == changed))
        {
            return new BudgetResult(BudgetOutcome.NoRate);
        }

        if (lineCurrency is not null && !lineRates.ContainsKey(lineCurrency))
        {
            return new BudgetResult(BudgetOutcome.NoRate);
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        return BudgetResult.Done;
    }

    private Task<List<CategoryGroup>> ExpenseGroupsAsync(Guid userId, CancellationToken cancellationToken) =>
        dbContext.CategoryGroups.AsNoTracking()
            .Where(group => group.UserId == userId && group.Kind == CategoryKind.Expense)
            .Include(group => group.Categories)
            .ToListAsync(cancellationToken);

    private async Task<BudgetMonth?> PlanOfAsync(
        Guid userId, DateOnly month, bool tracked, CancellationToken cancellationToken)
    {
        var query = dbContext.BudgetMonths
            .Where(plan => plan.UserId == userId && plan.Month == month)
            .Include(plan => plan.Groups)
            .Include(plan => plan.Categories)
            .Include(plan => plan.Jars)
            .AsSplitQuery();
        return await (tracked ? query : query.AsNoTracking()).SingleOrDefaultAsync(cancellationToken);
    }

    private async Task<DateOnly?> LastPlannedBeforeAsync(Guid userId, DateOnly month, CancellationToken cancellationToken) =>
        await dbContext.BudgetMonths.AsNoTracking()
            .Where(plan => plan.UserId == userId && plan.Month < month)
            .OrderByDescending(plan => plan.Month)
            .Select(plan => (DateOnly?)plan.Month)
            .FirstOrDefaultAsync(cancellationToken);
}
