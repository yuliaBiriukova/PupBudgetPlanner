using System.Globalization;
using PupBudgetPlanner.Application.Accounts;
using PupBudgetPlanner.Domain;
using PupBudgetPlanner.Domain.Accounts;
using PupBudgetPlanner.Domain.Categories;

namespace PupBudgetPlanner.Application.SpreadsheetImports;

/// <summary>A category's row in a year's sheet: a whole amount above zero for each month that has one.</summary>
public sealed record TemplateRow(
    int Year, string Group, string Category, string Currency, IReadOnlyDictionary<int, decimal> Months);

/// <summary>The file's rows with amounts, and the cells left out.</summary>
public sealed record TemplateContent(IReadOnlyList<TemplateRow> Rows, IReadOnlyList<SkippedCell> Skipped)
{
    /// <summary>The years with an amount. A year's empty sheet isn't imported, so it can be later.</summary>
    public IReadOnlyList<int> Years => [.. Rows.Select(row => row.Year).Distinct().Order()];
}

/// <summary>
/// The template (F-040, Q-022): a sheet per year named by the year, a row per category and currency with a total for
/// each month. Pure: it gets the cells and today.
/// </summary>
public static class TemplateParser
{
    public const int FirstYear = 2000;
    private const int GroupColumn = 0;
    private const int CategoryColumn = 1;
    private const int CurrencyColumn = 2;
    private const int FirstMonthColumn = 3;

    /// <summary>The first row of every sheet.</summary>
    public static readonly IReadOnlyList<string> Header =
    [
        "Group", "Category", "Currency",
        "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
    ];

    public static ImportResult<TemplateContent> Parse(IReadOnlyList<WorkbookSheet> sheets, DateOnly today)
    {
        var rows = new List<TemplateRow>();
        var skipped = new List<SkippedCell>();
        var years = new HashSet<int>();
        foreach (var sheet in sheets)
        {
            // Other sheets are the person's own notes
            var name = sheet.Name.Trim();
            if (name.Length != 4 ||
                !int.TryParse(name, NumberStyles.None, CultureInfo.InvariantCulture, out var year))
            {
                continue;
            }

            if (year < FirstYear || year > today.Year)
            {
                return Refused(new ImportProblem(ImportProblemKind.WrongYear, name));
            }

            // "2025" and "2025 ": added together they would double the year
            if (!years.Add(year))
            {
                return Refused(new ImportProblem(ImportProblemKind.RepeatedYear, name));
            }

            if (Read(sheet, name, year, today, rows, skipped) is { } problem)
            {
                return Refused(problem);
            }
        }

        if (years.Count == 0)
        {
            return Refused(new ImportProblem(ImportProblemKind.NoYears));
        }

        if (rows.Count == 0 && skipped.Count > 0)
        {
            return Refused(new ImportProblem(ImportProblemKind.AllSkipped, Skipped: skipped[0]));
        }

        return rows.Count == 0
            ? Refused(new ImportProblem(ImportProblemKind.Empty))
            : new ImportResult<TemplateContent>(new TemplateContent(rows, skipped), null);
    }

    /// <summary>The template with the person's shown categories, in hryvnias until they write another currency.</summary>
    public static IReadOnlyList<WorkbookSheet> Template(IEnumerable<CategoryGroup> groups, IEnumerable<int> years)
    {
        var names = new CategorySet(Guid.Empty, groups).Groups
            .Where(group => !group.IsArchived)
            .SelectMany(group => group.Categories
                .Where(category => !category.IsArchived)
                .OrderBy(category => category.SortOrder)
                .Select(category => new[] { group.Name, category.Name, Currencies.Hryvnia }))
            .Prepend([.. Header])
            .Select((cells, index) => new WorkbookRow(
                index + 1,
                cells.Select((text, column) => (text, column))
                    .ToDictionary(cell => cell.column, cell => new WorkbookCell(cell.text))))
            .ToList();
        return [.. years.Select(year => new WorkbookSheet(year.ToString(CultureInfo.InvariantCulture), names))];
    }

    private static ImportProblem? Read(
        WorkbookSheet sheet,
        string name,
        int year,
        DateOnly today,
        List<TemplateRow> rows,
        List<SkippedCell> skipped)
    {
        var header = sheet.Rows.FirstOrDefault(row => row.Number == 1);
        for (var column = 0; column < Header.Count; column++)
        {
            if (!string.Equals(TextAt(header, column), Header[column], StringComparison.OrdinalIgnoreCase))
            {
                return new ImportProblem(ImportProblemKind.Header, name);
            }
        }

        var seen = new HashSet<(string, string)>();
        foreach (var row in sheet.Rows.Where(row => row.Number > 1).OrderBy(row => row.Number))
        {
            // The template lists every category: a row without amounts says nothing
            var cells = Enumerable.Range(1, 12)
                .Select(month => (Month: month, Cell: row.Cells.GetValueOrDefault(FirstMonthColumn + month - 1)))
                .Where(cell => cell.Cell is not null && !string.IsNullOrWhiteSpace(cell.Cell.Text))
                .Where(cell => cell.Cell!.Number is not { } number || Money.Whole(number) != 0)
                .ToList();
            if (cells.Count == 0)
            {
                continue;
            }

            var group = TextAt(row, GroupColumn);
            var category = TextAt(row, CategoryColumn);
            if (group.Length is 0 or > CategoryGroup.NameMaxLength ||
                category.Length is 0 or > Category.NameMaxLength)
            {
                return new ImportProblem(ImportProblemKind.Names, name, row.Number);
            }

            var currency = TextAt(row, CurrencyColumn).ToUpperInvariant();
            if (!Currencies.IsKnown(currency))
            {
                return new ImportProblem(
                    ImportProblemKind.Currency, name, row.Number, currency.Length == 0 ? null : currency);
            }

            if (!seen.Add((CategoryKey.Of(group, category), currency)))
            {
                return new ImportProblem(ImportProblemKind.Repeated, name, row.Number, category);
            }

            var months = new Dictionary<int, decimal>();
            foreach (var (month, cell) in cells)
            {
                if (SkipOf(cell!, year, month, today) is { } reason)
                {
                    skipped.Add(new SkippedCell(year, month, group, category, Short(cell!.Text), reason));
                    continue;
                }

                months[month] = Money.Whole(cell!.Number!.Value);
            }

            if (months.Count > 0)
            {
                rows.Add(new TemplateRow(year, group, category, currency, months));
            }
        }

        return null;
    }

    private static SkipReason? SkipOf(WorkbookCell cell, int year, int month, DateOnly today) => cell.Number switch
    {
        null => SkipReason.NotANumber,
        < 0 => SkipReason.Negative,
        > SaveAccountRequestValidator.MaxAmount => SkipReason.TooBig,
        _ when new DateOnly(year, month, 1) > today => SkipReason.NotYet,
        _ => null,
    };

    private static string TextAt(WorkbookRow? row, int column) =>
        row?.Cells.GetValueOrDefault(column)?.Text.Trim() ?? string.Empty;

    /// <summary>A long text in a cell is only named, not repeated whole.</summary>
    private static string Short(string text)
    {
        var trimmed = text.Trim();
        return trimmed.Length > 30 ? $"{trimmed[..29]}…" : trimmed;
    }

    private static ImportResult<TemplateContent> Refused(ImportProblem problem) => new(null, problem);
}

/// <summary>A category by its group's name and its own, capital letters ignored.</summary>
internal static class CategoryKey
{
    public static string Of(string group, string category) =>
        $"{group.Trim().ToUpperInvariant()}\n{category.Trim().ToUpperInvariant()}";
}
