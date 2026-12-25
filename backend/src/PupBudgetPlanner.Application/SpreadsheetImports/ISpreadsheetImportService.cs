namespace PupBudgetPlanner.Application.SpreadsheetImports;

/// <summary>Bringing in the months a person kept in a spreadsheet (F-040), always their own.</summary>
public interface ISpreadsheetImportService
{
    /// <summary>The person's imports, the latest first.</summary>
    Task<IReadOnlyList<ImportItem>> ListAsync(Guid userId, CancellationToken cancellationToken);

    /// <summary>The template with the person's shown categories in it: a sheet for last year and one for this year.</summary>
    Task<byte[]> TemplateAsync(Guid userId, CancellationToken cancellationToken);

    /// <summary>What the file would bring in; nothing is saved.</summary>
    Task<ImportResult<ImportPreview>> PreviewAsync(Guid userId, Stream file, CancellationToken cancellationToken);

    /// <summary>Saves the file's months, creating the categories the choices ask for, all or nothing.</summary>
    Task<ImportResult<ImportItem>> ImportAsync(
        Guid userId,
        string fileName,
        Stream file,
        IReadOnlyList<CategoryChoice> choices,
        CancellationToken cancellationToken);

    /// <summary>Removes the import with its entries; false when the person has no such import.</summary>
    Task<bool> RemoveAsync(Guid userId, Guid importId, CancellationToken cancellationToken);
}
