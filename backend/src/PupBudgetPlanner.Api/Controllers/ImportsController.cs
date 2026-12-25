using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using PupBudgetPlanner.Application.SpreadsheetImports;

namespace PupBudgetPlanner.Api.Controllers;

/// <summary>
/// The signed-in person's months from a spreadsheet (F-040): the template, a look at what a file would bring in, the
/// import and its removal. The file is sent both times and never kept (ADR 0048).
/// </summary>
[ApiController]
[Route("api/imports")]
public sealed class ImportsController(ISpreadsheetImportService imports) : ControllerBase
{
    /// <summary>The reader refuses files over 2 MB in words; this stops a much bigger one on its way in.</summary>
    private const int MaxRequestBytes = 5 * 1024 * 1024;

    private const int MaxChoices = 2000;
    private const string Excel = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

    private Guid UserId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    [HttpGet]
    [ProducesResponseType<IReadOnlyList<ImportItem>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<ImportItem>>> List(CancellationToken cancellationToken) =>
        Ok(await imports.ListAsync(UserId, cancellationToken));

    /// <summary>An Excel file with the person's categories, a sheet for last year and one for this year.</summary>
    [HttpGet("template")]
    [ProducesResponseType<Stream>(StatusCodes.Status200OK, Excel)]
    public async Task<FileContentResult> Template(CancellationToken cancellationToken) =>
        File(await imports.TemplateAsync(UserId, cancellationToken), Excel, "Pup Budget template.xlsx");

    /// <summary>
    /// What the file would bring in. A file that can't be imported is a 400 whose <c>problem</c> says why
    /// (<see cref="ImportProblem"/>).
    /// </summary>
    [HttpPost("preview")]
    [RequestSizeLimit(MaxRequestBytes)]
    [Consumes("multipart/form-data")]
    [ProducesResponseType<ImportPreview>(StatusCodes.Status200OK)]
    [ProducesResponseType<ImportProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<ImportPreview>> Preview(IFormFile file, CancellationToken cancellationToken)
    {
        await using var stream = file.OpenReadStream();
        return ResultOf(await imports.PreviewAsync(UserId, stream, cancellationToken));
    }

    /// <summary>
    /// Saves the file's months. <paramref name="choices"/> is a JSON list of <see cref="CategoryChoice"/>, one for each
    /// category the preview named as missing.
    /// </summary>
    [HttpPost]
    [RequestSizeLimit(MaxRequestBytes)]
    [Consumes("multipart/form-data")]
    [ProducesResponseType<ImportItem>(StatusCodes.Status200OK)]
    [ProducesResponseType<ImportProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<ImportItem>> Import(
        IFormFile file, [FromForm] string? choices, CancellationToken cancellationToken)
    {
        if (ChoicesOf(choices) is not { } read)
        {
            ModelState.AddModelError(nameof(choices), "Send the choices as a JSON list.");
            return ValidationProblem(ModelState);
        }

        await using var stream = file.OpenReadStream();
        return ResultOf(await imports.ImportAsync(UserId, file.FileName, stream, read, cancellationToken));
    }

    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Remove(Guid id, CancellationToken cancellationToken) =>
        await imports.RemoveAsync(UserId, id, cancellationToken)
            ? NoContent()
            : Problem(statusCode: StatusCodes.Status404NotFound, title: "There is no such import.");

    private static List<CategoryChoice>? ChoicesOf(string? json)
    {
        if (string.IsNullOrWhiteSpace(json))
        {
            return [];
        }

        try
        {
            var choices = JsonSerializer.Deserialize<List<CategoryChoice?>>(json, JsonSerializerOptions.Web);
            return choices is { Count: <= MaxChoices } && choices.All(choice => choice is { Group: not null, Category: not null })
                ? choices.OfType<CategoryChoice>().ToList()
                : null;
        }
        catch (JsonException)
        {
            return null;
        }
    }

    private ActionResult<T> ResultOf<T>(ImportResult<T> result)
        where T : class =>
        result.Value is { } value
            ? Ok(value)
            : BadRequest(new ImportProblemDetails(result.Problem!)
            {
                Status = StatusCodes.Status400BadRequest,
                Title = "This file can't be imported.",
            });
}

/// <summary>A refused file (RFC 7807), with what is wrong and where.</summary>
public sealed class ImportProblemDetails(ImportProblem problem) : ProblemDetails
{
    public ImportProblem Problem { get; } = problem;
}
