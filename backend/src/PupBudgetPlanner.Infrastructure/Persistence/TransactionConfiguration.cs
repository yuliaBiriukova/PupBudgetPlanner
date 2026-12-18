using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PupBudgetPlanner.Domain.Accounts;
using PupBudgetPlanner.Domain.Categories;
using PupBudgetPlanner.Domain.Transactions;
using PupBudgetPlanner.Infrastructure.Identity;

namespace PupBudgetPlanner.Infrastructure.Persistence;

internal sealed class TransactionConfiguration : IEntityTypeConfiguration<Transaction>
{
    /// <summary>Longest <see cref="TransactionType"/> name, stored as text (ARCHITECTURE.md "Enums").</summary>
    private const int TypeMaxLength = 20;

    /// <summary>
    /// A transfer has its To account and amount and no category; an expense or an income a category and no To (F-019).
    /// The domain keeps to it; the database makes sure.
    /// </summary>
    internal const string TransferShape = "ck_transactions_transfer_shape";

    /// <summary>Only an income raises a month's budget (I-049).</summary>
    internal const string AddedToIncome = "ck_transactions_added_to_income";

    internal const string NotCountedExpense = "ck_transactions_not_counted_expense";

    /// <summary>Only an expense pays taxes from the reserve (F-039).</summary>
    internal const string TaxQuarterExpense = "ck_transactions_tax_quarter_expense";

    /// <summary>Longest <see cref="AddedToBudget"/> name, stored as text.</summary>
    private const int AddedToMaxLength = 10;

    public void Configure(EntityTypeBuilder<Transaction> builder)
    {
        builder.ToTable(table => table.HasCheckConstraint(
            TransferShape,
            $"""
            (type = '{nameof(TransactionType.Transfer)}' AND to_account_id IS NOT NULL AND to_amount IS NOT NULL
                AND category_id IS NULL AND to_account_id <> account_id)
            OR (type <> '{nameof(TransactionType.Transfer)}' AND to_account_id IS NULL AND to_amount IS NULL
                AND category_id IS NOT NULL)
            """));
        builder.ToTable(table => table.HasCheckConstraint(
            AddedToIncome, $"added_to IS NULL OR type = '{nameof(TransactionType.Income)}'"));
        // I-053: only an expense is left out of the budget
        builder.ToTable(table => table.HasCheckConstraint(
            NotCountedExpense, $"NOT not_counted OR type = '{nameof(TransactionType.Expense)}'"));
        // F-039: only an expense pays taxes from the reserve
        builder.ToTable(table => table.HasCheckConstraint(
            TaxQuarterExpense, $"tax_quarter IS NULL OR type = '{nameof(TransactionType.Expense)}'"));

        builder.Property(transaction => transaction.Type).HasConversion<string>().HasMaxLength(TypeMaxLength);
        builder.Property(transaction => transaction.Amount).HasPrecision(18, 2);
        builder.Property(transaction => transaction.ToAmount).HasPrecision(18, 2);
        builder.Property(transaction => transaction.Note).HasMaxLength(Transaction.NoteMaxLength);
        builder.Property(transaction => transaction.AddedTo).HasConversion<string>().HasMaxLength(AddedToMaxLength);
        builder.Ignore(transaction => transaction.Movement);

        // A person's transactions go with their account
        builder.HasOne<AppUser>().WithMany().HasForeignKey(transaction => transaction.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        // An account or a category stays while a transaction uses it: only an account without transactions (a
        // transfer's To counts too) can be deleted (I-011). No action: deleting the person removes them all at once
        builder.HasOne<Account>().WithMany().HasForeignKey(transaction => transaction.AccountId)
            .OnDelete(DeleteBehavior.NoAction);
        builder.HasOne<Account>().WithMany().HasForeignKey(transaction => transaction.ToAccountId)
            .OnDelete(DeleteBehavior.NoAction);
        builder.HasOne<Category>().WithMany().HasForeignKey(transaction => transaction.CategoryId)
            .OnDelete(DeleteBehavior.NoAction);

        // The latest first (the Transactions page), and each account's or category's own
        builder.HasIndex(transaction => new { transaction.UserId, transaction.Date });
        builder.HasIndex(transaction => transaction.AccountId);
        builder.HasIndex(transaction => transaction.ToAccountId);
        builder.HasIndex(transaction => transaction.CategoryId);
    }
}
