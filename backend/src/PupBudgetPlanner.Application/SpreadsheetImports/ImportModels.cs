using PupBudgetPlanner.Domain.Categories;

namespace PupBudgetPlanner.Application.SpreadsheetImports;

/// <summary>Why a file can't be imported (F-040). The page says it in words.</summary>
public enum ImportProblemKind
{
    /// <summary>It isn't an <c>.xlsx</c> workbook, or it is damaged.</summary>
    NotExcel,

    /// <summary>It is over the limits (ADR 0049).</summary>
    TooBig,

    /// <summary>No sheet is named by a year.</summary>
    NoYears,

    /// <summary>A sheet is named by a year that hasn't started or is before 2000.</summary>
    WrongYear,

    /// <summary>Two sheets are named by the same year.</summary>
    RepeatedYear,

    /// <summary>A sheet's first row isn't the template's.</summary>
    Header,

    /// <summary>A row with amounts has no group or no category, or a name that is too long.</summary>
    Names,

    /// <summary>A row's currency isn't one the app knows.</summary>
    Currency,

    /// <summary>A sheet has the same category in the same currency twice.</summary>
    Repeated,

    /// <summary>No sheet has an amount.</summary>
    Empty,

    /// <summary>It has amounts, but none can be imported; the first of them says why.</summary>
    AllSkipped,

    /// <summary>Some of its years are imported already.</summary>
    AlreadyImported,

    /// <summary>A category the person doesn't have was left without a choice.</summary>
    NotMatched,

    /// <summary>The chosen category isn't one of the person's of that kind, or their categories changed meanwhile.</summary>
    WrongCategory,

    /// <summary>A new category was to go into a hidden group.</summary>
    HiddenGroup,
}

/// <summary>What is wrong, and where: the sheet, its row as Excel numbers it, the value found, the years, a cell.</summary>
public sealed record ImportProblem(
    ImportProblemKind Kind,
    string? Sheet = null,
    int? Row = null,
    string? Value = null,
    IReadOnlyList<int>? Years = null,
    SkippedCell? Skipped = null);

/// <summary>Why a cell isn't imported, though the rest of the file is.</summary>
public enum SkipReason
{
    NotANumber,
    Negative,
    TooBig,

    /// <summary>Its month hasn't started.</summary>
    NotYet,
}

public sealed record SkippedCell(
    int Year, int Month, string Group, string Category, string Value, SkipReason Reason);

public sealed record CurrencySum(string Currency, decimal Amount);

/// <summary>A month's sums, each currency on its own, the hryvnia first.</summary>
public sealed record PreviewMonth(
    int Month, IReadOnlyList<CurrencySum> Income, IReadOnlyList<CurrencySum> Expenses);

/// <summary>A year from January to its last month with an amount, and its sums.</summary>
public sealed record PreviewYear(
    int Year,
    IReadOnlyList<PreviewMonth> Months,
    IReadOnlyList<CurrencySum> Income,
    IReadOnlyList<CurrencySum> Expenses);

/// <summary>A category of the file the person doesn't have.</summary>
public sealed record MissingCategory(string Group, string Category, CategoryKind Kind);

/// <summary>A month of the file that already has incomes or expenses added by hand.</summary>
public sealed record MonthByHand(int Year, int Month, int Transactions);

/// <summary>What an import of the file would do, before anything is saved.</summary>
public sealed record ImportPreview(
    IReadOnlyList<PreviewYear> Years,
    int Entries,
    int Matched,
    IReadOnlyList<MissingCategory> Missing,
    IReadOnlyList<SkippedCell> Skipped,
    IReadOnlyList<MonthByHand> ByHand);

/// <summary>Where a missing category goes: one of the person's, or a new one of its name when there is no id.</summary>
public sealed record CategoryChoice(string Group, string Category, Guid? CategoryId);

/// <summary>An import the person has.</summary>
public sealed record ImportItem(
    Guid Id, string FileName, IReadOnlyList<int> Years, int Entries, DateTimeOffset CreatedAt);

/// <summary>Either the value or why there is none.</summary>
public sealed record ImportResult<T>(T? Value, ImportProblem? Problem)
    where T : class;
