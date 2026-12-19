using System.Security.Claims;
using System.Text.Json;
using FluentValidation;
using Microsoft.AspNetCore.Mvc;
using PupBudgetPlanner.Application.Budgets;

namespace PupBudgetPlanner.Api.Controllers;

/// <summary>
/// The signed-in person's monthly budget (F-033): a month's total, group and category budgets with what was spent, and
/// their changes. Personal: no <c>who</c>. The page checks the amounts first and says it in its own words; these texts
/// are for anyone else calling the API.
/// </summary>
[ApiController]
[Route("api/budget")]
public sealed class BudgetController(IBudgetService budgets, IValidator<BudgetMonthQuery> monthValidator)
    : ControllerBase
{
    private Guid UserId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    /// <summary><paramref name="month"/> written <c>yyyy-MM</c>, from 2000 to next month.</summary>
    [HttpGet]
    [ProducesResponseType<MonthBudget>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<MonthBudget>> Month([FromQuery] string? month, CancellationToken cancellationToken)
    {
        if (!ValidQuery(month))
        {
            return ValidationProblem(ModelState);
        }

        return Ok(await budgets.MonthAsync(UserId, BudgetMonths.Parse(month)!.Value, cancellationToken));
    }

    /// <summary>
    /// Deletes the plan of <paramref name="month"/> (<c>yyyy-MM</c>): its total and every group and category budget.
    /// The month is then not planned, as if never started; transactions stay.
    /// </summary>
    [HttpDelete]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete([FromQuery] string? month, CancellationToken cancellationToken)
    {
        if (!ValidQuery(month))
        {
            return ValidationProblem(ModelState);
        }

        return Changed(await budgets.DeleteAsync(UserId, BudgetMonths.Parse(month)!.Value, cancellationToken));
    }

    private bool ValidQuery(string? month)
    {
        foreach (var error in monthValidator.Validate(new BudgetMonthQuery(month)).Errors)
        {
            ModelState.AddModelError(JsonNamingPolicy.CamelCase.ConvertName(error.PropertyName), error.ErrorMessage);
        }

        return ModelState.IsValid;
    }

    /// <summary>
    /// Plans a month not planned yet: a copy of the last planned one, or empty with its budget, what the person expects
    /// to earn (I-044). Refused when the month to copy has no budget.
    /// </summary>
    [HttpPost("start")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Start(StartMonthRequest request, CancellationToken cancellationToken) =>
        Changed(await budgets.StartAsync(
            UserId, MonthOf(request.Month), request.CopyLast, request.Total, request.Currency, cancellationToken));

    /// <summary>
    /// The month's budget (its total), in the given currency (none: the report currency, I-042). Refused without an
    /// amount, since every planned month has its budget (I-044). Lower than what is planned in it is kept: the page warns
    /// (I-050).
    /// </summary>
    [HttpPut("total")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> SetTotal(SetBudgetRequest request, CancellationToken cancellationToken) =>
        Changed(await budgets.SetTotalAsync(
            UserId, MonthOf(request.Month), request.Amount, request.Currency, cancellationToken));

    /// <summary>
    /// An expense group's own budget, in the given currency (none: the report currency, I-042); kept also when
    /// its categories or the total don't fit (I-050).
    /// </summary>
    [HttpPut("groups/{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> SetGroup(Guid id, SetBudgetRequest request, CancellationToken cancellationToken) =>
        Changed(await budgets.SetGroupAsync(
            UserId, MonthOf(request.Month), id, request.Amount, request.Currency, cancellationToken));

    /// <summary>
    /// An expense category's budget, in the given currency (none: the report currency, I-041); kept also when its group
    /// or the total doesn't hold it (I-050).
    /// </summary>
    [HttpPut("categories/{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> SetCategory(
        Guid id, SetBudgetRequest request, CancellationToken cancellationToken) =>
        Changed(await budgets.SetCategoryAsync(
            UserId, MonthOf(request.Month), id, request.Amount, request.Currency, cancellationToken));

    /// <summary>
    /// What the month plans to set aside into an open jar in its currency (F-034); no amount takes it out of the plan.
    /// Kept also when the groups and jars take more than the total (I-050).
    /// </summary>
    [HttpPut("jars/{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> SetJar(Guid id, SetBudgetRequest request, CancellationToken cancellationToken) =>
        Changed(await budgets.SetJarAsync(UserId, MonthOf(request.Month), id, request.Amount, cancellationToken));

    /// <summary>The validators have checked the month already.</summary>
    private static DateOnly MonthOf(string month) => BudgetMonths.Parse(month)!.Value;

    private IActionResult Changed(BudgetResult result) => ResultOf(this, result);

    /// <summary>The answer to a change of a plan, the person's or the family's (F-036).</summary>
    internal static IActionResult ResultOf(ControllerBase controller, BudgetResult result)
    {
        switch (result.Outcome)
        {
            case BudgetOutcome.Done:
                return controller.NoContent();
            case BudgetOutcome.AlreadyPlanned:
                return controller.Problem(statusCode: StatusCodes.Status409Conflict, title: "This month is planned already.");
            case BudgetOutcome.NotPlanned:
                return controller.Problem(statusCode: StatusCodes.Status404NotFound, title: "This month isn't planned.");
            case BudgetOutcome.NoRate:
                return controller.Problem(
                    statusCode: StatusCodes.Status409Conflict,
                    title: "There is no NBU rate for this currency today. Try again later.");
            case BudgetOutcome.NoFamily:
                return controller.Problem(statusCode: StatusCodes.Status404NotFound, title: "You aren't in a family.");
            case BudgetOutcome.BudgetRequired:
                controller.ModelState.AddModelError("amount", BudgetRequiredText);
                return controller.ValidationProblem(controller.ModelState);
            default:
                return controller.Problem(
                    statusCode: StatusCodes.Status404NotFound, title: "There is no such expense group, category or jar.");
        }
    }

    /// <summary>Why a change that would leave a planned month without its budget is refused (I-044).</summary>
    public const string BudgetRequiredText =
        "Every planned month has its budget, what you expect to earn. Start the month with it. It can be changed, not removed.";
}
