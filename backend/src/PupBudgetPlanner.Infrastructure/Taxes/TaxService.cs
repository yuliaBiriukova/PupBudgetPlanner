using System.Globalization;
using Microsoft.EntityFrameworkCore;
using PupBudgetPlanner.Application.Budgets;
using PupBudgetPlanner.Application.Taxes;
using PupBudgetPlanner.Domain.Categories;
using PupBudgetPlanner.Domain.Jars;
using PupBudgetPlanner.Domain.Taxes;
using PupBudgetPlanner.Infrastructure.Persistence;

namespace PupBudgetPlanner.Infrastructure.Taxes;

internal sealed class TaxService(AppDbContext dbContext, TaxBook book, TimeProvider clock) : ITaxService
{
    /// <summary>The default categories' tax category (DefaultCategories, Home expenses).</summary>
    private const string TaxesCategory = "Taxes";

    public async Task<TaxSettingsItem> SettingsAsync(Guid userId, CancellationToken cancellationToken)
    {
        var taxes = await dbContext.Taxes.AsNoTracking()
            .Where(tax => tax.UserId == userId)
            .OrderBy(tax => tax.Order)
            .ToListAsync(cancellationToken);
        var month = new DateOnly(book.Today.Year, book.Today.Month, 1);
        var accounts = await dbContext.Accounts.AsNoTracking()
            .Where(account => account.UserId == userId && account.IsTaxed)
            .Select(account => account.Id)
            .ToListAsync(cancellationToken);
        var categories = await (
                from category in dbContext.Categories.AsNoTracking()
                join grouped in dbContext.CategoryGroups on category.GroupId equals grouped.Id
                where grouped.UserId == userId && category.IsTaxed
                select category.Id)
            .ToListAsync(cancellationToken);
        var categoryId = await dbContext.TaxSettings.AsNoTracking()
            .Where(settings => settings.UserId == userId)
            .Select(settings => (Guid?)settings.CategoryId)
            .SingleOrDefaultAsync(cancellationToken) ?? await DefaultCategoryAsync(userId, cancellationToken);
        var jarId = await dbContext.Jars.AsNoTracking()
            .Where(jar => jar.UserId == userId && jar.IsTaxReserve)
            .Select(jar => (Guid?)jar.Id)
            .SingleOrDefaultAsync(cancellationToken);
        var quarters = await book.ReserveAsync(userId, cancellationToken);
        // The open quarters, and the one closed last, for its payments and what it let go of
        var shown = quarters.Where(quarter => quarter.Closed is null)
            .Concat(quarters.Where(quarter => quarter.Closed is not null).TakeLast(1))
            .OrderByDescending(quarter => quarter.Quarter)
            .Select(ItemOf)
            .ToList();
        return new TaxSettingsItem(
            taxes.Select(tax => new TaxItem(
                    tax.Id,
                    tax.Name,
                    tax.Kind,
                    tax.Kind == TaxKind.Fixed ? tax.FixedIn(month) : tax.Value,
                    tax.Paid,
                    tax.Due is { } due ? new TaxDueItem(due.Day, due.MonthsAfter) : null,
                    tax.Yearly,
                    tax.PaidIn(month) == tax.Paid ? null : tax.PaidIn(month)))
                .ToList(),
            accounts,
            categories,
            categoryId,
            jarId,
            shown,
            quarters.Count == 0 ? null : TaxReserve.QuarterToPay(book.Today, quarters));
    }

    private static QuarterItem ItemOf(QuarterMoney quarter) => new(
        quarter.Quarter,
        quarter.Months
            .Select(month => new QuarterMonthItem(month.Month.ToString("yyyy-MM", CultureInfo.InvariantCulture),
                month.Amount))
            .ToList(),
        quarter.SetAside,
        quarter.Paid,
        quarter.Left,
        quarter.Payments
            .Select(payment => new QuarterPaymentItem(
                payment.TransactionId, payment.Date, payment.Amount, payment.FromReserve, payment.TakenOut))
            .ToList(),
        quarter.Due.Select(due => new QuarterDueItem(due.Date, due.Taxes)).ToList(),
        quarter.Closed?.ClosedOn,
        quarter.Closed?.ByHand ?? false,
        quarter.Released);

    /// <summary>The person's Taxes category, if they still have one by that name.</summary>
    private Task<Guid?> DefaultCategoryAsync(Guid userId, CancellationToken cancellationToken) =>
        (from category in dbContext.Categories.AsNoTracking()
         join grouped in dbContext.CategoryGroups on category.GroupId equals grouped.Id
         where grouped.UserId == userId && grouped.Kind == CategoryKind.Expense && category.Name == TaxesCategory &&
               !category.IsArchived
         select (Guid?)category.Id)
        .FirstOrDefaultAsync(cancellationToken);

    private async Task<TaxResult> DoneAsync(Guid userId, CancellationToken cancellationToken)
    {
        await dbContext.SaveChangesAsync(cancellationToken);
        // The answer reads the taxes as they are now, not as they were read before the change
        book.Forget(userId);
        return new TaxResult(TaxOutcome.Done, await SettingsAsync(userId, cancellationToken));
    }

    /// <summary>The Taxes jar, made with the first quarterly tax (ADR 0046).</summary>
    private async Task EnsureReserveAsync(Guid userId, CancellationToken cancellationToken)
    {
        if (!await dbContext.Jars.AnyAsync(jar => jar.UserId == userId && jar.IsTaxReserve, cancellationToken))
        {
            dbContext.Jars.Add(Jar.TaxReserve(userId, clock.GetUtcNow()));
        }
    }

    /// <summary>The tax category, kept once taxes are set up: the Taxes category by default.</summary>
    private async Task EnsureSettingsAsync(Guid userId, CancellationToken cancellationToken)
    {
        if (await dbContext.TaxSettings.AnyAsync(settings => settings.UserId == userId, cancellationToken) ||
            await DefaultCategoryAsync(userId, cancellationToken) is not { } categoryId)
        {
            return;
        }

        dbContext.TaxSettings.Add(new TaxSettings { UserId = userId, CategoryId = categoryId });
    }

    public async Task<TaxResult> UsePresetAsync(Guid userId, CancellationToken cancellationToken)
    {
        if (await dbContext.Taxes.AnyAsync(tax => tax.UserId == userId, cancellationToken))
        {
            return new TaxResult(TaxOutcome.HasTaxes);
        }

        var now = clock.GetUtcNow();
        foreach (var (details, order) in UkrainianPreset.Taxes(book.Today.Year).Select((details, index) => (details, index)))
        {
            dbContext.Taxes.Add(Tax.Create(userId, details, order, now));
        }

        await EnsureReserveAsync(userId, cancellationToken);
        await EnsureSettingsAsync(userId, cancellationToken);
        return await DoneAsync(userId, cancellationToken);
    }

    private static TaxDetails DetailsOf(SaveTaxRequest request) => new(
        request.Name,
        request.Kind,
        request.Value,
        request.Paid,
        request.Due is { } due ? new TaxDue(due.Day, due.MonthsAfter) : null,
        request.Yearly);

    public async Task<TaxResult> AddAsync(Guid userId, SaveTaxRequest request, CancellationToken cancellationToken)
    {
        var order = await dbContext.Taxes.Where(tax => tax.UserId == userId)
            .Select(tax => (int?)tax.Order)
            .MaxAsync(cancellationToken) ?? -1;
        dbContext.Taxes.Add(Tax.Create(userId, DetailsOf(request), order + 1, clock.GetUtcNow()));
        if (request.Paid == TaxPaid.Quarter)
        {
            await EnsureReserveAsync(userId, cancellationToken);
        }

        await EnsureSettingsAsync(userId, cancellationToken);
        return await DoneAsync(userId, cancellationToken);
    }

    public async Task<TaxResult> UpdateAsync(
        Guid userId, Guid taxId, SaveTaxRequest request, CancellationToken cancellationToken)
    {
        var tax = await dbContext.Taxes.SingleOrDefaultAsync(
            tax => tax.Id == taxId && tax.UserId == userId, cancellationToken);
        if (tax is null)
        {
            return new TaxResult(TaxOutcome.NotFound);
        }

        tax.Update(DetailsOf(request), book.Today);
        if (request.Paid == TaxPaid.Quarter)
        {
            await EnsureReserveAsync(userId, cancellationToken);
        }

        return await DoneAsync(userId, cancellationToken);
    }

    public async Task<TaxResult> DeleteAsync(Guid userId, Guid taxId, CancellationToken cancellationToken)
    {
        var tax = await dbContext.Taxes.SingleOrDefaultAsync(
            tax => tax.Id == taxId && tax.UserId == userId, cancellationToken);
        if (tax is null)
        {
            return new TaxResult(TaxOutcome.NotFound);
        }

        // The last tax going: the open quarters keep what they set aside until it's paid. While other taxes stay, every
        // month is worked out again without it, as the Budget page's are.
        if (!await dbContext.Taxes.AnyAsync(other => other.UserId == userId && other.Id != taxId, cancellationToken))
        {
            await KeepOpenQuartersAsync(userId, cancellationToken);
        }

        dbContext.Taxes.Remove(tax);
        return await DoneAsync(userId, cancellationToken);
    }

    /// <summary>
    /// Before the last tax goes, the open quarters' sums are kept as they are, with this month (ADR 0046), so the Taxes
    /// jar still holds them until they're paid or closed; taxes set up again add the months after this one.
    /// </summary>
    private async Task KeepOpenQuartersAsync(Guid userId, CancellationToken cancellationToken)
    {
        var today = book.Today;
        var thisMonth = new DateOnly(today.Year, today.Month, 1);
        var rows = await dbContext.TaxQuarters.Where(row => row.UserId == userId).ToListAsync(cancellationToken);
        foreach (var quarter in (await book.ReserveAsync(userId, cancellationToken))
                 .Where(quarter => quarter.Closed is null && quarter.SetAside > 0))
        {
            var row = rows.FirstOrDefault(row => row.Quarter == quarter.Quarter);
            if (row is null)
            {
                row = new TaxQuarter { UserId = userId, Quarter = quarter.Quarter };
                dbContext.TaxQuarters.Add(row);
            }

            row.SetAside = quarter.SetAside;
            row.KeptIn = thisMonth;
        }
    }

    /// <summary>
    /// On a reset, the Taxes jar empties (owner, 2026-12-18, canvas round 8): each open quarter is kept holding only what
    /// was paid from it, so nothing is left in it and nothing is released when it closes. Its money stays on the account,
    /// free to spend, and no month's budget gets it (a quarter closed by hand or by itself gives what it had left to its
    /// month's free money). It is kept open, not closed, so taxes set up again add this month and the ones after it.
    /// </summary>
    private async Task EmptyOpenQuartersAsync(Guid userId, CancellationToken cancellationToken)
    {
        var lastMonth = new DateOnly(book.Today.Year, book.Today.Month, 1).AddMonths(-1);
        var rows = await dbContext.TaxQuarters.Where(row => row.UserId == userId).ToListAsync(cancellationToken);
        foreach (var quarter in (await book.ReserveAsync(userId, cancellationToken))
                 .Where(quarter => quarter.Closed is null && quarter.SetAside > 0))
        {
            var row = rows.FirstOrDefault(row => row.Quarter == quarter.Quarter);
            if (row is null)
            {
                row = new TaxQuarter { UserId = userId, Quarter = quarter.Quarter };
                dbContext.TaxQuarters.Add(row);
            }

            row.SetAside = Math.Min(quarter.SetAside, quarter.Paid);
            row.KeptIn = lastMonth;
        }
    }

    public async Task<TaxResult> SetTaxedAsync(Guid userId, TaxedRequest request, CancellationToken cancellationToken)
    {
        var accounts = await dbContext.Accounts.Where(account => account.UserId == userId).ToListAsync(cancellationToken);
        var categories = await (
                from category in dbContext.Categories
                join grouped in dbContext.CategoryGroups on category.GroupId equals grouped.Id
                where grouped.UserId == userId && grouped.Kind == CategoryKind.Income
                select category)
            .ToListAsync(cancellationToken);
        if (request.Accounts.Any(id => accounts.All(account => account.Id != id)) ||
            request.Categories.Any(id => categories.All(category => category.Id != id)))
        {
            return new TaxResult(TaxOutcome.NotFound);
        }

        foreach (var account in accounts)
        {
            account.SetTaxed(request.Accounts.Contains(account.Id));
        }

        foreach (var category in categories)
        {
            category.IsTaxed = request.Categories.Contains(category.Id);
        }

        return await DoneAsync(userId, cancellationToken);
    }

    public async Task<TaxResult> SetCategoryAsync(
        Guid userId, TaxCategoryRequest request, CancellationToken cancellationToken)
    {
        var mine = await (
                from category in dbContext.Categories
                join grouped in dbContext.CategoryGroups on category.GroupId equals grouped.Id
                where grouped.UserId == userId && grouped.Kind == CategoryKind.Expense && category.Id == request.CategoryId
                select category.Id)
            .AnyAsync(cancellationToken);
        if (!mine)
        {
            return new TaxResult(TaxOutcome.NotFound);
        }

        var settings = await dbContext.TaxSettings.SingleOrDefaultAsync(
            settings => settings.UserId == userId, cancellationToken);
        if (settings is null)
        {
            dbContext.TaxSettings.Add(new TaxSettings { UserId = userId, CategoryId = request.CategoryId });
        }
        else
        {
            settings.CategoryId = request.CategoryId;
        }

        return await DoneAsync(userId, cancellationToken);
    }

    public async Task<TaxResult> ResetAsync(Guid userId, CancellationToken cancellationToken)
    {
        // One save: the quarters emptied and the settings removed together
        await EmptyOpenQuartersAsync(userId, cancellationToken);
        dbContext.Taxes.RemoveRange(
            await dbContext.Taxes.Where(tax => tax.UserId == userId).ToListAsync(cancellationToken));
        foreach (var account in await dbContext.Accounts.Where(account => account.UserId == userId && account.IsTaxed)
                     .ToListAsync(cancellationToken))
        {
            account.SetTaxed(false);
        }

        var taxedCategories = await (
                from category in dbContext.Categories
                join grouped in dbContext.CategoryGroups on category.GroupId equals grouped.Id
                where grouped.UserId == userId && category.IsTaxed
                select category)
            .ToListAsync(cancellationToken);
        foreach (var category in taxedCategories)
        {
            category.IsTaxed = false;
        }

        return await DoneAsync(userId, cancellationToken);
    }

    public async Task<TaxResult> CloseQuarterAsync(Guid userId, DateOnly quarter, CancellationToken cancellationToken)
    {
        quarter = TaxReserve.QuarterOf(quarter);
        var open = (await book.ReserveAsync(userId, cancellationToken))
            .FirstOrDefault(money => money.Quarter == quarter);
        if (open is not { Closed: null })
        {
            return new TaxResult(TaxOutcome.NotOpen);
        }

        var row = await dbContext.TaxQuarters.SingleOrDefaultAsync(
            row => row.UserId == userId && row.Quarter == quarter, cancellationToken);
        if (row is null)
        {
            row = new TaxQuarter { UserId = userId, Quarter = quarter };
            dbContext.TaxQuarters.Add(row);
        }

        row.SetAside = open.SetAside;
        row.ClosedOn = book.Today;
        row.ByHand = true;
        return await DoneAsync(userId, cancellationToken);
    }

    public async Task<TaxResult> SetMonthAsync(Guid userId, MonthTaxRequest request, CancellationToken cancellationToken)
    {
        var month = BudgetMonths.Parse(request.Month)!.Value;
        var plan = await dbContext.BudgetMonths.SingleOrDefaultAsync(
            plan => plan.UserId == userId && plan.Month == month, cancellationToken);
        // The month's taxes are on its plan: a month not planned has no Taxes line yet
        if (plan is null)
        {
            return new TaxResult(TaxOutcome.NotFound);
        }

        plan.SetTaxExpected(request.Expected);
        plan.SetTaxByHand(request.ByHand);
        return await DoneAsync(userId, cancellationToken);
    }
}
