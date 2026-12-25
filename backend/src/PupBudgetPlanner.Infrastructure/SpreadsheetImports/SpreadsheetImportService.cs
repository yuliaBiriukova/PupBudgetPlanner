using Microsoft.EntityFrameworkCore;
using Npgsql;
using PupBudgetPlanner.Application.ExchangeRates;
using PupBudgetPlanner.Application.SpreadsheetImports;
using PupBudgetPlanner.Domain.Categories;
using PupBudgetPlanner.Domain.SpreadsheetImports;
using PupBudgetPlanner.Domain.Transactions;
using PupBudgetPlanner.Infrastructure.Persistence;

namespace PupBudgetPlanner.Infrastructure.SpreadsheetImports;

/// <summary>Reads the file, matches it and saves its months in one go (F-040, ADR 0048).</summary>
internal sealed class SpreadsheetImportService(AppDbContext dbContext, IWorkbookReader workbooks, TimeProvider clock)
    : ISpreadsheetImportService
{
    public async Task<IReadOnlyList<ImportItem>> ListAsync(Guid userId, CancellationToken cancellationToken) =>
        await dbContext.SpreadsheetImports.AsNoTracking()
            .Where(import => import.UserId == userId)
            .OrderByDescending(import => import.CreatedAt)
            .Select(import => new ImportItem(
                import.Id,
                import.FileName,
                import.Years.OrderBy(year => year.Year).Select(year => year.Year).ToList(),
                import.Entries.Count,
                import.CreatedAt))
            .ToListAsync(cancellationToken);

    public async Task<byte[]> TemplateAsync(Guid userId, CancellationToken cancellationToken)
    {
        var thisYear = Kyiv.Today(clock).Year;
        return workbooks.Write(TemplateParser.Template(
            await GroupsAsync(userId, cancellationToken), [thisYear - 1, thisYear]));
    }

    public async Task<ImportResult<ImportPreview>> PreviewAsync(
        Guid userId, Stream file, CancellationToken cancellationToken)
    {
        var (content, problem) = await ReadAsync(userId, file, cancellationToken);
        if (content is null)
        {
            return new ImportResult<ImportPreview>(null, problem);
        }

        var years = content.Years;
        var byHand = await dbContext.Transactions.AsNoTracking()
            .Where(transaction => transaction.UserId == userId
                && transaction.Type != TransactionType.Transfer
                && years.Contains(transaction.Date.Year))
            .GroupBy(transaction => new { transaction.Date.Year, transaction.Date.Month })
            .Select(same => new MonthByHand(same.Key.Year, same.Key.Month, same.Count()))
            .ToListAsync(cancellationToken);
        return new ImportResult<ImportPreview>(
            ImportMatcher.Preview(content, await GroupsAsync(userId, cancellationToken), byHand), null);
    }

    public async Task<ImportResult<ImportItem>> ImportAsync(
        Guid userId,
        string fileName,
        Stream file,
        IReadOnlyList<CategoryChoice> choices,
        CancellationToken cancellationToken)
    {
        var (content, problem) = await ReadAsync(userId, file, cancellationToken);
        if (content is null)
        {
            return Refused(problem);
        }

        // New categories are the person's own, so the others' sets aren't needed (F-035)
        var groups = await dbContext.CategoryGroups
            .Where(group => group.UserId == userId)
            .Include(group => group.Categories)
            .ToListAsync(cancellationToken);
        var family = new FamilySet(userId, [], groups);
        var import = SpreadsheetImport.Create(userId, fileName, content.Years, clock.GetUtcNow());
        if (ImportMatcher.Fill(import, content, family, choices) is { } unmatched)
        {
            return Refused(unmatched);
        }

        dbContext.CategoryGroups.AddRange(family.AddedGroups);
        dbContext.Categories.AddRange(family.AddedCategories);
        dbContext.SpreadsheetImports.Add(import);
        try
        {
            // One save, so one database transaction: all of it or nothing
            await dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException exception) when (exception.InnerException is PostgresException
        {
            SqlState: PostgresErrorCodes.UniqueViolation or PostgresErrorCodes.ForeignKeyViolation,
        } refused)
        {
            // Another tab was faster: with the same year, or with a category of the same name (or it deleted one)
            return Refused(refused.ConstraintName == ImportedYearConfiguration.OncePerPerson
                ? new ImportProblem(ImportProblemKind.AlreadyImported, Years: content.Years)
                : new ImportProblem(ImportProblemKind.WrongCategory));
        }

        return new ImportResult<ImportItem>(
            new ImportItem(import.Id, import.FileName, content.Years, import.Entries.Count, import.CreatedAt), null);
    }

    public async Task<bool> RemoveAsync(Guid userId, Guid importId, CancellationToken cancellationToken) =>
        await dbContext.SpreadsheetImports
            .Where(import => import.Id == importId && import.UserId == userId)
            .ExecuteDeleteAsync(cancellationToken) > 0;

    /// <summary>The file's rows, unless something is wrong with it or one of its years is here already.</summary>
    private async Task<(TemplateContent? Content, ImportProblem? Problem)> ReadAsync(
        Guid userId, Stream file, CancellationToken cancellationToken)
    {
        var sheets = await workbooks.ReadAsync(file, cancellationToken);
        if (sheets.Value is null)
        {
            return (null, sheets.Problem);
        }

        var parsed = TemplateParser.Parse(sheets.Value, Kyiv.Today(clock));
        if (parsed.Value is not { } content)
        {
            return (null, parsed.Problem);
        }

        var years = content.Years;
        var already = await dbContext.ImportedYears.AsNoTracking()
            .Where(imported => imported.UserId == userId && years.Contains(imported.Year))
            .Select(imported => imported.Year)
            .OrderBy(year => year)
            .ToListAsync(cancellationToken);
        return already.Count > 0
            ? (null, new ImportProblem(ImportProblemKind.AlreadyImported, Years: already))
            : (content, null);
    }

    private Task<List<CategoryGroup>> GroupsAsync(Guid userId, CancellationToken cancellationToken) =>
        dbContext.CategoryGroups.AsNoTracking()
            .Where(group => group.UserId == userId)
            .Include(group => group.Categories)
            .ToListAsync(cancellationToken);

    private static ImportResult<ImportItem> Refused(ImportProblem? problem) => new(null, problem);
}
