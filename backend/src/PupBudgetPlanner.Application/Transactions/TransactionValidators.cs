using FluentValidation;
using PupBudgetPlanner.Application.Accounts;
using PupBudgetPlanner.Application.ExchangeRates;
using PupBudgetPlanner.Domain;
using PupBudgetPlanner.Domain.Transactions;

namespace PupBudgetPlanner.Application.Transactions;

/// <summary>
/// The form's rules (F-018, transfers F-019). Whether the accounts and the category are the person's, and whether a
/// transfer is between two currencies (then it needs what the To account got), is checked when saving: that needs the
/// database.
/// </summary>
public sealed class SaveTransactionRequestValidator : AbstractValidator<SaveTransactionRequest>
{
    public SaveTransactionRequestValidator(TimeProvider clock)
    {
        RuleFor(r => r.Type).IsInEnum().WithMessage("Select expense, income or transfer.");

        // No planned payments: the calendar stops at today, Kyiv's (owner, 2026-11-01)
        RuleFor(r => r.Date)
            .Must(date => date <= Kyiv.Today(clock)).WithMessage("Select today or a day before it.");

        RuleFor(r => r.AccountId).NotEmpty().WithMessage("Select an account.");
        RuleFor(r => r.CategoryId).Must(Picked).WithMessage("Select a category.")
            .When(r => r.Type != TransactionType.Transfer);

        // A transfer moves money between two of the person's accounts: no category, and the To account another one
        When(r => r.Type == TransactionType.Transfer, () =>
        {
            RuleFor(r => r.CategoryId).Null().WithMessage("A transfer has no category.");
            RuleFor(r => r.ToAccountId).Cascade(CascadeMode.Stop)
                .Must(Picked).WithMessage("Select the account the money goes to.")
                .Must((r, to) => to != r.AccountId).WithMessage("Select another account to move the money to.");
            RuleFor(r => r.ToAmount!.Value).Cascade(CascadeMode.Stop)
                .Must(amount => Money.Whole(amount) > 0).WithMessage("The amount must be more than zero.")
                .Must(amount => Money.Whole(amount) <= SaveAccountRequestValidator.MaxAmount)
                .WithMessage("The amount is too big.")
                .OverridePropertyName(nameof(SaveTransactionRequest.ToAmount))
                .When(r => r.ToAmount is not null);
        }).Otherwise(() =>
        {
            RuleFor(r => r.ToAccountId).Null().WithMessage("Only a transfer goes to another account.");
            RuleFor(r => r.ToAmount).Null().WithMessage("Only a transfer goes to another account.");
        });

        // Cents are rounded when it is saved (Money.Whole), so it is above zero once rounded
        RuleFor(r => r.Amount).Cascade(CascadeMode.Stop)
            .Must(amount => Money.Whole(amount) > 0).WithMessage("The amount must be more than zero.")
            .Must(amount => Money.Whole(amount) <= SaveAccountRequestValidator.MaxAmount)
            .WithMessage("The amount is too big.");

        // I-049: only an income raises a month's budget
        RuleFor(r => r.AddedTo).IsInEnum().WithMessage("Select whose budget it goes to.");
        RuleFor(r => r.AddedTo).Null().WithMessage("Only an income is added to the month's budget.")
            .When(r => r.Type != TransactionType.Income);

        // I-053: only an expense is left out of the budget
        RuleFor(r => r.NotCounted).Equal(false).WithMessage("Only an expense is left out of the budget.")
            .When(r => r.Type != TransactionType.Expense);

        // F-039: only an expense pays taxes from the Taxes jar
        RuleFor(r => r.TaxQuarter).Null().WithMessage("Only an expense is paid from the tax reserve.")
            .When(r => r.Type != TransactionType.Expense);

        RuleFor(r => r.Note)
            .Must(note => note is null || note.Trim().Length <= Transaction.NoteMaxLength)
            .WithMessage($"Use at most {Transaction.NoteMaxLength} characters.");
    }

    /// <summary>A nullable id is picked when it is there and not the empty one.</summary>
    private static bool Picked(Guid? id) => id is { } value && value != Guid.Empty;
}
