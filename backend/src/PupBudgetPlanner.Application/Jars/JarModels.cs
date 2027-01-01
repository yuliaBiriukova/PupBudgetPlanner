using PupBudgetPlanner.Domain.Jars;

namespace PupBudgetPlanner.Application.Jars;

/// <summary>
/// A jar's money on one account (F-034): <paramref name="Amount"/> in the jar's currency, <paramref name="AccountAmount"/>
/// in the account's.
/// </summary>
public sealed record JarPlaceItem(
    Guid AccountId, string AccountName, string AccountCurrency, decimal Amount, decimal AccountAmount);

/// <summary>
/// One line of a jar's history, newest first: <paramref name="Amount"/> in the jar's currency (negative out), and
/// what it was on the account in its own currency. <paramref name="OtherJarName"/> for a move between jars,
/// <paramref name="Month"/> (<c>yyyy-MM</c>) for a month's saved money, and for a take-out the month whose budget it was
/// added to (I-053). <paramref name="NotCounted"/>: money put in that was earned before its month, left out of the month's
/// budget (B-045). <paramref name="PersonId"/> is whose account it
/// is on (F-037); another member's Hidden account (F-030) has no id or name, and its line is in the jar's currency.
/// <paramref name="OtherJarName"/> is none for another member's jar of their own.
/// </summary>
public sealed record JarMoveItem(
    Guid Id,
    DateOnly Date,
    JarMoveKind Kind,
    decimal Amount,
    Guid? AccountId,
    string? AccountName,
    string AccountCurrency,
    decimal AccountAmount,
    Guid? OtherJarId,
    string? OtherJarName,
    string? Month,
    Guid PersonId,
    bool NotCounted = false);

/// <summary>
/// One person's money in a family jar on one of their accounts (F-037); <paramref name="AccountName"/> is none for
/// another member's Hidden account (Q-018 point 3: the amount and whose it is, not the account).
/// </summary>
public sealed record JarPartPlaceItem(string? AccountName, decimal Amount);

/// <summary>
/// Someone who saves in a family jar (F-037): everyone in the family, you first and then in the order they joined, and
/// anyone else who still has money in it. <paramref name="Saved"/> is their part, in the jar's currency.
/// </summary>
public sealed record JarPersonItem(
    Guid Id, string Name, bool IsYou, decimal Saved, IReadOnlyList<JarPartPlaceItem> Places);

/// <summary>
/// What only a family jar has (F-037): who started it (<paramref name="Started"/>) or shared it with the family, and
/// when (<paramref name="SharedOn"/>, Kyiv's day), and each one's part (<paramref name="People"/>). <paramref name="CanBeMine"/>:
/// nobody but you has put money in, so it can be only yours again (Q-018 point 2).
/// </summary>
public sealed record JarFamilyItem(
    Guid SharedById, bool Started, DateOnly SharedOn, IReadOnlyList<JarPersonItem> People, bool CanBeMine);

/// <summary>
/// A jar on the Jars page (F-034). <paramref name="By"/> is the target month, <c>yyyy-MM</c>. <paramref name="Saved"/>
/// is what is in it, in its currency. <paramref name="PlannedThisMonth"/> is what this month's budget plans for it
/// (none when it isn't in the plan) and <paramref name="SetAsideThisMonth"/> what went in this month, less what came out.
/// A family jar (F-037) has <paramref name="Family"/>: its <paramref name="Saved"/> and <paramref name="History"/> are
/// everyone's, its plan the family's month, and its <paramref name="Places"/> only yours (only you take out what is on
/// your accounts).
/// </summary>
public sealed record JarItem(
    Guid Id,
    string Name,
    JarIcon Icon,
    JarColor Color,
    string Currency,
    decimal? Goal,
    string? By,
    string? Note,
    decimal Saved,
    IReadOnlyList<JarPlaceItem> Places,
    IReadOnlyList<JarMoveItem> History,
    decimal? PlannedThisMonth,
    decimal SetAsideThisMonth,
    DateTimeOffset? ClosedAt,
    JarFamilyItem? Family)
{
    /// <summary>The person's Taxes jar (F-039): filled by the app, marked "Tax reserve"; money only comes out by hand.</summary>
    public bool IsTaxReserve { get; init; }
}

/// <summary>
/// A new jar or the edited one; <paramref name="By"/> written <c>yyyy-MM</c>. <paramref name="ForFamily"/>: a new jar is
/// the family's (F-037); an edit keeps whose it is (Share with family and Make it mine change that).
/// </summary>
public sealed record SaveJarRequest(
    string Name,
    JarIcon Icon,
    JarColor Color,
    string Currency,
    decimal? Goal,
    string? By,
    string? Note,
    bool ForFamily = false);

public enum JarMoveAction
{
    /// <summary>Set money aside from an account: <see cref="JarMoveRequest.Amount"/> in the account's currency.</summary>
    In,

    /// <summary>Give it back to the account it lies on: the amount in the jar's currency.</summary>
    Out,

    /// <summary>Into another jar of the same currency, the money staying on its account: the amount in the jar's.</summary>
    Move,
}

/// <summary>
/// Money into a jar, out of it, or to another jar (<paramref name="ToJarId"/>). Putting in from an account in another
/// currency converts at today's NBU rate. <paramref name="ToBudget"/>: money taken out is added to this month's budget
/// to spend (I-053), the person's for their own jar and the family's for a family jar; kept only while that month is
/// planned. <paramref name="NotCounted"/>: money put in was earned before this month, so it is left out of the month's
/// budget (B-045).
/// </summary>
public sealed record JarMoveRequest(
    JarMoveAction Action, Guid AccountId, decimal Amount, Guid? ToJarId, bool ToBudget = false, bool NotCounted = false);

/// <summary>A <i>Put in</i> changed from the jar's history (B-045): whether its month's budget leaves it out.</summary>
public sealed record JarMoveChange(bool NotCounted);

/// <summary>Which of the month's two kinds of saved money is split (F-034).</summary>
public enum SavedMoneyWay
{
    /// <summary>What's left of the month's budgets.</summary>
    LeftOfBudgets,

    /// <summary>The month's income minus its expenses.</summary>
    Net,
}

/// <summary>
/// One jar's part of the split: from which account, how much, in the month's currency (I-039: a jar or account in
/// another currency gets it at today's NBU rate).
/// </summary>
public sealed record SavedMoneyPart(Guid JarId, Guid AccountId, decimal Amount);

/// <summary>
/// <paramref name="Month"/>'s (<c>yyyy-MM</c>) saved money split across jars; what isn't given out stays free. Together
/// the parts and the month's jar money (I-043) may not be more than <paramref name="Way"/>'s amount. With
/// <paramref name="Family"/>, the family's month's saved money (I-043): only what's left of its budget, only into the
/// family's jars, from the person's own accounts.
/// </summary>
public sealed record SavedMoneyRequest(
    string Month, SavedMoneyWay Way, IReadOnlyList<SavedMoneyPart> Parts, bool Family = false);

public enum JarOutcome
{
    Done,

    /// <summary>No such jar (or account, or other jar) of the person's.</summary>
    NotFound,

    /// <summary>The Taxes jar (F-039): the app fills and keeps it; money only comes out of it by hand.</summary>
    FilledByApp,

    /// <summary>The jar is closed: nothing goes in or out any more.</summary>
    Closed,

    /// <summary>A new currency for a jar with money in it.</summary>
    CurrencyFixed,

    /// <summary>More taken out (or moved) than the jar has on that account.</summary>
    NotEnough,

    /// <summary>No NBU rate today for the account's currency and the jar's.</summary>
    NoRate,

    /// <summary>The other jar is this one, or in another currency.</summary>
    OtherJar,

    /// <summary>The split gives out more than the month's saved money.</summary>
    TooMuch,

    /// <summary>The split's account is in neither the month's currency nor the jar's.</summary>
    WrongCurrency,

    /// <summary>A family jar for someone not in a family (F-037).</summary>
    NoFamily,

    /// <summary>Make it mine, but someone else has put money in (Q-018 point 2).</summary>
    OthersMoney,

    /// <summary>Share with family a jar that is the family's already, or Make it mine one that is yours.</summary>
    AlreadySo,
}

/// <summary>What a change to a jar came to; <paramref name="Jar"/> is set when it was saved.</summary>
public sealed record JarResult(JarOutcome Outcome, JarItem? Jar = null)
{
    public static readonly JarResult Done = new(JarOutcome.Done);
}

/// <summary>All of the person's open jars, the family's too, in the order they want them (I-056).</summary>
public sealed record JarOrderRequest(IReadOnlyList<Guid> JarIds);

/// <summary>
/// The person's saving jars (F-034) and their family's (F-037), implemented with EF Core in Infrastructure. Anyone in
/// the family changes a family jar; each moves money only on their own accounts.
/// </summary>
public interface IJarService
{
    /// <summary>The open jars in the person's own order (I-056), with their money and history.</summary>
    Task<IReadOnlyList<JarItem>> ListAsync(Guid userId, CancellationToken cancellationToken);

    /// <summary>
    /// Keeps the person's own order of the jars they see (I-056); nobody else's changes. Jars they don't see are left out,
    /// their jars missing from the request stay after the others.
    /// </summary>
    Task ReorderAsync(Guid userId, JarOrderRequest request, CancellationToken cancellationToken);

    Task<JarResult> CreateAsync(Guid userId, SaveJarRequest request, CancellationToken cancellationToken);

    /// <summary>Its currency stays once money has gone in.</summary>
    Task<JarResult> UpdateAsync(Guid userId, Guid jarId, SaveJarRequest request, CancellationToken cancellationToken);

    /// <summary>
    /// Closes the jar: it leaves the list, its history stays, its money becomes free; this month's and later plans for
    /// it go.
    /// </summary>
    Task<JarResult> CloseAsync(Guid userId, Guid jarId, CancellationToken cancellationToken);

    Task<JarResult> MoveAsync(Guid userId, Guid jarId, JarMoveRequest request, CancellationToken cancellationToken);

    /// <summary>
    /// Counts one of the person's own <i>Put in</i>s in its month's budget, or leaves it out (B-045); anything else in the
    /// history isn't found.
    /// </summary>
    Task<JarResult> ChangeMoveAsync(
        Guid userId, Guid jarId, Guid moveId, JarMoveChange change, CancellationToken cancellationToken);

    /// <summary>A month's saved money into jars, from the Budget page.</summary>
    Task<JarResult> PutSavedMoneyAsync(Guid userId, SavedMoneyRequest request, CancellationToken cancellationToken);

    /// <summary>
    /// Shares the person's own jar with their family, with its money and history (Q-018 point 2); it leaves their own
    /// month's plans from this month on, as the family's month plans the family's jars.
    /// </summary>
    Task<JarResult> ShareAsync(Guid userId, Guid jarId, CancellationToken cancellationToken);

    /// <summary>
    /// A family jar becomes the person's own again, only while nobody else has put money in (Q-018 point 2); it leaves
    /// the family's plans from this month on.
    /// </summary>
    Task<JarResult> MakeOwnAsync(Guid userId, Guid jarId, CancellationToken cancellationToken);
}
