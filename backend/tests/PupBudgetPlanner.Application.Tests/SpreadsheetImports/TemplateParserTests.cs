using PupBudgetPlanner.Application.SpreadsheetImports;
using PupBudgetPlanner.Domain.Categories;

namespace PupBudgetPlanner.Application.Tests.SpreadsheetImports;

/// <summary>What a workbook in the template's shape says, and why another one is refused (F-040).</summary>
public sealed class TemplateParserTests
{
    private static ImportProblem? ProblemOf(params WorkbookSheet[] sheets) =>
        TemplateParser.Parse(sheets, Sheets.Today).Problem;

    [Fact]
    public void Each_filled_cell_is_a_months_total_in_whole_units()
    {
        var content = Sheets.Content(Sheets.Year("2025",
            ["Daily living", "Food", "UAH", 9000, null, 8500.5, 0],
            ["Income", "Salary", "usd", 1500]));

        content.Rows.Should().HaveCount(2);
        content.Rows[0].Should().BeEquivalentTo(new { Year = 2025, Group = "Daily living", Category = "Food", Currency = "UAH" });
        content.Rows[0].Months.Should().Equal(new Dictionary<int, decimal> { [1] = 9000, [3] = 8501 });
        content.Rows[1].Currency.Should().Be("USD");
        content.Skipped.Should().BeEmpty();
    }

    [Fact]
    public void Rows_without_amounts_say_nothing_even_when_unfinished()
    {
        var content = Sheets.Content(Sheets.Year("2025",
            ["Daily living", "Food", "UAH", 100],
            ["Health", "Doctor", "UAH"],
            ["Health", null, "???", 0],
            []));

        content.Rows.Should().ContainSingle().Which.Category.Should().Be("Food");
    }

    [Fact]
    public void Other_sheets_are_left_alone_and_an_empty_year_is_not_imported()
    {
        var content = Sheets.Content(
            new WorkbookSheet("Notes", [Sheets.Row(1, "anything")]),
            Sheets.Year(" 2025 ", ["Daily living", "Food", "UAH", 100]),
            Sheets.Year("2026", ["Daily living", "Food", "UAH"]));

        content.Years.Should().Equal(2025);
    }

    [Fact]
    public void Cells_that_arent_amounts_are_skipped_and_named()
    {
        var content = Sheets.Content(Sheets.Year("2026",
            ["Daily living", "Clothing", "UAH", 100, "?", -5, 1e20, "=B2*2"]));

        content.Rows.Single().Months.Keys.Should().Equal(1);
        content.Skipped.Should().Equal(
            new SkippedCell(2026, 2, "Daily living", "Clothing", "?", SkipReason.NotANumber),
            new SkippedCell(2026, 3, "Daily living", "Clothing", "-5", SkipReason.Negative),
            new SkippedCell(2026, 4, "Daily living", "Clothing", "1E+20", SkipReason.TooBig),
            new SkippedCell(2026, 5, "Daily living", "Clothing", "=B2*2", SkipReason.NotANumber));
    }

    [Fact]
    public void A_month_that_hasnt_started_is_skipped_and_this_month_counts()
    {
        var sheet = Sheets.Year("2026", ["Daily living", "Food", "UAH", 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]);

        var content = TemplateParser.Parse([sheet], new DateOnly(2026, 11, 1)).Value!;

        content.Rows.Single().Months.Keys.Max().Should().Be(11);
        content.Skipped.Should().ContainSingle().Which.Should().BeEquivalentTo(
            new { Month = 12, Reason = SkipReason.NotYet });
    }

    [Fact]
    public void The_same_category_can_be_in_two_currencies_but_not_twice_in_one()
    {
        Sheets.Content(Sheets.Year("2025",
            ["Home", "Rent", "UAH", 1], ["Home", "Rent", "USD", 1])).Rows.Should().HaveCount(2);

        ProblemOf(Sheets.Year("2025", ["Home", "Rent", "UAH", 1], ["home", "RENT", "UAH", 2]))
            .Should().Be(new ImportProblem(ImportProblemKind.Repeated, "2025", 3, "RENT"));
    }

    [Fact]
    public void A_file_in_another_shape_says_what_is_wrong_and_where()
    {
        ProblemOf(new WorkbookSheet("Sheet1", [])).Should().Be(new ImportProblem(ImportProblemKind.NoYears));
        ProblemOf(new WorkbookSheet("2025", [])).Should().Be(new ImportProblem(ImportProblemKind.Header, "2025"));
        ProblemOf(new WorkbookSheet("2025", [Sheets.Row(1, "Group", "Category", "Jan")]))
            .Should().Be(new ImportProblem(ImportProblemKind.Header, "2025"));
        ProblemOf(Sheets.Year("2027")).Should().Be(new ImportProblem(ImportProblemKind.WrongYear, "2027"));
        ProblemOf(Sheets.Year("1999")).Should().Be(new ImportProblem(ImportProblemKind.WrongYear, "1999"));
        ProblemOf(Sheets.Year("2025")).Should().Be(new ImportProblem(ImportProblemKind.Empty));
        ProblemOf(Sheets.Year("2025", ["Home", null, "UAH", 1]))
            .Should().Be(new ImportProblem(ImportProblemKind.Names, "2025", 2));
        ProblemOf(Sheets.Year("2025", ["Home", new string('a', 51), "UAH", 1]))
            .Should().Be(new ImportProblem(ImportProblemKind.Names, "2025", 2));
        ProblemOf(Sheets.Year("2025", ["Home", "Rent", "XXX", 1]))
            .Should().Be(new ImportProblem(ImportProblemKind.Currency, "2025", 2, "XXX"));
        ProblemOf(Sheets.Year("2025", ["Home", "Rent", null, 1]))
            .Should().Be(new ImportProblem(ImportProblemKind.Currency, "2025", 2));
    }

    [Fact]
    public void The_template_lists_the_shown_categories_and_can_be_filled_in()
    {
        var groups = DefaultCategories.CreateFor(Guid.CreateVersion7());
        var lastGroup = groups[^1].Name;
        var hidden = groups[^1].Categories.First();
        hidden.IsArchived = true;

        var sheets = TemplateParser.Template(groups, [2025, 2026]);

        sheets.Select(sheet => sheet.Name).Should().Equal("2025", "2026");
        var rows = sheets[0].Rows;
        rows.Should().HaveCount(groups.Sum(group => group.Categories.Count));
        rows[0].Cells.Values.Select(cell => cell.Text).Should().Equal(TemplateParser.Header);
        rows[1].Cells.Values.Select(cell => cell.Text).Should().Equal("Income", "Salary", "UAH");
        rows.Should().NotContain(row => row.Cells[1].Text == hidden.Name && row.Cells[0].Text == lastGroup);
        ProblemOf([.. sheets]).Should().Be(new ImportProblem(ImportProblemKind.Empty));
    }

    [Fact]
    public void A_year_in_two_sheets_is_refused() =>
        TemplateParser.Parse(
            [Sheets.Year("2025", ["Income", "Salary", "UAH", 1]), Sheets.Year("2025 ", ["Income", "Salary", "UAH", 1])],
            Sheets.Today).Problem.Should().Be(new ImportProblem(ImportProblemKind.RepeatedYear, "2025"));

    [Fact]
    public void Amounts_that_are_all_skipped_say_why_and_arent_called_empty()
    {
        var problem = TemplateParser.Parse([Sheets.Year("2025", ["Income", "Salary", "UAH", "9 000"])], Sheets.Today).Problem!;

        problem.Kind.Should().Be(ImportProblemKind.AllSkipped);
        problem.Skipped.Should().Be(new SkippedCell(2025, 1, "Income", "Salary", "9 000", SkipReason.NotANumber));
    }
}
