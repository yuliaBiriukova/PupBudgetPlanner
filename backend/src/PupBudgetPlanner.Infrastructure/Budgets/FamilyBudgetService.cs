using Microsoft.EntityFrameworkCore;
using PupBudgetPlanner.Application.Budgets;
using PupBudgetPlanner.Application.ExchangeRates;
using PupBudgetPlanner.Domain.Budgets;
using PupBudgetPlanner.Domain.Categories;
using PupBudgetPlanner.Domain.Families;
using PupBudgetPlanner.Domain.Jars;
using PupBudgetPlanner.Domain.Taxes;
using PupBudgetPlanner.Domain.Transactions;
using PupBudgetPlanner.Infrastructure.Jars;
using PupBudgetPlanner.Infrastructure.Persistence;
using PupBudgetPlanner.Infrastructure.Taxes;

namespace PupBudgetPlanner.Infrastructure.Budgets;

/// <summary>
/// The family's monthly budget (F-036, ADR 0040): kept by the Family groups' and categories' links, so every member
/// plans the same one through their own copies; its spending is every member's expenses in the Family categories while
/// they are in the family, less what is on a Hidden account or in a private category (Q-017).
/// </summary>
internal sealed class FamilyBudgetService(
    AppDbContext dbContext, IExchangeRateService rates, TimeProvider clock, TaxBook taxBook)
    : IFamilyBudgetService
{
    /// <summary>
    /// The member's family as the plan needs it: its id and members, its currency (the owner's report currency), the
    /// member's copies of the Family groups with their Family categories, and the shapes the rules check, by links.
    /// </summary>
    private sealed record FamilyContext(
        Family Family,
        string Currency,
        IReadOnlyList<CategoryGroup> Groups,
        IReadOnlyList<BudgetGroupShape> Shapes);

    public async Task<FamilyMonthBudget> MonthAsync(Guid userId, DateOnly month, CancellationToken cancellationToken)
    {
        month = BudgetMonth.FirstDayOf(month);
        var context = await ContextAsync(userId, cancellationToken);
        if (context is null)
        {
            var own = await dbContext.Users.AsNoTracking().Where(user => user.Id == userId)
                .Select(user => user.ReportCurrency).SingleOrDefaultAsync(cancellationToken) ?? ReportCurrency.Default;
            return FamilyBudgetBuilder.NoFamily(month, own);
        }

        var family = context.Family;
        var plan = await PlanOfAsync(family.Id, month, tracked: false, cancellationToken);
        var startFrom = plan is null ? await LastPlannedBeforeAsync(family.Id, month, cancellationToken) : null;
        var last = month.AddMonths(1).AddDays(-1);
        var links = context.Groups.SelectMany(group => group.Categories).Select(category => category.FamilyLink!.Value)
            .ToList();

        // Everyone in the family, from the day they joined; their income too, by the same rules (B-033)
        var spending = new List<FamilySpending>();
        var income = new List<FamilyIncome>();
        // I-049: the incomes added to the family's month's budget, while their owners were in the family
        var added = new List<IncomeToBudget>();
        // I-053: the expenses in the Family categories left out of the budget, as their spending would count
        var notCounted = new List<ExpenseLeftOut>();
        foreach (var member in family.Members)
        {
            var stay = new FamilyStay(Kyiv.DateOf(member.JoinedAt), null);
            spending.AddRange(FamilyBudgetBuilder.WhileIn(
                stay, await MemberSpendingAsync(member.UserId, month, last, links, cancellationToken)));
            notCounted.AddRange((await NotCountedAsync(member.UserId, month, last, links, null, cancellationToken))
                .Where(row => stay.Covers(row.Date)));
            income.AddRange(FamilyBudgetBuilder.WhileIn(
                stay, await IncomeAsync(member.UserId, month, last, cancellationToken)));
            if (plan is not null)
            {
                added.AddRange((await AddedAsync(member.UserId, month, last, cancellationToken))
                    .Concat(await TakenOutAsync(userId, member.UserId, family.Id, month, cancellationToken))
                    .Where(row => stay.Covers(row.Date)));
            }
        }

        // And those who left, until the day they left (Q-017 point 6)
        var monthStart = new DateTimeOffset(month.ToDateTime(TimeOnly.MinValue), TimeSpan.Zero).AddDays(-1);
        var departures = await dbContext.FamilyDepartures.AsNoTracking()
            .Where(departure => departure.FamilyId == family.Id && departure.LeftAt >= monthStart)
            .ToListAsync(cancellationToken);
        foreach (var departure in departures)
        {
            var stay = new FamilyStay(Kyiv.DateOf(departure.JoinedAt), Kyiv.DateOf(departure.LeftAt));
            if (stay.Until < month || stay.From > last)
            {
                continue;
            }

            spending.AddRange(FamilyBudgetBuilder.WhileIn(
                stay, await DepartedSpendingAsync(departure, month, last, links, cancellationToken)));
            notCounted.AddRange((await NotCountedAsync(departure.UserId, month, last, links, departure.Id, cancellationToken))
                .Where(row => stay.Covers(row.Date)));
            income.AddRange(FamilyBudgetBuilder.WhileIn(
                stay, await IncomeAsync(departure.UserId, month, last, cancellationToken)));
            if (plan is not null)
            {
                added.AddRange((await AddedAsync(departure.UserId, month, last, cancellationToken))
                    .Concat(await TakenOutAsync(userId, departure.UserId, family.Id, month, cancellationToken))
                    .Where(row => stay.Covers(row.Date)));
            }
        }

        // The days with money in another currency, or, when a budget is kept in another one (I-041, I-042), spent in a
        // third
        var foreign = plan?.LineCurrencies.Where(code => code != context.Currency).ToList() ?? [];
        var ratesOf = new Dictionary<DateOnly, IReadOnlyDictionary<string, decimal>>();
        foreach (var day in spending
                     .Where(row => !row.Kept && (row.Currency != context.Currency ||
                                                 foreign.Any(code => code != row.Currency)))
                     .Select(row => row.Date)
                     .Concat(income.Where(row => !row.Kept && row.Currency != context.Currency).Select(row => row.Date))
                     .Concat(added.Where(row => row.Currency != context.Currency || foreign.Count > 0)
                         .Select(row => row.Date))
                     .Concat(notCounted.Where(row => row.Currency != context.Currency).Select(row => row.Date))
                     .Distinct())
        {
            ratesOf[day] = (await rates.RatesOnAsync(day, cancellationToken)).ToUah;
        }

        var people = await PeopleAsync(userId, family, spending.Select(row => row.PersonId), cancellationToken);
        var lineRates = await LineRates.TodayAsync(rates, clock, foreign, context.Currency, cancellationToken);
        // The family's jars (F-037): what the month plans for them and what everyone set aside in them
        var jars = await JarPlanLines.LinesAsync(
            dbContext,
            userId,
            plan?.Jars.Select(line => new PlannedJar(line.JarId, line.Amount, line.Order)).ToList() ?? [],
            month,
            last,
            cancellationToken);
        var jarRates = await JarRatesAsync(family.Id, context.Currency, cancellationToken);
        // The family's month's jar money (I-043): it comes out of what's left of the month
        var intoJars = await MonthJarMoney.OfFamilyAsync(
            dbContext, rates, family.Id, month, context.Currency, cancellationToken);
        // F-039: the members' taxes (Agreed 9), their quarterly part set aside like jar money, but no saved money (B-054)
        var tax = await TaxOfAsync(userId, family.Members.Select(member => member.UserId).ToList(), month, context.Groups,
            cancellationToken);
        var toTaxes = tax is { IntoReserve: > 0 } reserved
            ? await InCurrencyAsync(reserved.IntoReserve, context.Currency, cancellationToken)
            : 0;

        var built = FamilyBudgetBuilder.Build(
            month,
            context.Currency,
            context.Groups,
            plan,
            startFrom,
            people,
            spending,
            ratesOf,
            lineRates,
            jars,
            jarRates.ByCurrency,
            intoJars,
            income,
            added,
            notCounted,
            toTaxes);

        built = built with { Month = built.Month with { Tax = tax } };

        // The budget Start from … copies (I-044), as the page says it
        if (startFrom is not { } from)
        {
            return built;
        }

        var copied = await dbContext.FamilyBudgetMonths.AsNoTracking()
            .Where(other => other.FamilyId == family.Id && other.Month == from)
            .Select(other => new { other.Total, other.TotalCurrency })
            .SingleAsync(cancellationToken);
        return built with
        {
            Month = built.Month with
            {
                StartFromTotal = copied.Total,
                StartFromCurrency = copied.TotalCurrency is { } kept && kept != context.Currency ? kept : null,
            },
        };
    }

    /// <summary>Today's NBU rates for the family's jars in other currencies than its own (as I-039 for a person's).</summary>
    private async Task<JarRates> JarRatesAsync(Guid familyId, string currency, CancellationToken cancellationToken)
    {
        var jars = await dbContext.Jars.AsNoTracking()
            .Where(jar => jar.FamilyId == familyId && jar.Currency != currency)
            .Select(jar => new { jar.Id, jar.Currency })
            .ToListAsync(cancellationToken);
        return await JarPlanLines.RatesAsync(
            rates, clock, jars.Select(jar => (jar.Id, jar.Currency)).ToList(), currency, cancellationToken);
    }

    /// <summary>
    /// One of the family's open jars, in its own currency (F-037); one already planned can be taken out whatever it is
    /// now. Within the total at today's rate; one without a rate today can't be planned.
    /// </summary>
    public async Task<BudgetResult> SetJarAsync(
        Guid userId, DateOnly month, Guid jarId, decimal? amount, CancellationToken cancellationToken)
    {
        var familyId = await dbContext.FamilyMembers.AsNoTracking()
            .Where(member => member.UserId == userId)
            .Select(member => (Guid?)member.FamilyId)
            .SingleOrDefaultAsync(cancellationToken);
        var plannable = familyId is not null && await dbContext.Jars.AsNoTracking()
            .AnyAsync(jar => jar.Id == jarId && jar.FamilyId == familyId && jar.ClosedAt == null, cancellationToken);
        var first = BudgetMonth.FirstDayOf(month);
        var planned = familyId is not null && await dbContext.FamilyBudgetMonths.AsNoTracking()
            .AnyAsync(
                plan => plan.FamilyId == familyId && plan.Month == first && plan.Jars.Any(line => line.JarId == jarId),
                cancellationToken);
        return await ChangeAsync(
            userId,
            month,
            _ => plannable || (amount is null && planned)
                ? (Action<FamilyBudgetMonth>)(plan => plan.SetJar(jarId, amount))
                : null,
            cancellationToken,
            jarId: jarId);
    }

    public async Task<BudgetResult> DeleteAsync(Guid userId, DateOnly month, CancellationToken cancellationToken)
    {
        var familyId = await dbContext.FamilyMembers.AsNoTracking()
            .Where(member => member.UserId == userId)
            .Select(member => (Guid?)member.FamilyId)
            .SingleOrDefaultAsync(cancellationToken);
        if (familyId is null)
        {
            return new BudgetResult(BudgetOutcome.NoFamily);
        }

        month = BudgetMonth.FirstDayOf(month);
        // The incomes anyone in the family added to it are taken off (I-049), those who left too
        var last = month.AddMonths(1).AddDays(-1);
        var people = await dbContext.FamilyMembers.AsNoTracking()
            .Where(member => member.FamilyId == familyId)
            .Select(member => member.UserId)
            .Concat(dbContext.FamilyDepartures.AsNoTracking()
                .Where(departure => departure.FamilyId == familyId)
                .Select(departure => departure.UserId))
            .ToListAsync(cancellationToken);
        // One added to its owner's own month too stays there (I-053)
        var incomes = dbContext.Transactions.Where(transaction =>
            people.Contains(transaction.UserId) && transaction.Date >= month && transaction.Date <= last);
        await incomes.Where(transaction => transaction.AddedTo == AddedToBudget.Family)
            .ExecuteUpdateAsync(
                set => set.SetProperty(transaction => transaction.AddedTo, (AddedToBudget?)null), cancellationToken);
        await incomes.Where(transaction => transaction.AddedTo == AddedToBudget.Both)
            .ExecuteUpdateAsync(
                set => set.SetProperty(transaction => transaction.AddedTo, AddedToBudget.Mine), cancellationToken);
        // And so is the money its people took out of jars to spend (I-053): it no longer raises the family's month, and is
        // plain money taken out again unless it still raises its owner's own
        var takenOut = dbContext.JarMoves.Where(move =>
            move.Kind == JarMoveKind.TakeOut && move.Month == month && move.ForFamily &&
            dbContext.Accounts.Any(account => account.Id == move.AccountId && people.Contains(account.UserId)));
        await takenOut.Where(move => !move.ForOwnMonth)
            .ExecuteUpdateAsync(set => set.SetProperty(move => move.Month, (DateOnly?)null), cancellationToken);
        await takenOut.ExecuteUpdateAsync(set => set.SetProperty(move => move.ForFamily, false), cancellationToken);

        // Its group, category and jar lines go with it (cascade)
        var deleted = await dbContext.FamilyBudgetMonths
            .Where(plan => plan.FamilyId == familyId && plan.Month == month)
            .ExecuteDeleteAsync(cancellationToken);
        return new BudgetResult(deleted == 0 ? BudgetOutcome.NotPlanned : BudgetOutcome.Done);
    }

    /// <summary>
    /// The family's members in the lens's order (the viewer, then by when they joined), then those who left and spent in
    /// the month.
    /// </summary>
    private async Task<List<FamilyBudgetPerson>> PeopleAsync(
        Guid userId, Family family, IEnumerable<Guid> spenders, CancellationToken cancellationToken)
    {
        var members = family.SeenBy(userId, null) ?? [userId];
        var departed = spenders.Distinct().Where(id => !members.Contains(id)).ToList();
        var ids = members.Concat(departed).ToList();
        var names = await dbContext.Users.AsNoTracking()
            .Where(user => ids.Contains(user.Id))
            .ToDictionaryAsync(user => user.Id, user => user.DisplayName, cancellationToken);
        return ids.Where(names.ContainsKey)
            .Select(id => new FamilyBudgetPerson(id, names[id], id == userId, departed.Contains(id)))
            .ToList();
    }

    /// <summary>
    /// A member's expenses from <paramref name="first"/> to <paramref name="until"/> in the Family categories, by link;
    /// kept when on a Hidden account or in a private category or group (they never reach the others).
    /// </summary>
    private async Task<List<FamilySpending>> MemberSpendingAsync(
        Guid userId, DateOnly first, DateOnly until, IReadOnlyCollection<Guid> links, CancellationToken cancellationToken)
    {
        var rows = await (
                from transaction in dbContext.Transactions.AsNoTracking()
                where transaction.UserId == userId && transaction.Type == TransactionType.Expense &&
                      !transaction.NotCounted && transaction.TaxQuarter == null && transaction.Date >= first &&
                      transaction.Date <= until
                join category in dbContext.Categories on transaction.CategoryId equals category.Id
                where category.FamilyLink != null && links.Contains(category.FamilyLink.Value)
                join categoryGroup in dbContext.CategoryGroups on category.GroupId equals categoryGroup.Id
                join account in dbContext.Accounts on transaction.AccountId equals account.Id
                group transaction by new
                {
                    transaction.Date,
                    account.Currency,
                    Link = category.FamilyLink!.Value,
                    Kept = account.FamilySees == AccountShare.Hidden || category.IsPrivate || categoryGroup.IsPrivate,
                }
                into same
                select new { same.Key, Amount = same.Sum(t => t.Amount) })
            .ToListAsync(cancellationToken);
        var spending = rows
            .Select(row => new FamilySpending(
                userId, row.Key.Date, row.Key.Currency, row.Key.Link, row.Amount, row.Key.Kept))
            .ToList();
        spending.AddRange(await TaxPaymentsBeyondAsync(userId, first, until, links, cancellationToken));
        return spending;
    }

    /// <summary>
    /// F-039: a member's tax payments from the Taxes jar in the Family categories count in the family's month only past
    /// what their quarter had left, as in the member's own month (ADR 0046).
    /// </summary>
    private async Task<List<FamilySpending>> TaxPaymentsBeyondAsync(
        Guid userId, DateOnly first, DateOnly until, IReadOnlyCollection<Guid> links, CancellationToken cancellationToken)
    {
        var payments = await (
                from transaction in dbContext.Transactions.AsNoTracking()
                where transaction.UserId == userId && transaction.Type == TransactionType.Expense &&
                      !transaction.NotCounted && transaction.TaxQuarter != null && transaction.Date >= first &&
                      transaction.Date <= until
                join category in dbContext.Categories on transaction.CategoryId equals category.Id
                where category.FamilyLink != null && links.Contains(category.FamilyLink.Value)
                join categoryGroup in dbContext.CategoryGroups on category.GroupId equals categoryGroup.Id
                join account in dbContext.Accounts on transaction.AccountId equals account.Id
                select new
                {
                    transaction.Id,
                    transaction.Date,
                    account.Currency,
                    transaction.Amount,
                    Link = category.FamilyLink!.Value,
                    Kept = account.FamilySees == AccountShare.Hidden || category.IsPrivate || categoryGroup.IsPrivate,
                })
            .ToListAsync(cancellationToken);
        if (payments.Count == 0)
        {
            return [];
        }

        var drawn = (await taxBook.ReserveAsync(userId, cancellationToken))
            .SelectMany(quarter => quarter.Payments)
            .ToDictionary(payment => payment.TransactionId);
        return payments
            .Select(payment => (payment, share: drawn.TryGetValue(payment.Id, out var counted) && counted.Amount != 0
                ? counted.InMonth / counted.Amount
                : 1))
            .Where(row => row.share > 0)
            .Select(row => new FamilySpending(
                userId, row.payment.Date, row.payment.Currency, row.payment.Link, row.payment.Amount * row.share,
                row.payment.Kept))
            .ToList();
    }

    /// <summary>
    /// A member's (or someone who left) income from <paramref name="first"/> to <paramref name="until"/> in any category
    /// (B-033); kept when on a Hidden account or in a private category or group, as their spending is.
    /// </summary>
    private async Task<List<FamilyIncome>> IncomeAsync(
        Guid userId, DateOnly first, DateOnly until, CancellationToken cancellationToken)
    {
        var rows = await (
                from transaction in dbContext.Transactions.AsNoTracking()
                where transaction.UserId == userId && transaction.Type == TransactionType.Income &&
                      transaction.Date >= first && transaction.Date <= until
                join category in dbContext.Categories on transaction.CategoryId equals category.Id
                join categoryGroup in dbContext.CategoryGroups on category.GroupId equals categoryGroup.Id
                join account in dbContext.Accounts on transaction.AccountId equals account.Id
                group transaction by new
                {
                    transaction.Date,
                    account.Currency,
                    Kept = account.FamilySees == AccountShare.Hidden || category.IsPrivate || categoryGroup.IsPrivate,
                }
                into same
                select new { same.Key, Amount = same.Sum(t => t.Amount) })
            .ToListAsync(cancellationToken);
        return rows
            .Select(row => new FamilyIncome(userId, row.Key.Date, row.Key.Currency, row.Amount, row.Key.Kept))
            .ToList();
    }

    /// <summary>
    /// A member's (or someone who left) incomes added to the family's month's budget (I-049), one by one; kept when on a
    /// Hidden account or in a private category or group, so only their owner sees what they are.
    /// </summary>
    private Task<List<IncomeToBudget>> AddedAsync(
        Guid userId, DateOnly first, DateOnly until, CancellationToken cancellationToken) =>
        (from transaction in dbContext.Transactions.AsNoTracking()
         where transaction.UserId == userId &&
               (transaction.AddedTo == AddedToBudget.Family || transaction.AddedTo == AddedToBudget.Both) &&
               transaction.Date >= first && transaction.Date <= until
         join category in dbContext.Categories on transaction.CategoryId equals category.Id
         join categoryGroup in dbContext.CategoryGroups on category.GroupId equals categoryGroup.Id
         join account in dbContext.Accounts on transaction.AccountId equals account.Id
         orderby transaction.Date, transaction.CreatedAt
         select new IncomeToBudget(
             transaction.Id,
             transaction.UserId,
             transaction.Date,
             account.Currency,
             transaction.Amount,
             category.Name,
             transaction.Note,
             account.FamilySees == AccountShare.Hidden || category.IsPrivate || categoryGroup.IsPrivate))
        .ToListAsync(cancellationToken);

    /// <summary>
    /// The money <paramref name="personId"/> took out of jars in <paramref name="month"/> and added to the family's budget
    /// (I-053), in the jars' currencies. A family jar is everyone's and the reader's own jar theirs, so those are named;
    /// another member's own jar isn't seen by the family (F-037), so it comes without its name, kept.
    /// </summary>
    private Task<List<IncomeToBudget>> TakenOutAsync(
        Guid readerId, Guid personId, Guid familyId, DateOnly month, CancellationToken cancellationToken) =>
        (from move in dbContext.JarMoves.AsNoTracking()
         where move.Kind == JarMoveKind.TakeOut && move.Month == month && move.ForFamily
         join account in dbContext.Accounts on move.AccountId equals account.Id
         where account.UserId == personId
         join jar in dbContext.Jars on move.JarId equals jar.Id
         orderby move.Date, move.CreatedAt
         let named = jar.FamilyId == familyId || personId == readerId
         select new IncomeToBudget(
             move.Id, personId, move.Date, jar.Currency, -move.Amount, null, null, !named, named ? jar.Name : null, true))
        .ToListAsync(cancellationToken);

    /// <summary>
    /// A member's (or, with <paramref name="departureId"/>, someone who left, by the links their categories had then)
    /// expenses in the Family categories left out of the budget (I-053). Those kept from the family (F-030) aren't
    /// counted in it anyway, so they aren't here.
    /// </summary>
    private Task<List<ExpenseLeftOut>> NotCountedAsync(
        Guid userId,
        DateOnly first,
        DateOnly until,
        IReadOnlyCollection<Guid> links,
        Guid? departureId,
        CancellationToken cancellationToken)
    {
        var left =
            from transaction in dbContext.Transactions.AsNoTracking()
            where transaction.UserId == userId && transaction.Type == TransactionType.Expense &&
                  transaction.NotCounted && transaction.Date >= first && transaction.Date <= until
            join category in dbContext.Categories on transaction.CategoryId equals category.Id
            join categoryGroup in dbContext.CategoryGroups on category.GroupId equals categoryGroup.Id
            join account in dbContext.Accounts on transaction.AccountId equals account.Id
            where account.FamilySees != AccountShare.Hidden && !category.IsPrivate && !categoryGroup.IsPrivate
            select new { transaction, category, account };
        left = departureId is { } departure
            ? left.Where(row => dbContext.FamilyDepartureCategories.Any(had =>
                had.FamilyDepartureId == departure && had.CategoryId == row.category.Id &&
                links.Contains(had.FamilyLink)))
            : left.Where(row => row.category.FamilyLink != null && links.Contains(row.category.FamilyLink.Value));
        return left
            .OrderBy(row => row.transaction.Date).ThenBy(row => row.transaction.CreatedAt)
            .Select(row => new ExpenseLeftOut(
                row.transaction.Id,
                row.transaction.UserId,
                row.transaction.Date,
                row.account.Currency,
                row.transaction.Amount,
                row.category.Name,
                row.transaction.Note))
            .ToListAsync(cancellationToken);
    }

    /// <summary>The same for someone who left, by the links their categories had then.</summary>
    private async Task<List<FamilySpending>> DepartedSpendingAsync(
        FamilyDeparture departure,
        DateOnly first,
        DateOnly until,
        IReadOnlyCollection<Guid> links,
        CancellationToken cancellationToken)
    {
        var rows = await (
                from transaction in dbContext.Transactions.AsNoTracking()
                where transaction.UserId == departure.UserId && transaction.Type == TransactionType.Expense &&
                      !transaction.NotCounted && transaction.TaxQuarter == null && transaction.Date >= first &&
                      transaction.Date <= until
                join had in dbContext.FamilyDepartureCategories on transaction.CategoryId equals had.CategoryId
                where had.FamilyDepartureId == departure.Id && links.Contains(had.FamilyLink)
                join category in dbContext.Categories on had.CategoryId equals category.Id
                join categoryGroup in dbContext.CategoryGroups on category.GroupId equals categoryGroup.Id
                join account in dbContext.Accounts on transaction.AccountId equals account.Id
                group transaction by new
                {
                    transaction.Date,
                    account.Currency,
                    Link = had.FamilyLink,
                    Kept = account.FamilySees == AccountShare.Hidden || category.IsPrivate || categoryGroup.IsPrivate,
                }
                into same
                select new { same.Key, Amount = same.Sum(t => t.Amount) })
            .ToListAsync(cancellationToken);
        return rows
            .Select(row => new FamilySpending(
                departure.UserId, row.Key.Date, row.Key.Currency, row.Key.Link, row.Amount, row.Key.Kept))
            .ToList();
    }

    public async Task<BudgetResult> StartAsync(
        Guid userId,
        DateOnly month,
        bool copyLast,
        decimal? total,
        string? currency,
        CancellationToken cancellationToken)
    {
        month = BudgetMonth.FirstDayOf(month);
        var context = await ContextAsync(userId, cancellationToken);
        if (context is null)
        {
            return new BudgetResult(BudgetOutcome.NoFamily);
        }

        var familyId = context.Family.Id;
        if (await PlanOfAsync(familyId, month, tracked: false, cancellationToken) is not null)
        {
            return new BudgetResult(BudgetOutcome.AlreadyPlanned);
        }

        FamilyBudgetMonth? from = null;
        if (copyLast && await LastPlannedBeforeAsync(familyId, month, cancellationToken) is { } last)
        {
            from = await PlanOfAsync(familyId, last, tracked: false, cancellationToken);
        }

        // A copy keeps only the groups and categories that are still the family's
        var started = FamilyBudgetMonth.Start(familyId, month, clock.GetUtcNow(), from);
        var groupLinks = context.Shapes.Select(shape => shape.Id).ToHashSet();
        var categoryLinks = context.Shapes.SelectMany(shape => shape.CategoryIds).ToHashSet();
        foreach (var gone in started.Groups.Where(group => !groupLinks.Contains(group.GroupLink)).ToList())
        {
            started.Groups.Remove(gone);
        }

        foreach (var gone in started.Categories.Where(category => !categoryLinks.Contains(category.CategoryLink)).ToList())
        {
            started.Categories.Remove(gone);
        }

        // And only the family's jars still open (F-037)
        var openJars = await dbContext.Jars.AsNoTracking()
            .Where(jar => jar.FamilyId == familyId && jar.ClosedAt == null)
            .Select(jar => jar.Id)
            .ToListAsync(cancellationToken);
        foreach (var gone in started.Jars.Where(jar => !openJars.Contains(jar.JarId)).ToList())
        {
            started.Jars.Remove(gone);
        }

        // Every planned month has its budget, what the family expects to earn together (I-044): an empty one starts
        // with it, a copy brings last month's
        if (!copyLast && total is not null)
        {
            var kept = currency ?? context.Currency;
            if (kept != context.Currency &&
                !(await LineRates.TodayAsync(rates, clock, [kept], context.Currency, cancellationToken))
                    .ContainsKey(kept))
            {
                return new BudgetResult(BudgetOutcome.NoRate);
            }

            started.SetTotal(total, kept);
        }

        if (started.Total is null)
        {
            return new BudgetResult(BudgetOutcome.BudgetRequired);
        }

        dbContext.FamilyBudgetMonths.Add(started);
        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException)
        {
            // Someone else in the family planned it at the same moment: whoever plans first plans it for all (Q-017)
            return new BudgetResult(BudgetOutcome.AlreadyPlanned);
        }

        return BudgetResult.Done;
    }

    /// <summary>
    /// The month's budget (its total), kept in <paramref name="currency"/>, the family's by default (I-042); changed,
    /// never removed (I-044).
    /// </summary>
    public Task<BudgetResult> SetTotalAsync(
        Guid userId, DateOnly month, decimal? amount, string? currency, CancellationToken cancellationToken) =>
        amount is null
            ? Task.FromResult(new BudgetResult(BudgetOutcome.BudgetRequired))
            : ChangeAsync(
                userId,
                month,
                context => plan => plan.SetTotal(amount, currency ?? context.Currency),
                cancellationToken,
                currency,
                startsMonth: true);

    /// <summary>A Family group's own budget, kept in <paramref name="currency"/>, the family's by default (I-042).</summary>
    public Task<BudgetResult> SetGroupAsync(
        Guid userId,
        DateOnly month,
        Guid groupId,
        decimal? amount,
        string? currency,
        CancellationToken cancellationToken) =>
        ChangeAsync(
            userId,
            month,
            context => context.Groups.FirstOrDefault(group => group.Id == groupId)?.FamilyLink is { } link
                ? plan => plan.SetGroup(link, amount, currency ?? context.Currency)
                : null,
            cancellationToken,
            amount is null ? null : currency);

    /// <summary>A Family category's budget, kept in <paramref name="currency"/>, the family's by default (I-041).</summary>
    public Task<BudgetResult> SetCategoryAsync(
        Guid userId,
        DateOnly month,
        Guid categoryId,
        decimal? amount,
        string? currency,
        CancellationToken cancellationToken) =>
        ChangeAsync(
            userId,
            month,
            context => context.Groups.SelectMany(group => group.Categories)
                .FirstOrDefault(category => category.Id == categoryId)?.FamilyLink is { } link
                ? plan => plan.SetCategory(link, amount, currency ?? context.Currency)
                : null,
            cancellationToken,
            amount is null ? null : currency);

    private Task<BudgetResult> ChangeAsync(
        Guid userId,
        DateOnly month,
        Func<IReadOnlyList<CategoryGroup>, bool> exists,
        Action<FamilyBudgetMonth> change,
        CancellationToken cancellationToken) =>
        ChangeAsync(userId, month, context => exists(context.Groups) ? change : null, cancellationToken);

    /// <summary>
    /// Changes one line of the family's month; only the month's budget (<paramref name="startsMonth"/>) plans a month not
    /// planned yet, any other line is refused there (I-044). A line may make a level hold more
    /// than it does (I-050): the page warns. <paramref name="changeOf"/> gives the change for the member's Family
    /// groups, none when the group or category isn't one of them. The total's, groups' and categories' budgets in other
    /// currencies count at today's NBU rate (I-041, I-042); setting one in <paramref name="lineCurrency"/> without a rate
    /// today is refused.
    /// </summary>
    private async Task<BudgetResult> ChangeAsync(
        Guid userId,
        DateOnly month,
        Func<FamilyContext, Action<FamilyBudgetMonth>?> changeOf,
        CancellationToken cancellationToken,
        string? lineCurrency = null,
        Guid? jarId = null,
        bool startsMonth = false)
    {
        month = BudgetMonth.FirstDayOf(month);
        var context = await ContextAsync(userId, cancellationToken);
        if (context is null)
        {
            return new BudgetResult(BudgetOutcome.NoFamily);
        }

        if (changeOf(context) is not { } change)
        {
            return new BudgetResult(BudgetOutcome.NotFound);
        }

        var plan = await PlanOfAsync(context.Family.Id, month, tracked: true, cancellationToken);
        if (plan is null)
        {
            // Only the month's budget plans a month (I-044): a line alone would leave it without one
            if (!startsMonth)
            {
                return new BudgetResult(BudgetOutcome.BudgetRequired);
            }

            plan = FamilyBudgetMonth.Start(context.Family.Id, month, clock.GetUtcNow());
            dbContext.FamilyBudgetMonths.Add(plan);
        }

        var lineRates = await LineRates.TodayAsync(
            rates,
            clock,
            plan.LineCurrencies.Append(lineCurrency).OfType<string>(),
            context.Currency,
            cancellationToken);
        if (lineCurrency is not null && !lineRates.ContainsKey(lineCurrency))
        {
            return new BudgetResult(BudgetOutcome.NoRate);
        }

        // The family's jars in other currencies at today's rate (F-037, as I-039 for a person's)
        var jarRates = await JarRatesAsync(context.Family.Id, context.Currency, cancellationToken);
        change(plan);
        if (jarId is { } changed && jarRates.Missing.Contains(changed) && plan.Jars.Any(line => line.JarId == changed))
        {
            return new BudgetResult(BudgetOutcome.NoRate);
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        return BudgetResult.Done;
    }

    /// <summary>
    /// The member's family as the plan needs it; none without a family. A group or category is a Family one when
    /// another member has a copy with its link (F-035); the plan shows the member's own copies.
    /// </summary>
    private async Task<FamilyContext?> ContextAsync(Guid userId, CancellationToken cancellationToken)
    {
        var familyId = await dbContext.FamilyMembers.AsNoTracking()
            .Where(member => member.UserId == userId)
            .Select(member => (Guid?)member.FamilyId)
            .SingleOrDefaultAsync(cancellationToken);
        if (familyId is null)
        {
            return null;
        }

        var family = await dbContext.Families.AsNoTracking().Include(f => f.Members)
            .SingleAsync(f => f.Id == familyId, cancellationToken);
        var currency = await dbContext.Users.AsNoTracking().Where(user => user.Id == family.OwnerId)
            .Select(user => user.ReportCurrency).SingleOrDefaultAsync(cancellationToken) ?? ReportCurrency.Default;

        var memberIds = family.Members.Select(member => member.UserId).ToList();
        var groups = await dbContext.CategoryGroups.AsNoTracking()
            .Where(group => memberIds.Contains(group.UserId) && group.Kind == CategoryKind.Expense)
            .Include(group => group.Categories)
            .ToListAsync(cancellationToken);
        // A link more than one member carries
        var groupLinks = groups.Where(group => group.FamilyLink != null)
            .GroupBy(group => group.FamilyLink!.Value)
            .Where(same => same.Select(group => group.UserId).Distinct().Count() > 1)
            .Select(same => same.Key)
            .ToHashSet();
        var categoryLinks = groups.SelectMany(group => group.Categories.Select(category => (group.UserId, category)))
            .Where(pair => pair.category.FamilyLink != null)
            .GroupBy(pair => pair.category.FamilyLink!.Value)
            .Where(same => same.Select(pair => pair.UserId).Distinct().Count() > 1)
            .Select(same => same.Key)
            .ToHashSet();

        var mine = FamilyBudgetBuilder.FamilyGroupsOf(
            groups.Where(group => group.UserId == userId), groupLinks, categoryLinks);
        return new FamilyContext(family, currency, mine, FamilyBudgetBuilder.ShapesOf(mine));
    }

    private async Task<FamilyBudgetMonth?> PlanOfAsync(
        Guid familyId, DateOnly month, bool tracked, CancellationToken cancellationToken)
    {
        var query = dbContext.FamilyBudgetMonths
            .Where(plan => plan.FamilyId == familyId && plan.Month == month)
            .Include(plan => plan.Groups)
            .Include(plan => plan.Categories)
            .Include(plan => plan.Jars)
            .AsSplitQuery();
        return await (tracked ? query : query.AsNoTracking()).SingleOrDefaultAsync(cancellationToken);
    }

    private async Task<DateOnly?> LastPlannedBeforeAsync(
        Guid familyId, DateOnly month, CancellationToken cancellationToken) =>
        await dbContext.FamilyBudgetMonths.AsNoTracking()
            .Where(plan => plan.FamilyId == familyId && plan.Month < month)
            .OrderByDescending(plan => plan.Month)
            .Select(plan => (DateOnly?)plan.Month)
            .FirstOrDefaultAsync(cancellationToken);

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
    /// The family's Taxes line (F-039, Agreed 9): the members' month taxes added up, each one's part shown, income on a
    /// Hidden account left out (Q-017). It sits in the viewer's tax category when that is a Family category. None when
    /// no member has taxes.
    /// </summary>
    private async Task<MonthTaxLine?> TaxOfAsync(
        Guid userId,
        IReadOnlyList<Guid> members,
        DateOnly month,
        IReadOnlyList<CategoryGroup> groups,
        CancellationToken cancellationToken)
    {
        var parts = new List<(Guid Person, MonthTax Tax)>();
        foreach (var member in members)
        {
            var hidden = await dbContext.Accounts.AsNoTracking()
                .Where(account => account.UserId == member && account.FamilySees == AccountShare.Hidden)
                .Select(account => account.Id)
                .ToListAsync(cancellationToken);
            if (await taxBook.MonthAsync(member, month, cancellationToken, hidden.ToHashSet()) is { } tax)
            {
                parts.Add((member, tax));
            }
        }

        if (parts.Count == 0)
        {
            return null;
        }

        var categoryId = await dbContext.TaxSettings.AsNoTracking()
            .Where(settings => settings.UserId == userId)
            .Select(settings => (Guid?)settings.CategoryId)
            .SingleOrDefaultAsync(cancellationToken);
        var inFamily = categoryId is { } id && groups.Any(group => group.Categories.Any(category => category.Id == id));
        return new MonthTaxLine(
            inFamily ? categoryId : null,
            parts.SelectMany(part => part.Tax.Parts)
                .Select(part => new MonthTaxPartLine(part.Name, part.Kind, part.Value, part.Paid, part.Amount))
                .ToList(),
            parts.Count == 1 ? parts[0].Tax.Rate : 0,
            parts.Sum(part => part.Tax.TaxedIncome),
            null,
            false,
            parts.Sum(part => part.Tax.Worked),
            null,
            parts.Sum(part => part.Tax.Total),
            parts.Sum(part => part.Tax.IntoReserve),
            parts.Sum(part => part.Tax.ThisMonth),
            parts.Select(part => MemberTaxLine.Of(part.Person, part.Tax)).ToList());
    }
}
