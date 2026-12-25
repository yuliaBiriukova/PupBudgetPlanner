using PupBudgetPlanner.Application.SpreadsheetImports;
using PupBudgetPlanner.Domain.Categories;
using PupBudgetPlanner.Domain.SpreadsheetImports;
using PupBudgetPlanner.Domain.Transactions;

namespace PupBudgetPlanner.Application.Tests.SpreadsheetImports;

/// <summary>The file's categories against the person's, what is shown before saving and what is saved (F-040).</summary>
public sealed class ImportMatcherTests
{
    private static readonly Guid UserId = Guid.CreateVersion7();

    private readonly IReadOnlyList<CategoryGroup> groups = [.. DefaultCategories.CreateFor(UserId)];

    private static readonly TemplateContent File = Sheets.Content(
        Sheets.Year("2025",
            ["income", "SALARY", "USD", 1500, 1500],
            ["Income", "Gifts", "UAH", null, 3000],
            ["Daily living", "Oysters", "UAH", 900, null, 700],
            ["Daily living", "Oysters", "USD", 20]),
        Sheets.Year("2026", ["Hobbies", "Chess", "UAH", 100]));

    private Category Mine(string group, string name) =>
        groups.Single(mine => mine.Name == group).Categories.Single(category => category.Name == name);

    private (SpreadsheetImport Import, FamilySet Family, ImportProblem? Problem) Fill(params CategoryChoice[] choices)
    {
        var import = SpreadsheetImport.Create(UserId, "Budget.xlsx", File.Years, DateTimeOffset.UnixEpoch);
        var family = new FamilySet(UserId, [], groups);
        return (import, family, ImportMatcher.Fill(import, File, family, choices));
    }

    [Fact]
    public void Group_and_name_match_whatever_the_capitals_and_the_rest_is_asked_about_once()
    {
        var preview = ImportMatcher.Preview(File, groups, []);

        preview.Matched.Should().Be(2);
        preview.Missing.Should().Equal(
            new MissingCategory("Daily living", "Oysters", CategoryKind.Expense),
            new MissingCategory("Hobbies", "Chess", CategoryKind.Expense));
        preview.Entries.Should().Be(7);
    }

    [Fact]
    public void Each_months_sums_equal_the_rows_in_each_currency_the_hryvnia_first()
    {
        var years = ImportMatcher.Preview(File, groups, []).Years;

        years.Select(year => year.Year).Should().Equal(2025, 2026);
        years[0].Months.Should().BeEquivalentTo(
            [
                new PreviewMonth(1, [new("USD", 1500)], [new("UAH", 900), new("USD", 20)]),
                new PreviewMonth(2, [new("UAH", 3000), new("USD", 1500)], []),
                new PreviewMonth(3, [], [new("UAH", 700)]),
            ],
            options => options.WithStrictOrdering());
        years[0].Income.Should().Equal(new CurrencySum("UAH", 3000), new CurrencySum("USD", 3000));
        years[0].Expenses.Should().Equal(new CurrencySum("UAH", 1600), new CurrencySum("USD", 20));
    }

    [Fact]
    public void Only_the_files_months_with_entries_by_hand_are_pointed_out()
    {
        var preview = ImportMatcher.Preview(
            File, groups, [new(2026, 1, 34), new(2025, 2, 1), new(2025, 7, 5), new(2025, 1, 0)]);

        preview.ByHand.Should().Equal(new MonthByHand(2025, 2, 1), new MonthByHand(2026, 1, 34));
    }

    [Fact]
    public void A_hidden_category_matches_too()
    {
        Mine("Income", "Gifts").IsArchived = true;

        ImportMatcher.Preview(File, groups, []).Matched.Should().Be(2);
    }

    [Fact]
    public void The_chosen_category_gets_the_entries_and_only_the_asked_for_ones_are_created()
    {
        var groceries = groups.Single(group => group.Name == "Daily living").Categories.First();

        var (import, family, problem) = Fill(
            new CategoryChoice("daily living", "oysters", groceries.Id),
            new CategoryChoice("Hobbies", "Chess", null));

        problem.Should().BeNull();
        import.Entries.Should().HaveCount(7);
        import.Entries.Where(entry => entry.CategoryId == groceries.Id).Sum(entry => entry.Amount).Should().Be(1620);
        import.Entries.Where(entry => entry.CategoryId == Mine("Income", "Salary").Id)
            .Should().HaveCount(2).And.OnlyContain(entry => entry.Type == TransactionType.Income && entry.Currency == "USD");
        family.AddedGroups.Should().ContainSingle().Which.Should().BeEquivalentTo(
            new { Name = "Hobbies", Kind = CategoryKind.Expense, UserId });
        var chess = family.AddedCategories.Should().ContainSingle().Subject;
        chess.Name.Should().Be("Chess");
        import.Entries.Should().ContainSingle(entry => entry.CategoryId == chess.Id);
    }

    [Fact]
    public void A_category_in_two_currencies_is_created_once()
    {
        var (import, family, problem) = Fill(
            new CategoryChoice("Daily living", "Oysters", null), new CategoryChoice("Hobbies", "Chess", null));

        problem.Should().BeNull();
        family.AddedGroups.Should().ContainSingle();
        var oysters = family.AddedCategories.Should().ContainSingle(category => category.Name == "Oysters").Subject;
        import.Entries.Where(entry => entry.CategoryId == oysters.Id).Should().HaveCount(3);
    }

    [Fact]
    public void Nothing_goes_anywhere_without_a_choice_or_into_someone_elses_or_the_other_kind()
    {
        Fill().Problem.Should().Be(new ImportProblem(ImportProblemKind.NotMatched, Value: "Oysters"));
        Fill(new CategoryChoice("Daily living", "Oysters", Guid.CreateVersion7())).Problem
            .Should().Be(new ImportProblem(ImportProblemKind.WrongCategory, Value: "Oysters"));
        Fill(new CategoryChoice("Daily living", "Oysters", Mine("Income", "Salary").Id)).Problem
            .Should().Be(new ImportProblem(ImportProblemKind.WrongCategory, Value: "Oysters"));
    }

    [Fact]
    public void A_new_category_doesnt_go_into_a_hidden_group()
    {
        groups.Single(group => group.Name == "Daily living").IsArchived = true;

        Fill(new CategoryChoice("Daily living", "Oysters", null)).Problem
            .Should().Be(new ImportProblem(ImportProblemKind.HiddenGroup, Value: "Daily living"));
    }

    [Fact]
    public void The_familys_others_get_no_copies_of_new_categories()
    {
        var other = Guid.CreateVersion7();
        var family = new FamilySet(UserId, [other], [.. groups, .. DefaultCategories.CreateFor(other)]);
        var import = SpreadsheetImport.Create(UserId, "Budget.xlsx", File.Years, DateTimeOffset.UnixEpoch);

        ImportMatcher.Fill(import, File, family,
            [new("Daily living", "Oysters", null), new("Hobbies", "Chess", null)]).Should().BeNull();

        family.AddedGroups.Should().OnlyContain(group => group.UserId == UserId);
        family.AddedCategories.Should().HaveCount(2).And.OnlyContain(category => category.FamilyLink == null);
    }
}
