using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using PupBudgetPlanner.Application.Jars;

namespace PupBudgetPlanner.Api.Controllers;

/// <summary>
/// The signed-in person's saving jars (F-034) and their family's (F-037): goals that set money aside inside their
/// accounts. No <c>who</c>: a family jar is listed for everyone in the family, and each moves money only on their own
/// accounts. The page checks the amounts first and says it in its own words; these texts are for anyone else calling
/// the API.
/// </summary>
[ApiController]
[Route("api/jars")]
public sealed class JarsController(IJarService jars) : ControllerBase
{
    private Guid UserId => Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    /// <summary>The open jars in the signed-in person's own order, with what is in each, where it lies and its history.</summary>
    [HttpGet]
    [ProducesResponseType<IReadOnlyList<JarItem>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<JarItem>>> List(CancellationToken cancellationToken) =>
        Ok(await jars.ListAsync(UserId, cancellationToken));

    /// <summary>
    /// Keeps the signed-in person's own order of their jars and their family's (I-056); the other members keep theirs.
    /// </summary>
    [HttpPut("order")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Reorder(JarOrderRequest request, CancellationToken cancellationToken)
    {
        await jars.ReorderAsync(UserId, request, cancellationToken);
        return NoContent();
    }

    [HttpPost]
    [ProducesResponseType<JarItem>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<JarItem>> Create(SaveJarRequest request, CancellationToken cancellationToken) =>
        ItemOf(await jars.CreateAsync(UserId, request, cancellationToken));

    /// <summary>Its currency stays once money has gone in.</summary>
    [HttpPut("{id:guid}")]
    [ProducesResponseType<JarItem>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<JarItem>> Update(
        Guid id, SaveJarRequest request, CancellationToken cancellationToken) =>
        ItemOf(await jars.UpdateAsync(UserId, id, request, cancellationToken));

    /// <summary>Closes it: it leaves the list, its history stays and its money is free again.</summary>
    [HttpPost("{id:guid}/close")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Close(Guid id, CancellationToken cancellationToken) =>
        Changed(await jars.CloseAsync(UserId, id, cancellationToken));

    /// <summary>
    /// Shares a jar of the signed-in person's with their family, with its money and history (F-037): everyone in it sees
    /// it and puts money in from their own accounts. The family's month plans it from now on.
    /// </summary>
    [HttpPost("{id:guid}/share")]
    [ProducesResponseType<JarItem>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<JarItem>> Share(Guid id, CancellationToken cancellationToken) =>
        ItemOf(await jars.ShareAsync(UserId, id, cancellationToken));

    /// <summary>
    /// A family jar becomes the signed-in person's own again (F-037), only while nobody else has put money in.
    /// </summary>
    [HttpPost("{id:guid}/make-mine")]
    [ProducesResponseType<JarItem>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<JarItem>> MakeMine(Guid id, CancellationToken cancellationToken) =>
        ItemOf(await jars.MakeOwnAsync(UserId, id, cancellationToken));

    /// <summary>
    /// Money into the jar from an account (in the account's currency, converted at today's NBU rate), out of it back to
    /// an account, or to another jar of the same currency (both in the jar's currency). The account's balance doesn't
    /// change. Answers the jar as it is now.
    /// </summary>
    [HttpPost("{id:guid}/moves")]
    [ProducesResponseType<JarItem>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<JarItem>> Move(
        Guid id, JarMoveRequest request, CancellationToken cancellationToken) =>
        ItemOf(await jars.MoveAsync(UserId, id, request, cancellationToken));

    /// <summary>
    /// Counts one of your own <i>Put in</i>s in its month's budget, or leaves it out (B-045). Answers the jar as it is now.
    /// </summary>
    [HttpPut("{id:guid}/moves/{moveId:guid}")]
    [ProducesResponseType<JarItem>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<JarItem>> ChangeMove(
        Guid id, Guid moveId, JarMoveChange change, CancellationToken cancellationToken) =>
        ItemOf(await jars.ChangeMoveAsync(UserId, id, moveId, change, cancellationToken));

    /// <summary>
    /// A month's saved money (left of its budgets, or income minus expenses) split across jars in the month's currency,
    /// each part from an account; what isn't given out stays free.
    /// </summary>
    [HttpPost("saved-money")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> SavedMoney(SavedMoneyRequest request, CancellationToken cancellationToken) =>
        Changed(await jars.PutSavedMoneyAsync(UserId, request, cancellationToken));

    private ActionResult<JarItem> ItemOf(JarResult result) =>
        result.Outcome == JarOutcome.Done ? Ok(result.Jar) : Refusal(result.Outcome);

    private IActionResult Changed(JarResult result) =>
        result.Outcome == JarOutcome.Done ? NoContent() : Refusal(result.Outcome);

    private ActionResult Refusal(JarOutcome outcome)
    {
        switch (outcome)
        {
            case JarOutcome.FilledByApp:
                return Problem(
                    statusCode: StatusCodes.Status409Conflict,
                    title: "The app fills the tax reserve. Money only comes out of it by hand.");
            case JarOutcome.Closed:
                return Problem(statusCode: StatusCodes.Status409Conflict, title: "This jar is closed.");
            case JarOutcome.NoRate:
                return Problem(
                    statusCode: StatusCodes.Status409Conflict,
                    title: "There is no NBU rate for these currencies today. Try again later.");
            case JarOutcome.NoFamily:
                return Problem(statusCode: StatusCodes.Status409Conflict, title: "You aren't in a family.");
            case JarOutcome.OthersMoney:
                return Problem(
                    statusCode: StatusCodes.Status409Conflict,
                    title: "Someone else has put money in this jar, so it stays the family's.");
            case JarOutcome.AlreadySo:
                return Problem(statusCode: StatusCodes.Status409Conflict, title: "The jar is like that already.");
            case JarOutcome.CurrencyFixed:
                return Invalid("currency", "A jar with money in it keeps its currency.");
            case JarOutcome.NotEnough:
                return Invalid("amount", "The jar doesn't have that much on this account.");
            case JarOutcome.OtherJar:
                return Invalid("toJarId", "Select another open jar in the same currency.");
            case JarOutcome.TooMuch:
                return Invalid("parts", "Together the jars get more than the month's saved money.");
            case JarOutcome.WrongCurrency:
                return Invalid("parts", "The saved money goes from an account in the month's currency or the jar's.");
            default:
                return Problem(statusCode: StatusCodes.Status404NotFound, title: "There is no such jar or account.");
        }
    }

    private ActionResult Invalid(string field, string message)
    {
        ModelState.AddModelError(field, message);
        return ValidationProblem(ModelState);
    }
}
