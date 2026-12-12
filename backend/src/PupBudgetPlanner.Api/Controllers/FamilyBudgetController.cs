using System.Security.Claims;
using System.Text.Json;
using FluentValidation;
using Microsoft.AspNetCore.Mvc;
using PupBudgetPlanner.Application.Budgets;

namespace PupBudgetPlanner.Api.Controllers;

/// <summary>
/// The family's monthly budget (F-036): its month with everyone's spending in the Family categories and who spent it,
/// and its changes, which anyone in the family may make. Groups and categories are named by the signed-in person's own
/// copies of the Family ones. Someone not in a family gets <c>inFamily: false</c> and 404 for a change.
/// </summary>
[ApiController]
[Route("api/budget/family")]
public sealed class FamilyBudgetController(IFamilyBudgetService budgets, IValidator<BudgetMonthQuery> monthValidator)
    : ControllerBase
{
    private Guid UserId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    /// <summary><paramref name="month"/> written <c>yyyy-MM</c>, from 2000 to next month.</summary>
    [HttpGet]
    [ProducesResponseType<FamilyMonthBudget>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<FamilyMonthBudget>> Month(
        [FromQuery] string? month, CancellationToken cancellationToken)
    {
        if (!ValidQuery(month))
        {
            return ValidationProblem(ModelState);
        }

        return Ok(await budgets.MonthAsync(UserId, BudgetMonths.Parse(month)!.Value, cancellationToken));
    }

    /// <summary>
    /// Deletes the family's plan of <paramref name="month"/> (<c>yyyy-MM</c>) for everyone in it (I-045): its total and
    /// every group, category and jar line. Anyone in the family may. The month is then not planned, as if never
    /// started; transactions, jars and money put into them stay.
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

        return BudgetController.ResultOf(
            this, await budgets.DeleteAsync(UserId, BudgetMonths.Parse(month)!.Value, cancellationToken));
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
    /// Plans the family's month: a copy of its last planned one, or empty with its budget, what the family expects to
    /// earn together (I-044). Whoever plans first plans it for all.
    /// </summary>
    [HttpPost("start")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Start(StartMonthRequest request, CancellationToken cancellationToken) =>
        BudgetController.ResultOf(
            this,
            await budgets.StartAsync(
                UserId, MonthOf(request.Month), request.CopyLast, request.Total, request.Currency, cancellationToken));

    /// <summary>The family's total for the month; no amount removes it. Refused when the groups would take more.</summary>
    [HttpPut("total")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> SetTotal(SetBudgetRequest request, CancellationToken cancellationToken) =>
        BudgetController.ResultOf(
            this,
            await budgets.SetTotalAsync(
                UserId, MonthOf(request.Month), request.Amount, request.Currency, cancellationToken));

    /// <summary>A Family group's own budget, by the signed-in person's copy of the group.</summary>
    [HttpPut("groups/{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> SetGroup(Guid id, SetBudgetRequest request, CancellationToken cancellationToken) =>
        BudgetController.ResultOf(
            this,
            await budgets.SetGroupAsync(
                UserId, MonthOf(request.Month), id, request.Amount, request.Currency, cancellationToken));

    /// <summary>
    /// A Family category's budget, by the signed-in person's copy of the category; in another currency than the
    /// family's when it is given (I-041).
    /// </summary>
    [HttpPut("categories/{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> SetCategory(
        Guid id, SetBudgetRequest request, CancellationToken cancellationToken) =>
        BudgetController.ResultOf(
            this,
            await budgets.SetCategoryAsync(
                UserId, MonthOf(request.Month), id, request.Amount, request.Currency, cancellationToken));

    /// <summary>
    /// What the family's month plans to set aside into one of its open jars, in the jar's currency (F-037); no amount
    /// takes it out of the plan. Refused when the groups and jars would take more than the total.
    /// </summary>
    [HttpPut("jars/{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> SetJar(Guid id, SetBudgetRequest request, CancellationToken cancellationToken) =>
        BudgetController.ResultOf(
            this, await budgets.SetJarAsync(UserId, MonthOf(request.Month), id, request.Amount, cancellationToken));

    /// <summary>The validators have checked the month already.</summary>
    private static DateOnly MonthOf(string month) => BudgetMonths.Parse(month)!.Value;
}
