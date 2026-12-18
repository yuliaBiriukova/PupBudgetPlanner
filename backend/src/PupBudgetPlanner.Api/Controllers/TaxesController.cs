using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using PupBudgetPlanner.Application.Taxes;

namespace PupBudgetPlanner.Api.Controllers;

/// <summary>
/// The signed-in person's taxes (F-039, ADR 0046): what they pay, what is taxed, the tax category, and the Taxes jar's
/// quarters. Each change answers the settings as they are now.
/// </summary>
[ApiController]
[Route("api/taxes")]
public sealed class TaxesController(ITaxService taxes) : ControllerBase
{
    private Guid UserId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    [HttpGet]
    [ProducesResponseType<TaxSettingsItem>(StatusCodes.Status200OK)]
    public async Task<ActionResult<TaxSettingsItem>> Get(CancellationToken cancellationToken) =>
        Ok(await taxes.SettingsAsync(UserId, cancellationToken));

    /// <summary>"Ukraine, ФОП group 3", for a person with no taxes yet.</summary>
    [HttpPost("preset")]
    [ProducesResponseType<TaxSettingsItem>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<TaxSettingsItem>> UsePreset(CancellationToken cancellationToken) =>
        Answer(await taxes.UsePresetAsync(UserId, cancellationToken));

    [HttpPost]
    [ProducesResponseType<TaxSettingsItem>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<TaxSettingsItem>> Add(SaveTaxRequest request, CancellationToken cancellationToken) =>
        Answer(await taxes.AddAsync(UserId, request, cancellationToken));

    /// <summary>A new way of paying it counts from next month.</summary>
    [HttpPut("{id:guid}")]
    [ProducesResponseType<TaxSettingsItem>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<TaxSettingsItem>> Update(
        Guid id, SaveTaxRequest request, CancellationToken cancellationToken) =>
        Answer(await taxes.UpdateAsync(UserId, id, request, cancellationToken));

    [HttpDelete("{id:guid}")]
    [ProducesResponseType<TaxSettingsItem>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<TaxSettingsItem>> Delete(Guid id, CancellationToken cancellationToken) =>
        Answer(await taxes.DeleteAsync(UserId, id, cancellationToken));

    /// <summary>The accounts and income categories whose income is taxed; any left out aren't.</summary>
    [HttpPut("taxed")]
    [ProducesResponseType<TaxSettingsItem>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<TaxSettingsItem>> SetTaxed(TaxedRequest request, CancellationToken cancellationToken) =>
        Answer(await taxes.SetTaxedAsync(UserId, request, cancellationToken));

    [HttpPut("category")]
    [ProducesResponseType<TaxSettingsItem>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<TaxSettingsItem>> SetCategory(
        TaxCategoryRequest request, CancellationToken cancellationToken) =>
        Answer(await taxes.SetCategoryAsync(UserId, request, cancellationToken));

    /// <summary>Removes the taxes and what is taxed; the Taxes jar keeps its money until it's paid.</summary>
    [HttpPost("reset")]
    [ProducesResponseType<TaxSettingsItem>(StatusCodes.Status200OK)]
    public async Task<ActionResult<TaxSettingsItem>> Reset(CancellationToken cancellationToken) =>
        Answer(await taxes.ResetAsync(UserId, cancellationToken));

    /// <summary>Closes an open quarter of the Taxes jar now: what it has left becomes this month's free money.</summary>
    [HttpPost("quarters/{quarter}/close")]
    [ProducesResponseType<TaxSettingsItem>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<TaxSettingsItem>> CloseQuarter(DateOnly quarter, CancellationToken cancellationToken) =>
        Answer(await taxes.CloseQuarterAsync(UserId, quarter, cancellationToken));

    /// <summary>The month's expected taxed income and its taxes typed by hand, on a planned month.</summary>
    [HttpPut("month")]
    [ProducesResponseType<TaxSettingsItem>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<TaxSettingsItem>> SetMonth(MonthTaxRequest request, CancellationToken cancellationToken) =>
        Answer(await taxes.SetMonthAsync(UserId, request, cancellationToken));

    private ActionResult<TaxSettingsItem> Answer(TaxResult result) => result.Outcome switch
    {
        TaxOutcome.Done => Ok(result.Settings),
        TaxOutcome.HasTaxes => Problem(statusCode: StatusCodes.Status409Conflict, title: "You have taxes already."),
        TaxOutcome.NotOpen => Problem(statusCode: StatusCodes.Status409Conflict, title: "This quarter isn't open."),
        _ => Problem(statusCode: StatusCodes.Status404NotFound, title: "There is no such tax, account, category or month."),
    };
}
