using Microsoft.EntityFrameworkCore;
using PupBudgetPlanner.Application.Categories;
using PupBudgetPlanner.Application.ExchangeRates;
using PupBudgetPlanner.Application.Families;
using PupBudgetPlanner.Application.Transactions;
using PupBudgetPlanner.Domain.Accounts;
using PupBudgetPlanner.Domain.Budgets;
using PupBudgetPlanner.Domain.Transactions;
using PupBudgetPlanner.Infrastructure.Persistence;

namespace PupBudgetPlanner.Infrastructure.Transactions;

internal sealed class TransactionService(AppDbContext dbContext, IExchangeRateService rates, TimeProvider clock)
    : ITransactionService
{
    public async Task<TransactionPage> ListAsync(
        MoneyScope scope, TransactionFilter filter, int offset, int limit, CancellationToken cancellationToken)
    {
        // Together, a category stands for everyone's of the same group and name (F-024)
        IReadOnlyList<Guid>? categoryIds = null;
        if (filter.CategoryId is { } categoryId && scope.IsTogether)
        {
            categoryIds = (await CategoriesOfAsync(scope, cancellationToken)).SameAs(categoryId);
        }

        // One more than asked: whether there is a next page. Only the lines the viewer may see (F-030)
        var items = (await ItemsOf(Matching(scope, filter, categoryIds).ListedFor(scope.Kept))
                .Skip(offset)
                .Take(limit + 1)
                .ToListAsync(cancellationToken))
            .Select(item => item.SeenWith(scope.Kept))
            .ToList();

        return items.Count > limit
            ? new TransactionPage(items[..limit], offset + limit)
            : new TransactionPage(items, null);
    }

    public async Task<TransactionSummary> SummaryAsync(
        MoneyScope scope, TransactionFilter filter, CancellationToken cancellationToken)
    {
        var people = scope.People;
        // The categories leave the picked one out of their filters (TransactionSummary): it is picked in memory
        var matching = Matching(scope, filter with { CategoryId = null }, null);
        var rows = await RowsOf(matching.ListedFor(scope.Kept), listed: true, cancellationToken);
        if (!scope.Kept.IsNothing)
        {
            // Lines the viewer sees only in the totals: not on the calendar's days or in the count (F-030)
            rows.AddRange(await RowsOf(matching.UnlistedFor(scope.Kept), listed: false, cancellationToken));
        }

        // One account: its own currency; else the viewer's report currency (F-016), whoever's money it is (F-024)
        var currency = filter.AccountId is { } accountId
            ? await dbContext.Accounts.AsNoTracking()
                .Where(account => account.Id == accountId && people.Contains(account.UserId))
                .Select(account => account.Currency)
                .SingleOrDefaultAsync(cancellationToken)
            : null;
        currency ??= await dbContext.Users.AsNoTracking()
            .Where(user => user.Id == scope.ViewerId)
            .Select(user => user.ReportCurrency)
            .SingleOrDefaultAsync(cancellationToken) ?? ReportCurrency.Default;

        // Only the days with an expense or an income in another currency need their rates
        var ratesOf = new Dictionary<DateOnly, IReadOnlyDictionary<string, decimal>>();
        foreach (var day in rows
                     .Where(row => row.Type != TransactionType.Transfer && row.Currency != currency)
                     .Select(row => row.Date)
                     .Distinct())
        {
            ratesOf[day] = (await rates.RatesOnAsync(day, cancellationToken)).ToUah;
        }

        if (scope.IsTogether)
        {
            // Together, categories of the same group and name are one line of "Where it went" (F-024)
            var merged = await CategoriesOfAsync(scope, cancellationToken);
            var mergedRows = rows
                .Select(row => row.CategoryId is { } id ? row with { CategoryId = merged.MergedIdOf(id) } : row)
                .ToList();
            var picked = filter.CategoryId is { } pickedId ? merged.MergedIdOf(pickedId) : (Guid?)null;
            return TransactionSummary.Of(mergedRows, currency, ratesOf, picked, filter.Type, merged.Names());
        }

        var categoryIds = rows.Select(row => row.CategoryId).OfType<Guid>().Distinct().ToList();
        var names = await dbContext.Categories.AsNoTracking()
            .Where(category => categoryIds.Contains(category.Id))
            .ToDictionaryAsync(category => category.Id, category => category.Name, cancellationToken);

        return TransactionSummary.Of(rows, currency, ratesOf, filter.CategoryId, filter.Type, names);
    }

    /// <summary>The transactions counted and summed by the database per day, type, currency and category.</summary>
    private Task<List<SummaryRow>> RowsOf(
        IQueryable<Transaction> transactions, bool listed, CancellationToken cancellationToken) => (
            from transaction in transactions
            join account in dbContext.Accounts on transaction.AccountId equals account.Id
            group transaction by new { transaction.Date, transaction.Type, account.Currency, transaction.CategoryId }
            into same
            select new SummaryRow(
                same.Key.Date,
                same.Key.Type,
                same.Key.Currency,
                same.Key.CategoryId,
                same.Count(),
                same.Sum(transaction => transaction.Amount),
                listed))
        .ToListAsync(cancellationToken);

    /// <summary>
    /// The scope's people's categories, every one of them, as one set (F-024); the others' private ones left out
    /// (F-030).
    /// </summary>
    private async Task<FamilyCategories> CategoriesOfAsync(MoneyScope scope, CancellationToken cancellationToken)
    {
        var groups = await dbContext.CategoryGroups.AsNoTracking()
            .Where(group => scope.People.Contains(group.UserId))
            .Include(group => group.Categories)
            .ToListAsync(cancellationToken);
        return FamilyCategories.Of(scope.People, scope.Kept.Shown(groups));
    }

    /// <summary>
    /// The people's transactions the filters find; one account's are on it and the transfers it is the To of
    /// (F-019). <paramref name="categoryIds"/>, when given, are the categories that count as the filter's (F-024).
    /// An account the viewer may not see finds nothing (F-030).
    /// </summary>
    private IQueryable<Transaction> Matching(
        MoneyScope scope, TransactionFilter filter, IReadOnlyList<Guid>? categoryIds)
    {
        var people = scope.People;
        var transactions = dbContext.Transactions.Where(transaction => people.Contains(transaction.UserId));
        if (filter.AccountId is { } hiddenId && !scope.Kept.Shows(hiddenId))
        {
            return transactions.Where(_ => false);
        }

        if (filter.From is { } from)
        {
            transactions = transactions.Where(transaction => transaction.Date >= from);
        }

        if (filter.To is { } to)
        {
            transactions = transactions.Where(transaction => transaction.Date <= to);
        }

        if (filter.AccountId is { } accountId)
        {
            transactions = transactions.Where(transaction =>
                transaction.AccountId == accountId || transaction.ToAccountId == accountId);
        }

        if (categoryIds is not null)
        {
            transactions = transactions.Where(transaction =>
                transaction.CategoryId != null && categoryIds.Contains(transaction.CategoryId.Value));
        }
        else if (filter.CategoryId is { } categoryId)
        {
            transactions = transactions.Where(transaction => transaction.CategoryId == categoryId);
        }

        if (filter.Type is { } type)
        {
            transactions = transactions.Where(transaction => transaction.Type == type);
        }

        return transactions;
    }

    public async Task<TransactionSuggestions> SuggestionsAsync(Guid userId, CancellationToken cancellationToken)
    {
        var recent = await dbContext.Transactions.AsNoTracking()
            .Where(transaction => transaction.UserId == userId)
            .OrderByDescending(transaction => transaction.CreatedAt)
            .Take(TransactionSuggestions.RecentLimit)
            .Select(transaction => new RecentTransaction(
                transaction.Type,
                transaction.AccountId,
                transaction.CategoryId,
                transaction.Date,
                transaction.CreatedAt,
                transaction.ToAccountId))
            .ToListAsync(cancellationToken);

        return TransactionSuggestions.From(recent, Kyiv.Today(clock));
    }

    public async Task<IReadOnlyList<UsedNote>> NotesAsync(
        Guid userId, TransactionType type, string text, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(text))
        {
            return [];
        }

        // One row a note; matched in memory, where case is ignored in Ukrainian too whatever the database's locale
        var used = await dbContext.Transactions.AsNoTracking()
            .Where(transaction => transaction.UserId == userId && transaction.Type == type && transaction.Note != null)
            .GroupBy(transaction => transaction.Note!)
            .Select(same => new UsedNote(same.Key, same.Count(), same.Max(transaction => transaction.CreatedAt)))
            .ToListAsync(cancellationToken);

        return NoteSuggestions.Of(used, text);
    }

    public async Task<SaveTransactionResult> CreateAsync(
        Guid userId, SaveTransactionRequest request, CancellationToken cancellationToken)
    {
        var (outcome, details) = await CheckAsync(userId, request, null, cancellationToken);
        if (details is null)
        {
            return new SaveTransactionResult(outcome);
        }

        var before = await BalancesAsync(userId, AccountsOf(details), cancellationToken);
        var transaction = Transaction.Create(userId, details, clock.GetUtcNow());
        dbContext.Transactions.Add(transaction);
        await dbContext.SaveChangesAsync(cancellationToken);

        return await SavedAsync(userId, transaction, before, cancellationToken);
    }

    public async Task<SaveTransactionResult> UpdateAsync(
        Guid userId, Guid transactionId, SaveTransactionRequest request, CancellationToken cancellationToken)
    {
        var transaction = await FindAsync(userId, transactionId, cancellationToken);
        if (transaction is null)
        {
            return new SaveTransactionResult(SaveTransactionOutcome.NotFound);
        }

        var (outcome, details) = await CheckAsync(userId, request, transaction, cancellationToken);
        if (details is null)
        {
            return new SaveTransactionResult(outcome);
        }

        // Moved to other accounts: the ones it leaves change too
        var before = await BalancesAsync(
            userId, [.. AccountsOf(transaction).Concat(AccountsOf(details)).Distinct()], cancellationToken);
        transaction.Update(details, clock.GetUtcNow());
        await dbContext.SaveChangesAsync(cancellationToken);

        return await SavedAsync(userId, transaction, before, cancellationToken);
    }

    public async Task<DeletedTransaction?> DeleteAsync(
        Guid userId, Guid transactionId, CancellationToken cancellationToken)
    {
        var transaction = await FindAsync(userId, transactionId, cancellationToken);
        if (transaction is null)
        {
            return null;
        }

        var before = await BalancesAsync(userId, AccountsOf(transaction), cancellationToken);
        dbContext.Transactions.Remove(transaction);
        await dbContext.SaveChangesAsync(cancellationToken);

        return new DeletedTransaction(await ChangesAsync(userId, before, cancellationToken));
    }

    /// <summary>Only the person's own transactions: someone else's id is as good as a made-up one.</summary>
    private Task<Transaction?> FindAsync(Guid userId, Guid transactionId, CancellationToken cancellationToken) =>
        dbContext.Transactions.SingleOrDefaultAsync(
            transaction => transaction.Id == transactionId && transaction.UserId == userId, cancellationToken);

    /// <summary>
    /// The accounts must be the person's and in use, the category of the type's kind; a change may keep the archived
    /// account or category it already has. A transfer (F-019) needs its To account the same way, and what that account
    /// got: the amount itself between accounts in one currency, the request's own figure for an exchange. The details
    /// to save come back when it may be saved.
    /// </summary>
    private async Task<(SaveTransactionOutcome Outcome, TransactionDetails? Details)> CheckAsync(
        Guid userId, SaveTransactionRequest request, Transaction? current, CancellationToken cancellationToken)
    {
        var account = await AccountAsync(userId, request.AccountId, current?.AccountId, cancellationToken);
        if (account is null)
        {
            return (SaveTransactionOutcome.NoSuchAccount, null);
        }

        if (request.Type == TransactionType.Transfer)
        {
            var to = await AccountAsync(
                userId, request.ToAccountId ?? Guid.Empty, current?.ToAccountId, cancellationToken);
            if (to is null)
            {
                return (SaveTransactionOutcome.NoSuchToAccount, null);
            }

            var toAmount = to.Currency == account.Currency ? request.Amount : request.ToAmount;
            if (toAmount is null)
            {
                return (SaveTransactionOutcome.ToAmountMissing, null);
            }

            return (SaveTransactionOutcome.Saved, new TransactionDetails(
                request.Type, request.Date, account.Id, null, request.Amount, request.Note, to.Id, toAmount));
        }

        var category = await (
                from item in dbContext.Categories
                join categoryGroup in dbContext.CategoryGroups on item.GroupId equals categoryGroup.Id
                where item.Id == request.CategoryId && categoryGroup.UserId == userId
                select new { item.IsArchived, categoryGroup.Kind })
            .SingleOrDefaultAsync(cancellationToken);
        if (category is null ||
            category.Kind != Transaction.CategoryKindOf(request.Type) ||
            (category.IsArchived && request.CategoryId != current?.CategoryId))
        {
            return (SaveTransactionOutcome.NoSuchCategory, null);
        }

        return (SaveTransactionOutcome.Saved, new TransactionDetails(
            request.Type,
            request.Date,
            account.Id,
            request.CategoryId,
            request.Amount,
            request.Note,
            AddedTo: await AddedToAsync(userId, request, cancellationToken),
            NotCounted: request.NotCounted && request.Type == TransactionType.Expense,
            TaxQuarter: await TaxQuarterAsync(userId, request, cancellationToken)));
    }

    /// <summary>
    /// F-039: the quarter a payment from the Taxes jar draws from, kept only for an expense in the person's tax
    /// category while they have a Taxes jar; otherwise the expense is saved as an ordinary one.
    /// </summary>
    private async Task<DateOnly?> TaxQuarterAsync(
        Guid userId, SaveTransactionRequest request, CancellationToken cancellationToken)
    {
        if (request.TaxQuarter is not { } quarter || request.Type != TransactionType.Expense || request.NotCounted)
        {
            return null;
        }

        var taxCategory = await dbContext.TaxSettings.AsNoTracking()
            .Where(settings => settings.UserId == userId)
            .Select(settings => (Guid?)settings.CategoryId)
            .SingleOrDefaultAsync(cancellationToken);
        var hasReserve = await dbContext.Jars.AnyAsync(jar => jar.UserId == userId && jar.IsTaxReserve, cancellationToken);
        return taxCategory == request.CategoryId && hasReserve ? Domain.Taxes.TaxReserve.QuarterOf(quarter) : null;
    }

    /// <summary>
    /// The month's budget an income raises (I-049), only while that month is planned: the person's own, or their
    /// family's (F-036). The form offers it only then; otherwise it is saved without.
    /// </summary>
    private async Task<AddedToBudget?> AddedToAsync(
        Guid userId, SaveTransactionRequest request, CancellationToken cancellationToken)
    {
        if (request.AddedTo is not { } asked || request.Type != TransactionType.Income)
        {
            return null;
        }

        var month = BudgetMonth.FirstDayOf(request.Date);
        var mine = (asked is AddedToBudget.Mine or AddedToBudget.Both) && await dbContext.BudgetMonths.AsNoTracking()
            .AnyAsync(plan => plan.UserId == userId && plan.Month == month, cancellationToken);
        var family = (asked is AddedToBudget.Family or AddedToBudget.Both) && await (
                from member in dbContext.FamilyMembers.AsNoTracking()
                where member.UserId == userId
                join plan in dbContext.FamilyBudgetMonths on member.FamilyId equals plan.FamilyId
                where plan.Month == month
                select plan.Id)
            .AnyAsync(cancellationToken);
        return (mine, family) switch
        {
            (true, true) => AddedToBudget.Both,
            (true, false) => AddedToBudget.Mine,
            (false, true) => AddedToBudget.Family,
            _ => null,
        };
    }

    /// <summary>The person's account if it is in use, or the archived one a change already had (<paramref name="kept"/>).</summary>
    private async Task<Account?> AccountAsync(
        Guid userId, Guid accountId, Guid? kept, CancellationToken cancellationToken)
    {
        var account = await dbContext.Accounts.AsNoTracking().SingleOrDefaultAsync(
            account => account.Id == accountId && account.UserId == userId, cancellationToken);

        return account is null || (account.IsArchived && account.Id != kept) ? null : account;
    }

    /// <summary>The accounts whose balances it changes: its own, and a transfer's To.</summary>
    private static Guid[] AccountsOf(TransactionDetails details) =>
        details.ToAccountId is { } to ? [details.AccountId, to] : [details.AccountId];

    private static Guid[] AccountsOf(Transaction transaction) =>
        transaction.ToAccountId is { } to ? [transaction.AccountId, to] : [transaction.AccountId];

    private async Task<SaveTransactionResult> SavedAsync(
        Guid userId, Transaction transaction, Dictionary<Guid, decimal> before, CancellationToken cancellationToken)
    {
        var item = await ItemsOf(dbContext.Transactions.Where(saved => saved.Id == transaction.Id))
            .SingleAsync(cancellationToken);

        return new SaveTransactionResult(
            SaveTransactionOutcome.Saved,
            new SavedTransaction(item, await ChangesAsync(userId, before, cancellationToken)));
    }

    /// <summary>
    /// The transactions as the lists show them, the latest first: newest day, then the last added (the id keeps pages
    /// apart when two were added at once). A transfer has no category; an expense or an income no To account.
    /// </summary>
    private IQueryable<TransactionItem> ItemsOf(IQueryable<Transaction> transactions) =>
        from transaction in transactions.AsNoTracking()
        join account in dbContext.Accounts on transaction.AccountId equals account.Id
        join category in dbContext.Categories on transaction.CategoryId equals category.Id into categories
        from category in categories.DefaultIfEmpty()
        join toAccount in dbContext.Accounts on transaction.ToAccountId equals toAccount.Id into toAccounts
        from toAccount in toAccounts.DefaultIfEmpty()
        orderby transaction.Date descending, transaction.CreatedAt descending, transaction.Id descending
        select new TransactionItem(
            transaction.Id,
            transaction.UserId,
            transaction.Type,
            transaction.Date,
            account.Id,
            account.Name,
            account.Currency,
            transaction.CategoryId,
            category == null ? null : category.Name,
            transaction.Amount,
            transaction.Note,
            transaction.ToAccountId,
            toAccount == null ? null : toAccount.Name,
            toAccount == null ? null : toAccount.Currency,
            transaction.ToAmount,
            transaction.AddedTo,
            transaction.NotCounted,
            transaction.TaxQuarter);

    /// <summary>The accounts' balances now: what <see cref="BalanceSheet"/> makes of their transactions.</summary>
    private async Task<Dictionary<Guid, decimal>> BalancesAsync(
        Guid userId, IReadOnlyCollection<Guid> accountIds, CancellationToken cancellationToken)
    {
        var accounts = await dbContext.Accounts.AsNoTracking()
            .Where(account => account.UserId == userId && accountIds.Contains(account.Id))
            .ToListAsync(cancellationToken);
        var sums = await dbContext.SumsOfAsync([userId], accountIds, cancellationToken);

        return BalanceSheet.BalancesOf(accounts, BalanceSheet.MovementsOf(sums))
            .ToDictionary(balance => balance.Account.Id, balance => balance.Balance);
    }

    private async Task<IReadOnlyList<BalanceChange>> ChangesAsync(
        Guid userId, Dictionary<Guid, decimal> before, CancellationToken cancellationToken)
    {
        var after = await BalancesAsync(userId, [.. before.Keys], cancellationToken);

        return before.Select(balance => new BalanceChange(balance.Key, balance.Value, after[balance.Key])).ToList();
    }
}
