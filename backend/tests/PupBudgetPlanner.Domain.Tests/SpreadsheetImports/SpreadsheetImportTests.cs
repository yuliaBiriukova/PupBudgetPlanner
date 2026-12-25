using PupBudgetPlanner.Domain.SpreadsheetImports;
using PupBudgetPlanner.Domain.Transactions;

namespace PupBudgetPlanner.Domain.Tests.SpreadsheetImports;

/// <summary>Months brought in from a spreadsheet (F-040).</summary>
public sealed class SpreadsheetImportTests
{
    private static readonly Guid UserId = Guid.CreateVersion7();
    private static readonly Guid Food = Guid.CreateVersion7();
    private static readonly DateTimeOffset Now = new(2026, 12, 23, 10, 0, 0, TimeSpan.Zero);

    private static SpreadsheetImport Import(params int[] years) =>
        SpreadsheetImport.Create(UserId, " Budget.xlsx ", years, Now);

    [Theory]
    [InlineData(2025, 1, 31)]
    [InlineData(2025, 2, 28)]
    [InlineData(2024, 2, 29)]
    [InlineData(2025, 4, 30)]
    public void An_entry_is_on_the_last_day_of_its_month(int year, int month, int day)
    {
        var import = Import(2024, 2025);

        import.Add(TransactionType.Expense, year, month, Food, "UAH", 9000);

        import.Entries.Should().ContainSingle().Which.Should().BeEquivalentTo(new
        {
            ImportId = import.Id,
            UserId,
            Date = new DateOnly(year, month, day),
            Type = TransactionType.Expense,
            CategoryId = Food,
            Currency = "UAH",
            Amount = 9000m,
        });
    }

    [Fact]
    public void Amounts_are_whole_units_and_each_year_is_there_once()
    {
        var import = Import(2026, 2025, 2026);

        import.Add(TransactionType.Income, 2026, 1, Food, "USD", 1500.5m);

        import.Entries.Single().Amount.Should().Be(1501);
        import.Years.Select(year => year.Year).Should().Equal(2025, 2026);
        import.Years.Should().OnlyContain(year => year.UserId == UserId && year.ImportId == import.Id);
        import.FileName.Should().Be("Budget.xlsx");
    }

    [Fact]
    public void Transfers_other_years_and_empty_amounts_are_refused()
    {
        var import = Import(2025);

        var transfer = () => import.Add(TransactionType.Transfer, 2025, 1, Food, "UAH", 1);
        var otherYear = () => import.Add(TransactionType.Expense, 2026, 1, Food, "UAH", 1);
        var nothing = () => import.Add(TransactionType.Expense, 2025, 1, Food, "UAH", 0.4m);

        transfer.Should().Throw<ArgumentException>();
        otherYear.Should().Throw<ArgumentException>();
        nothing.Should().Throw<ArgumentException>();
        import.Entries.Should().BeEmpty();
    }

    [Fact]
    public void A_long_file_name_is_cut_to_what_is_kept()
    {
        var import = SpreadsheetImport.Create(UserId, new string('a', 300), [2025], Now);

        import.FileName.Should().HaveLength(SpreadsheetImport.FileNameMaxLength);
    }
}
