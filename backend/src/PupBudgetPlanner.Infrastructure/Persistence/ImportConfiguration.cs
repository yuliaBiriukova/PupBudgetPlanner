using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PupBudgetPlanner.Domain.Accounts;
using PupBudgetPlanner.Domain.Categories;
using PupBudgetPlanner.Domain.SpreadsheetImports;
using PupBudgetPlanner.Domain.Transactions;
using PupBudgetPlanner.Infrastructure.Identity;

namespace PupBudgetPlanner.Infrastructure.Persistence;

/// <summary>An import goes with its person, its years and entries with it (F-040, ADR 0048).</summary>
internal sealed class SpreadsheetImportConfiguration : IEntityTypeConfiguration<SpreadsheetImport>
{
    public void Configure(EntityTypeBuilder<SpreadsheetImport> builder)
    {
        builder.Property(import => import.FileName).HasMaxLength(SpreadsheetImport.FileNameMaxLength);
        builder.HasOne<AppUser>().WithMany().HasForeignKey(import => import.UserId).OnDelete(DeleteBehavior.Cascade);
        builder.HasMany(import => import.Years).WithOne().HasForeignKey(year => year.ImportId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.HasMany(import => import.Entries).WithOne().HasForeignKey(entry => entry.ImportId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.HasIndex(import => import.UserId);
    }
}

internal sealed class ImportedYearConfiguration : IEntityTypeConfiguration<ImportedYear>
{
    /// <summary>A person has a year once, also when two imports are saved at the same moment.</summary>
    internal const string OncePerPerson = "ix_imported_years_user_id_year";

    public void Configure(EntityTypeBuilder<ImportedYear> builder)
    {
        builder.HasKey(year => new { year.ImportId, year.Year });
        builder.HasIndex(year => new { year.UserId, year.Year }).IsUnique().HasDatabaseName(OncePerPerson);
    }
}

internal sealed class ImportedEntryConfiguration : IEntityTypeConfiguration<ImportedEntry>
{
    internal const string IncomeOrExpense = "ck_imported_entries_income_or_expense";

    public void Configure(EntityTypeBuilder<ImportedEntry> builder)
    {
        builder.ToTable(table => table.HasCheckConstraint(
            IncomeOrExpense, $"type IN ('{nameof(TransactionType.Income)}', '{nameof(TransactionType.Expense)}')"));
        builder.Property(entry => entry.Type).HasConversion<string>().HasMaxLength(20);
        builder.Property(entry => entry.Currency).HasMaxLength(Currencies.CodeLength);
        builder.Property(entry => entry.Amount).HasPrecision(18, 2);

        // Like a transaction's: the category stays while an entry uses it, and all go at once with the person
        builder.HasOne<Category>().WithMany().HasForeignKey(entry => entry.CategoryId)
            .OnDelete(DeleteBehavior.NoAction);

        builder.HasIndex(entry => new { entry.UserId, entry.Date });
        builder.HasIndex(entry => entry.CategoryId);
    }
}
