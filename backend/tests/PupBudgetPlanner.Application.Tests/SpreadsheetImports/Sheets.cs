using System.Globalization;
using PupBudgetPlanner.Application.SpreadsheetImports;

namespace PupBudgetPlanner.Application.Tests.SpreadsheetImports;

/// <summary>Made-up sheets in the template's shape.</summary>
internal static class Sheets
{
    public static readonly DateOnly Today = new(2026, 12, 23);

    /// <summary>A year's sheet; a row is its group, category, currency and months, a number or a text each.</summary>
    public static WorkbookSheet Year(string name, params object?[][] rows) =>
        new(name, [.. rows.Prepend([.. TemplateParser.Header]).Select((cells, index) => Row(index + 1, cells))]);

    public static WorkbookRow Row(int number, params object?[] cells) => new(
        number,
        cells.Select((value, column) => (value, column))
            .Where(cell => cell.value is not null)
            .ToDictionary(cell => cell.column, cell => cell.value switch
            {
                string text => new WorkbookCell(text),
                IConvertible number => new WorkbookCell(
                    number.ToString(CultureInfo.InvariantCulture), number.ToDecimal(CultureInfo.InvariantCulture)),
                _ => throw new ArgumentException("A text or a number."),
            }));

    public static TemplateContent Content(params WorkbookSheet[] sheets) =>
        TemplateParser.Parse(sheets, Today).Value ?? throw new InvalidOperationException("The sheets are refused.");
}
