using PupBudgetPlanner.Domain.Transactions;

namespace PupBudgetPlanner.Domain.SpreadsheetImports;

/// <summary>
/// The months a person brought in from a spreadsheet at once (F-040, ADR 0048), removed as a whole. They count in the
/// reports only: balances, budgets, jars and taxes never read them.
/// </summary>
public sealed class SpreadsheetImport
{
    public const int FileNameMaxLength = 200;

    public Guid Id { get; init; }

    public Guid UserId { get; init; }

    /// <summary>The file's name as it was selected, so the person knows which one it was. The file isn't kept.</summary>
    public required string FileName { get; init; }

    public DateTimeOffset CreatedAt { get; init; }

    public ICollection<ImportedYear> Years { get; } = [];

    public ICollection<ImportedEntry> Entries { get; } = [];

    public static SpreadsheetImport Create(
        Guid userId, string fileName, IEnumerable<int> years, DateTimeOffset now)
    {
        var name = fileName.Trim();
        var import = new SpreadsheetImport
        {
            Id = Guid.CreateVersion7(now),
            UserId = userId,
            FileName = name.Length > FileNameMaxLength ? name[..FileNameMaxLength] : name,
            CreatedAt = now,
        };
        foreach (var year in years.Distinct().Order())
        {
            import.Years.Add(new ImportedYear { ImportId = import.Id, UserId = userId, Year = year });
        }

        return import;
    }

    /// <summary>A category's total of a month, on the month's last day (Q-021).</summary>
    public void Add(TransactionType type, int year, int month, Guid categoryId, string currency, decimal amount)
    {
        if (type is not (TransactionType.Income or TransactionType.Expense))
        {
            throw new ArgumentException("An imported entry is an income or an expense.", nameof(type));
        }

        if (Years.All(imported => imported.Year != year))
        {
            throw new ArgumentException($"{year} isn't one of the import's years.", nameof(year));
        }

        var whole = Money.Whole(amount);
        if (whole <= 0)
        {
            throw new ArgumentException("The amount must be more than zero.", nameof(amount));
        }

        Entries.Add(new ImportedEntry
        {
            Id = Guid.CreateVersion7(CreatedAt),
            ImportId = Id,
            UserId = UserId,
            Date = new DateOnly(year, month, DateTime.DaysInMonth(year, month)),
            Type = type,
            CategoryId = categoryId,
            Currency = currency,
            Amount = whole,
        });
    }
}

/// <summary>A year an import has; a person has each year once.</summary>
public sealed class ImportedYear
{
    public Guid ImportId { get; init; }

    public Guid UserId { get; init; }

    public int Year { get; init; }
}

/// <summary>One category's total of one month in one currency.</summary>
public sealed class ImportedEntry
{
    public Guid Id { get; init; }

    public Guid ImportId { get; init; }

    /// <summary>The import's person, kept here too so a report finds its entries without the import.</summary>
    public Guid UserId { get; init; }

    /// <summary>The month's last day.</summary>
    public DateOnly Date { get; init; }

    /// <summary>An income or an expense, never a transfer.</summary>
    public TransactionType Type { get; init; }

    public Guid CategoryId { get; init; }

    public required string Currency { get; init; }

    /// <summary>Whole units of the currency (<see cref="Money"/>), above zero.</summary>
    public decimal Amount { get; init; }
}
