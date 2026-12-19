using FluentValidation;
using PupBudgetPlanner.Application.Accounts;
using PupBudgetPlanner.Application.Budgets;
using PupBudgetPlanner.Domain;
using PupBudgetPlanner.Domain.Taxes;

namespace PupBudgetPlanner.Application.Taxes;

/// <summary>A tax's name, a percentage above zero up to 100 or a whole sum above zero, and a due day of 1–31.</summary>
public sealed class SaveTaxRequestValidator : AbstractValidator<SaveTaxRequest>
{
    public SaveTaxRequestValidator()
    {
        RuleFor(r => r.Name).Cascade(CascadeMode.Stop)
            .Must(name => !string.IsNullOrWhiteSpace(name)).WithMessage("Name the tax.")
            .Must(name => name.Trim().Length <= Tax.NameMaxLength)
            .WithMessage($"Use at most {Tax.NameMaxLength} characters.");
        RuleFor(r => r.Kind).IsInEnum();
        RuleFor(r => r.Paid).IsInEnum();
        RuleFor(r => r.Value)
            .Must(value => value > 0 && value <= 100).WithMessage("Type a percentage above 0, up to 100.")
            .When(r => r.Kind == TaxKind.Percent);
        RuleFor(r => r.Value)
            .Must(value => Money.Whole(value) > 0 && Money.Whole(value) <= SaveAccountRequestValidator.MaxAmount)
            .WithMessage("Type a sum above 0.")
            .When(r => r.Kind == TaxKind.Fixed);
        RuleFor(r => r.Due!.Day).InclusiveBetween(1, 31).WithMessage("Type a day from 1 to 31.")
            .OverridePropertyName("due.day").When(r => r.Due is not null);
        RuleFor(r => r.Due!.MonthsAfter).InclusiveBetween(1, TaxDue.MaxMonthsAfter)
            .OverridePropertyName("due.monthsAfter").When(r => r.Due is not null);
    }
}

/// <summary>The month written <c>yyyy-MM</c>; amounts at least zero.</summary>
public sealed class MonthTaxRequestValidator : AbstractValidator<MonthTaxRequest>
{
    public MonthTaxRequestValidator()
    {
        RuleFor(r => r.Month).Must(month => BudgetMonths.Parse(month) is not null)
            .WithMessage("Write the month as yyyy-MM, e.g. 2026-12.");
        RuleFor(r => r.Expected!.Value).GreaterThanOrEqualTo(0).OverridePropertyName(nameof(MonthTaxRequest.Expected))
            .When(r => r.Expected is not null);
        RuleFor(r => r.ByHand!.Value).GreaterThanOrEqualTo(0).OverridePropertyName(nameof(MonthTaxRequest.ByHand))
            .When(r => r.ByHand is not null);
    }
}
