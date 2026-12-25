using PupBudgetPlanner.Domain.Accounts;
using PupBudgetPlanner.Domain.Categories;
using PupBudgetPlanner.Domain.SpreadsheetImports;
using PupBudgetPlanner.Domain.Transactions;

namespace PupBudgetPlanner.Application.SpreadsheetImports;

/// <summary>
/// The file's categories against the person's (F-040): the same group and name match by themselves, hidden ones too; the
/// person chooses for the rest, and nothing is created without that.
/// </summary>
public static class ImportMatcher
{
    /// <summary>The default set's only group of incomes: a group the person doesn't have is one by this name only.</summary>
    private const string IncomeGroup = "Income";

    public static ImportPreview Preview(
        TemplateContent content, IReadOnlyList<CategoryGroup> groups, IReadOnlyList<MonthByHand> byHand)
    {
        var mine = MineOf(groups);
        var named = content.Rows
            .DistinctBy(row => CategoryKey.Of(row.Group, row.Category))
            .ToList();
        var missing = named
            .Where(row => !mine.ContainsKey(CategoryKey.Of(row.Group, row.Category)))
            .Select(row => new MissingCategory(row.Group, row.Category, KindOf(row.Group, groups)))
            .ToList();

        var years = content.Rows
            .GroupBy(row => row.Year)
            .OrderBy(year => year.Key)
            .Select(year => YearOf(year.Key, [.. year], groups))
            .ToList();
        var filled = content.Rows
            .SelectMany(row => row.Months.Keys.Select(month => (row.Year, month)))
            .ToHashSet();
        return new ImportPreview(
            years,
            content.Rows.Sum(row => row.Months.Count),
            named.Count - missing.Count,
            missing,
            content.Skipped,
            [.. byHand
                .Where(month => month.Transactions > 0 && filled.Contains((month.Year, month.Month)))
                .OrderBy(month => month.Year).ThenBy(month => month.Month)]);
    }

    /// <summary>
    /// Fills <paramref name="import"/> with the file's entries, adding the new categories to <paramref name="family"/>'s
    /// person (never the others). The problem, when a category has no place to go; then nothing is to be saved.
    /// </summary>
    public static ImportProblem? Fill(
        SpreadsheetImport import, TemplateContent content, FamilySet family, IReadOnlyList<CategoryChoice> choices)
    {
        var mine = MineOf(family.Mine.Groups);
        var chosen = choices
            .GroupBy(choice => CategoryKey.Of(choice.Group, choice.Category))
            .ToDictionary(same => same.Key, same => same.Last());
        // Before anything is created: a new "Income" group must not change what its other rows are
        var before = family.Mine.Groups;
        var kinds = content.Rows
            .Select(row => row.Group)
            .Distinct()
            .ToDictionary(group => group, group => KindOf(group, before));

        foreach (var row in content.Rows)
        {
            var key = CategoryKey.Of(row.Group, row.Category);
            var kind = kinds[row.Group];
            if (!mine.TryGetValue(key, out var category))
            {
                if (!chosen.TryGetValue(key, out var choice))
                {
                    return new ImportProblem(ImportProblemKind.NotMatched, Value: row.Category);
                }

                if (choice.CategoryId is { } id)
                {
                    category = family.Mine.FindCategory(id);
                    if (category is null || family.Mine.FindGroup(category.GroupId)!.Kind != kind)
                    {
                        return new ImportProblem(ImportProblemKind.WrongCategory, Value: row.Category);
                    }
                }
                else
                {
                    var (created, problem) = Create(family, row, kind);
                    if (created is null)
                    {
                        return problem;
                    }

                    category = created;
                }

                mine[key] = category;
            }

            var type = kind == CategoryKind.Income ? TransactionType.Income : TransactionType.Expense;
            foreach (var (month, amount) in row.Months)
            {
                import.Add(type, row.Year, month, category.Id, row.Currency, amount);
            }
        }

        return null;
    }

    private static (Category? Category, ImportProblem? Problem) Create(
        FamilySet family, TemplateRow row, CategoryKind kind)
    {
        var group = family.Mine.Groups.FirstOrDefault(group => Same(group.Name, row.Group))
            ?? family.AddGroup(kind, row.Group, null, forFamily: false).Group;
        if (group is null)
        {
            return (null, new ImportProblem(ImportProblemKind.WrongCategory, Value: row.Category));
        }

        var change = family.AddCategory(group.Id, row.Category, null, forFamily: false);
        return change.Outcome switch
        {
            CategoryOutcome.Done => (change.Category, null),
            CategoryOutcome.Hidden => (null, new ImportProblem(ImportProblemKind.HiddenGroup, Value: group.Name)),
            _ => (null, new ImportProblem(ImportProblemKind.WrongCategory, Value: row.Category)),
        };
    }

    private static Dictionary<string, Category> MineOf(IEnumerable<CategoryGroup> groups)
    {
        var mine = new Dictionary<string, Category>();
        foreach (var group in groups)
        {
            foreach (var category in group.Categories)
            {
                mine.TryAdd(CategoryKey.Of(group.Name, category.Name), category);
            }
        }

        return mine;
    }

    private static CategoryKind KindOf(string group, IReadOnlyList<CategoryGroup> groups) =>
        groups.FirstOrDefault(mine => Same(mine.Name, group))?.Kind
        ?? (Same(group, IncomeGroup) ? CategoryKind.Income : CategoryKind.Expense);

    private static bool Same(string one, string other) =>
        string.Equals(one.Trim(), other.Trim(), StringComparison.OrdinalIgnoreCase);

    private static PreviewYear YearOf(int year, IReadOnlyList<TemplateRow> rows, IReadOnlyList<CategoryGroup> groups)
    {
        var income = rows.Where(row => KindOf(row.Group, groups) == CategoryKind.Income).ToList();
        var expenses = rows.Where(row => KindOf(row.Group, groups) == CategoryKind.Expense).ToList();
        var last = rows.Max(row => row.Months.Keys.Max());
        return new PreviewYear(
            year,
            [.. Enumerable.Range(1, last).Select(month => new PreviewMonth(
                month, SumsOf(income, month), SumsOf(expenses, month)))],
            SumsOf(income, null),
            SumsOf(expenses, null));
    }

    private static List<CurrencySum> SumsOf(IEnumerable<TemplateRow> rows, int? month) =>
        [.. rows
            .Select(row => (
                row.Currency,
                Amount: month is { } one ? row.Months.GetValueOrDefault(one) : row.Months.Values.Sum()))
            .Where(row => row.Amount > 0)
            .GroupBy(row => row.Currency, row => row.Amount)
            .OrderBy(same => same.Key != Currencies.Hryvnia)
            .ThenBy(same => same.Key, StringComparer.Ordinal)
            .Select(same => new CurrencySum(same.Key, same.Sum()))];
}
