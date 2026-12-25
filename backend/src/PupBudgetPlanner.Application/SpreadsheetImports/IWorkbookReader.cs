namespace PupBudgetPlanner.Application.SpreadsheetImports;

/// <summary>A cell as the file has it: its text, and its number when it is one.</summary>
public sealed record WorkbookCell(string Text, decimal? Number = null);

/// <summary>A row by Excel's number (from 1), with its filled cells by column (from 0).</summary>
public sealed record WorkbookRow(int Number, IReadOnlyDictionary<int, WorkbookCell> Cells);

public sealed record WorkbookSheet(string Name, IReadOnlyList<WorkbookRow> Rows);

/// <summary>Reads and writes <c>.xlsx</c> files (ADR 0049); what their cells mean is <see cref="TemplateParser"/>'s.</summary>
public interface IWorkbookReader
{
    /// <summary>The sheets, or <see cref="ImportProblemKind.NotExcel"/> or <see cref="ImportProblemKind.TooBig"/>.</summary>
    Task<ImportResult<IReadOnlyList<WorkbookSheet>>> ReadAsync(Stream file, CancellationToken cancellationToken);

    /// <summary>A workbook with these sheets, the first row of each in bold and kept in view.</summary>
    byte[] Write(IReadOnlyList<WorkbookSheet> sheets);
}
