using Microsoft.EntityFrameworkCore;
using PupBudgetPlanner.Application.Budgets;
using PupBudgetPlanner.Application.ExchangeRates;
using PupBudgetPlanner.Application.Jars;
using PupBudgetPlanner.Domain.Accounts;
using PupBudgetPlanner.Domain.ExchangeRates;
using PupBudgetPlanner.Domain.Families;
using PupBudgetPlanner.Domain.Jars;
using PupBudgetPlanner.Infrastructure.Persistence;
using PupBudgetPlanner.Infrastructure.Taxes;

namespace PupBudgetPlanner.Infrastructure.Jars;

internal sealed class JarService(
    AppDbContext dbContext,
    IExchangeRateService rates,
    IBudgetService budgets,
    IFamilyBudgetService familyBudgets,
    TimeProvider clock,
    TaxBook taxBook) : IJarService
{
    public async Task<IReadOnlyList<JarItem>> ListAsync(Guid userId, CancellationToken cancellationToken)
    {
        var familyId = await FamilyJars.FamilyOfAsync(dbContext, userId, cancellationToken);
        var jars = await OpenInOrderAsync(userId, familyId, cancellationToken);
        return await ItemsAsync(userId, familyId, jars, cancellationToken);
    }

    public async Task ReorderAsync(Guid userId, JarOrderRequest request, CancellationToken cancellationToken)
    {
        var familyId = await FamilyJars.FamilyOfAsync(dbContext, userId, cancellationToken);
        var jars = await OpenInOrderAsync(userId, familyId, cancellationToken);
        await JarPositions.KeepAsync(
            dbContext, userId, JarOrder.Of(request.JarIds, [.. jars.Select(jar => jar.Id)]), cancellationToken);
        await dbContext.SaveChangesAsync(cancellationToken);
    }

    public async Task<JarResult> CreateAsync(Guid userId, SaveJarRequest request, CancellationToken cancellationToken)
    {
        Guid? familyId = null;
        if (request.ForFamily)
        {
            familyId = await FamilyJars.FamilyOfAsync(dbContext, userId, cancellationToken);
            if (familyId is null)
            {
                return new JarResult(JarOutcome.NoFamily);
            }
        }

        var jar = Jar.Create(userId, DetailsOf(request), clock.GetUtcNow(), familyId);
        // I-056: a new jar goes to the end; the first order lists the family's first, so there it is kept from now on
        if (jar.IsFamily && (await JarPositions.OfAsync(dbContext, userId, cancellationToken)).Count == 0)
        {
            var before = await OpenInOrderAsync(userId, familyId, cancellationToken);
            await JarPositions.KeepAsync(
                dbContext, userId, [.. before.Select(other => other.Id), jar.Id], cancellationToken);
        }

        dbContext.Jars.Add(jar);
        await dbContext.SaveChangesAsync(cancellationToken);
        return await SavedAsync(userId, jar, cancellationToken);
    }

    public async Task<JarResult> UpdateAsync(
        Guid userId, Guid jarId, SaveJarRequest request, CancellationToken cancellationToken)
    {
        var jar = await FindAsync(userId, jarId, cancellationToken);
        if (jar is null)
        {
            return new JarResult(JarOutcome.NotFound);
        }

        // F-039: the Taxes jar is the app's: it is filled, named and kept by it
        if (jar.IsTaxReserve)
        {
            return new JarResult(JarOutcome.FilledByApp);
        }

        if (jar.IsClosed)
        {
            return new JarResult(JarOutcome.Closed);
        }

        if (request.Currency != jar.Currency &&
            await dbContext.JarMoves.AnyAsync(move => move.JarId == jar.Id, cancellationToken))
        {
            return new JarResult(JarOutcome.CurrencyFixed);
        }

        jar.Update(DetailsOf(request));
        await dbContext.SaveChangesAsync(cancellationToken);
        return await SavedAsync(userId, jar, cancellationToken);
    }

    public async Task<JarResult> CloseAsync(Guid userId, Guid jarId, CancellationToken cancellationToken)
    {
        var jar = await FindAsync(userId, jarId, cancellationToken);
        if (jar is null)
        {
            return new JarResult(JarOutcome.NotFound);
        }

        // F-039: the Taxes jar is the app's: it is filled, named and kept by it
        if (jar.IsTaxReserve)
        {
            return new JarResult(JarOutcome.FilledByApp);
        }

        jar.Close(clock.GetUtcNow());
        // This month's plans and later ones no longer set money aside for it, a person's and the family's; earlier months
        // keep what they planned
        await FamilyJars.UnplanAsync(dbContext, jar.Id, clock, personal: true, family: true, cancellationToken);
        await dbContext.SaveChangesAsync(cancellationToken);
        return JarResult.Done;
    }

    public async Task<JarResult> ShareAsync(Guid userId, Guid jarId, CancellationToken cancellationToken)
    {
        var jar = await FindAsync(userId, jarId, cancellationToken);
        if (jar is null)
        {
            return new JarResult(JarOutcome.NotFound);
        }

        // F-039: the Taxes jar is the app's: it is filled, named and kept by it
        if (jar.IsTaxReserve)
        {
            return new JarResult(JarOutcome.FilledByApp);
        }

        if (jar.IsClosed)
        {
            return new JarResult(JarOutcome.Closed);
        }

        if (jar.IsFamily)
        {
            return new JarResult(JarOutcome.AlreadySo);
        }

        if (await FamilyJars.FamilyOfAsync(dbContext, userId, cancellationToken) is not { } familyId)
        {
            return new JarResult(JarOutcome.NoFamily);
        }

        // The family's month plans it from now on, not the person's own (the owner, 2026-12-10)
        jar.ShareWith(familyId, clock.GetUtcNow());
        await FamilyJars.UnplanAsync(dbContext, jar.Id, clock, personal: true, family: false, cancellationToken);
        await dbContext.SaveChangesAsync(cancellationToken);
        return await SavedAsync(userId, jar, cancellationToken);
    }

    public async Task<JarResult> MakeOwnAsync(Guid userId, Guid jarId, CancellationToken cancellationToken)
    {
        var jar = await FindAsync(userId, jarId, cancellationToken);
        if (jar is null)
        {
            return new JarResult(JarOutcome.NotFound);
        }

        // F-039: the Taxes jar is the app's: it is filled, named and kept by it
        if (jar.IsTaxReserve)
        {
            return new JarResult(JarOutcome.FilledByApp);
        }

        if (jar.IsClosed)
        {
            return new JarResult(JarOutcome.Closed);
        }

        if (!jar.IsFamily)
        {
            return new JarResult(JarOutcome.AlreadySo);
        }

        var rows = await (
                from move in dbContext.JarMoves.AsNoTracking()
                join account in dbContext.Accounts on move.AccountId equals account.Id
                where move.JarId == jar.Id
                select new { Move = move, account.UserId })
            .ToListAsync(cancellationToken);
        var ownerOf = rows.Select(row => (row.Move.AccountId, row.UserId)).Distinct()
            .ToDictionary(pair => pair.AccountId, pair => pair.UserId);
        if (!JarParts.OnlyOf(rows.Select(row => row.Move), ownerOf, userId))
        {
            return new JarResult(JarOutcome.OthersMoney);
        }

        jar.MakeOwn(userId);
        await FamilyJars.UnplanAsync(dbContext, jar.Id, clock, personal: false, family: true, cancellationToken);
        await dbContext.SaveChangesAsync(cancellationToken);
        return await SavedAsync(userId, jar, cancellationToken);
    }

    public async Task<JarResult> MoveAsync(
        Guid userId, Guid jarId, JarMoveRequest request, CancellationToken cancellationToken)
    {
        var jar = await FindAsync(userId, jarId, cancellationToken);
        // Only the person's own accounts: a family jar's other parts stay with their owners (Q-018)
        var account = await dbContext.Accounts.AsNoTracking()
            .SingleOrDefaultAsync(a => a.Id == request.AccountId && a.UserId == userId, cancellationToken);
        if (jar is null || account is null)
        {
            return new JarResult(JarOutcome.NotFound);
        }

        if (jar.IsClosed)
        {
            return new JarResult(JarOutcome.Closed);
        }

        var now = clock.GetUtcNow();
        var today = Kyiv.Today(clock);
        var amount = Domain.Money.Whole(request.Amount);
        // F-039: money only comes out of the Taxes jar by hand; the app fills it
        if (jar.IsTaxReserve && request.Action != JarMoveAction.Out)
        {
            return new JarResult(JarOutcome.FilledByApp);
        }

        if (request.Action == JarMoveAction.In)
        {
            if (account.IsArchived)
            {
                return new JarResult(JarOutcome.NotFound);
            }

            // From an account in another currency: at today's NBU rate (Q-014, 1), typed in the account's currency
            var intoJar = amount;
            if (account.Currency != jar.Currency)
            {
                var day = await rates.RatesOnAsync(today, cancellationToken);
                if (Conversion.Rate(account.Currency, jar.Currency, day.ToUah) is not { } rate)
                {
                    return new JarResult(JarOutcome.NoRate);
                }

                intoJar = Domain.Money.Whole(amount * rate);
                if (intoJar <= 0)
                {
                    return new JarResult(JarOutcome.NotEnough);
                }
            }

            dbContext.JarMoves.Add(JarMove.Of(
                jar.Id, account.Id, today, JarMoveKind.PutIn, intoJar, amount, now, notCounted: request.NotCounted));
            await dbContext.SaveChangesAsync(cancellationToken);
            return await SavedAsync(userId, jar, cancellationToken);
        }

        // Out or to another jar: only what the jar has on that account (the Taxes jar's is worked out, ADR 0046)
        var moves = jar.IsTaxReserve
            ? (await taxBook.ReserveMovesAsync(userId, jar.Id, cancellationToken))
            .Where(move => move.AccountId == account.Id)
            .ToList()
            : await dbContext.JarMoves.AsNoTracking()
                .Where(move => move.JarId == jar.Id && move.AccountId == account.Id)
                .ToListAsync(cancellationToken);
        var places = JarMoney.PlacesOf(moves);
        var place = places.Count > 0 ? places[0] : null;
        if (place is null || amount > place.Amount)
        {
            return new JarResult(JarOutcome.NotEnough);
        }

        var share = JarMoney.AccountShareOf(place, amount);
        if (request.Action == JarMoveAction.Out)
        {
            // I-053: added to this month's budgets, the person's own and the family's, each only while it is planned
            // (the owner, 2026-12-14: both at once, whichever jar it comes from)
            var thisMonth = new DateOnly(today.Year, today.Month, 1);
            var forOwnMonth = request.ToBudget && await dbContext.BudgetMonths.AsNoTracking()
                .AnyAsync(plan => plan.UserId == userId && plan.Month == thisMonth, cancellationToken);
            var forFamily = request.ToBudget &&
                            await FamilyJars.FamilyOfAsync(dbContext, userId, cancellationToken) is { } familyId &&
                            await dbContext.FamilyBudgetMonths.AsNoTracking()
                                .AnyAsync(plan => plan.FamilyId == familyId && plan.Month == thisMonth, cancellationToken);
            dbContext.JarMoves.Add(JarMove.Of(
                jar.Id,
                account.Id,
                today,
                JarMoveKind.TakeOut,
                -amount,
                -share,
                now,
                month: forOwnMonth || forFamily ? thisMonth : null,
                forFamily: forFamily,
                forOwnMonth: forOwnMonth));
        }
        else
        {
            var other = request.ToJarId is { } toJarId ? await FindAsync(userId, toJarId, cancellationToken) : null;
            if (other is null)
            {
                return new JarResult(JarOutcome.NotFound);
            }

            // B-051: what the Taxes jar holds is worked out from the taxes, so money moved into it would be lost from sight
            if (other.IsTaxReserve)
            {
                return new JarResult(JarOutcome.FilledByApp);
            }

            if (other.Id == jar.Id || other.IsClosed || other.Currency != jar.Currency)
            {
                return new JarResult(JarOutcome.OtherJar);
            }

            dbContext.JarMoves.Add(JarMove.Of(
                jar.Id, account.Id, today, JarMoveKind.MovedOut, -amount, -share, now, other.Id));
            dbContext.JarMoves.Add(JarMove.Of(
                other.Id, account.Id, today, JarMoveKind.MovedIn, amount, share, now, jar.Id));
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        return await SavedAsync(userId, jar, cancellationToken);
    }

    public async Task<JarResult> ChangeMoveAsync(
        Guid userId, Guid jarId, Guid moveId, JarMoveChange change, CancellationToken cancellationToken)
    {
        var jar = await FindAsync(userId, jarId, cancellationToken);
        // Only the person's own: in a family jar the others' money is theirs to change (Q-018)
        var move = jar is null
            ? null
            : await dbContext.JarMoves.SingleOrDefaultAsync(
                row => row.Id == moveId && row.JarId == jar.Id && row.Kind == JarMoveKind.PutIn &&
                       dbContext.Accounts.Any(account => account.Id == row.AccountId && account.UserId == userId),
                cancellationToken);
        if (jar is null || move is null)
        {
            return new JarResult(JarOutcome.NotFound);
        }

        if (jar.IsClosed)
        {
            return new JarResult(JarOutcome.Closed);
        }

        move.LeaveOutOfMonth(change.NotCounted);
        await dbContext.SaveChangesAsync(cancellationToken);
        return await SavedAsync(userId, jar, cancellationToken);
    }

    public async Task<JarResult> PutSavedMoneyAsync(
        Guid userId, SavedMoneyRequest request, CancellationToken cancellationToken)
    {
        var month = BudgetMonths.Parse(request.Month)!.Value;
        // The family's month's saved money (I-043), or the person's own
        MonthBudget budget;
        if (request.Family)
        {
            var family = await familyBudgets.MonthAsync(userId, month, cancellationToken);
            if (!family.InFamily)
            {
                return new JarResult(JarOutcome.NoFamily);
            }

            budget = family.Month;
        }
        else
        {
            budget = await budgets.MonthAsync(userId, month, cancellationToken);
        }

        var saved = request.Way == SavedMoneyWay.Net ? budget.Saved.Net : budget.Saved.LeftOfBudgets;
        var given = request.Parts.Sum(part => Domain.Money.Whole(part.Amount));
        // I-043: the month's jar money, put in by hand too, has come out of it already
        if (given > saved - budget.Saved.IntoJars)
        {
            return new JarResult(JarOutcome.TooMuch);
        }

        var jarIds = request.Parts.Select(part => part.JarId).ToList();
        var accountIds = request.Parts.Select(part => part.AccountId).ToList();
        // The family's jars too (Q-018 point 6): the money comes from the person's own accounts. The family's saved
        // money goes only into the family's jars
        var familyId = await FamilyJars.FamilyOfAsync(dbContext, userId, cancellationToken);
        var jars = await FamilyJars.SeenBy(dbContext.Jars.AsNoTracking(), userId, familyId)
            .Where(jar => jarIds.Contains(jar.Id) && !jar.IsTaxReserve && (!request.Family || jar.FamilyId != null))
            .ToDictionaryAsync(jar => jar.Id, cancellationToken);
        var accounts = await dbContext.Accounts.AsNoTracking()
            .Where(account => account.UserId == userId && accountIds.Contains(account.Id))
            .ToDictionaryAsync(account => account.Id, cancellationToken);

        var now = clock.GetUtcNow();
        var today = Kyiv.Today(clock);
        IReadOnlyDictionary<string, decimal>? todayRates = null;
        foreach (var part in request.Parts)
        {
            if (!jars.TryGetValue(part.JarId, out var jar) || !accounts.TryGetValue(part.AccountId, out var account) ||
                account.IsArchived)
            {
                return new JarResult(JarOutcome.NotFound);
            }

            if (jar.IsClosed)
            {
                return new JarResult(JarOutcome.Closed);
            }

            // The part is in the month's currency, from an account in it or in the jar's; a jar in another currency gets
            // it at today's NBU rate, as Put in does (I-039)
            if (account.Currency != budget.Currency && account.Currency != jar.Currency)
            {
                return new JarResult(JarOutcome.WrongCurrency);
            }

            if (jar.Currency != budget.Currency)
            {
                todayRates ??= (await rates.RatesOnAsync(today, cancellationToken)).ToUah;
            }

            if (SavedMoneyConversion.Of(
                    part.Amount, budget.Currency, jar.Currency, account.Currency,
                    todayRates ?? new Dictionary<string, decimal>()) is not { } amounts)
            {
                return new JarResult(JarOutcome.NoRate);
            }

            if (amounts.IntoJar <= 0)
            {
                return new JarResult(JarOutcome.NotEnough);
            }

            dbContext.JarMoves.Add(JarMove.Of(
                jar.Id, account.Id, today, JarMoveKind.SavedMoney, amounts.IntoJar, amounts.FromAccount, now,
                month: month, forFamily: request.Family));
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        return JarResult.Done;
    }

    /// <summary>The open jars the person sees, in their own order (I-056).</summary>
    private async Task<IReadOnlyList<Jar>> OpenInOrderAsync(
        Guid userId, Guid? familyId, CancellationToken cancellationToken)
    {
        var jars = await FamilyJars.SeenBy(dbContext.Jars.AsNoTracking(), userId, familyId)
            .Where(jar => jar.ClosedAt == null)
            .ToListAsync(cancellationToken);
        return JarOrder.Sort(jars, await JarPositions.OfAsync(dbContext, userId, cancellationToken));
    }

    private static JarDetails DetailsOf(SaveJarRequest request) => new(
        request.Name,
        request.Icon,
        request.Color,
        request.Currency,
        request.Goal,
        request.By is null ? null : BudgetMonths.Parse(request.By),
        request.Note);

    /// <summary>
    /// Only the person's own jars and their family's (F-037): anyone else's id is as good as a made-up one.
    /// </summary>
    private async Task<Jar?> FindAsync(Guid userId, Guid jarId, CancellationToken cancellationToken)
    {
        var familyId = await FamilyJars.FamilyOfAsync(dbContext, userId, cancellationToken);
        return await FamilyJars.SeenBy(dbContext.Jars, userId, familyId)
            .SingleOrDefaultAsync(jar => jar.Id == jarId, cancellationToken);
    }

    private async Task<JarResult> SavedAsync(Guid userId, Jar jar, CancellationToken cancellationToken)
    {
        var familyId = await FamilyJars.FamilyOfAsync(dbContext, userId, cancellationToken);
        return new(JarOutcome.Done, (await ItemsAsync(userId, familyId, [jar], cancellationToken))[0]);
    }

    /// <summary>
    /// The jars as the page shows them: money, where it lies, history and this month's plan; a family jar with each one's
    /// part (F-037). The places are only the viewer's accounts: only they take out what is on them. Another member's
    /// Hidden account (F-030) is never named.
    /// </summary>
    private async Task<IReadOnlyList<JarItem>> ItemsAsync(
        Guid userId, Guid? familyId, IReadOnlyList<Jar> jars, CancellationToken cancellationToken)
    {
        var ids = jars.Select(jar => jar.Id).ToList();
        var moves = await dbContext.JarMoves.AsNoTracking()
            .Where(move => ids.Contains(move.JarId))
            .ToListAsync(cancellationToken);
        // F-039: the Taxes jar's money is worked out (ADR 0046); its own moves, the take-outs, are only its history
        var reserve = jars.FirstOrDefault(jar => jar.IsTaxReserve && jar.UserId == userId);
        var reserveMoves = reserve is null ? [] : await taxBook.ReserveMovesAsync(userId, reserve.Id, cancellationToken);
        var history = moves.ToList();
        if (reserve is not null)
        {
            moves = moves.Where(move => move.JarId != reserve.Id).Concat(reserveMoves).ToList();
        }

        var accountIds = moves.Concat(history).Select(move => move.AccountId).Distinct().ToList();
        var accounts = await dbContext.Accounts.AsNoTracking()
            .Where(account => accountIds.Contains(account.Id))
            .ToDictionaryAsync(account => account.Id, cancellationToken);
        var ownerOf = accounts.Values.ToDictionary(account => account.Id, account => account.UserId);
        // The other jar of a move is named only when the viewer sees it too
        var otherIds = moves.Select(move => move.OtherJarId).OfType<Guid>().Distinct().ToList();
        var otherNames = await FamilyJars.SeenBy(dbContext.Jars.AsNoTracking(), userId, familyId)
            .Where(jar => otherIds.Contains(jar.Id))
            .ToDictionaryAsync(jar => jar.Id, jar => jar.Name, cancellationToken);

        var today = Kyiv.Today(clock);
        var thisMonth = new DateOnly(today.Year, today.Month, 1);
        // A person's own jar is planned in their own month, a family jar in the family's (the owner, 2026-12-10)
        var planned = await dbContext.BudgetMonths.AsNoTracking()
            .Where(plan => plan.UserId == userId && plan.Month == thisMonth)
            .SelectMany(plan => plan.Jars)
            .ToDictionaryAsync(line => line.JarId, line => line.Amount, cancellationToken);
        var familyPlanned = familyId is null
            ? new Dictionary<Guid, decimal>()
            : await dbContext.FamilyBudgetMonths.AsNoTracking()
                .Where(plan => plan.FamilyId == familyId && plan.Month == thisMonth)
                .SelectMany(plan => plan.Jars)
                .ToDictionaryAsync(line => line.JarId, line => line.Amount, cancellationToken);
        var people = jars.Any(jar => jar.IsFamily)
            ? await PeopleAsync(userId, familyId, jars, ownerOf.Values, cancellationToken)
            : [];

        return jars.Select(jar =>
            {
                var own = moves.Where(move => move.JarId == jar.Id).ToList();
                var mine = own.Where(move => ownerOf.GetValueOrDefault(move.AccountId) == userId).ToList();
                decimal? plan = jar.IsFamily
                    ? familyPlanned.TryGetValue(jar.Id, out var forFamily) ? forFamily : null
                    : planned.TryGetValue(jar.Id, out var forMe) ? forMe : null;
                return new JarItem(
                    jar.Id,
                    jar.Name,
                    jar.Icon,
                    jar.Color,
                    jar.Currency,
                    jar.Goal,
                    jar.TargetMonth is { } by ? BudgetBuilder.MonthText(by) : null,
                    jar.Note,
                    JarMoney.SavedIn(own),
                    JarMoney.PlacesOf(mine)
                        .Where(place => accounts.ContainsKey(place.AccountId))
                        .Select(place =>
                        {
                            var account = accounts[place.AccountId];
                            return new JarPlaceItem(
                                account.Id, account.Name, account.Currency, place.Amount, place.AccountAmount);
                        })
                        .ToList(),
                    (jar.IsTaxReserve ? history.Where(move => move.JarId == jar.Id) : own)
                        .Where(move => accounts.ContainsKey(move.AccountId))
                        .OrderByDescending(move => move.Date).ThenByDescending(move => move.CreatedAt)
                        .ThenBy(move => move.Kind)
                        .Select(move => HistoryLine(move, accounts[move.AccountId], userId, jar.Currency, otherNames))
                        .ToList(),
                    plan,
                    // A take-out added to the month's budget (I-053) isn't jar money of the month, nor money earned
                    // before it (B-045); never below zero, as the month's jar money
                    jar.IsTaxReserve
                        ? 0
                        : Math.Max(0, own
                            .Where(move => move.Date >= thisMonth && !move.AddedToBudget && !move.NotCounted)
                            .Sum(move => move.Amount)),
                    jar.ClosedAt,
                    jar.IsFamily ? FamilyOf(jar, userId, own, ownerOf, accounts, people) : null)
                {
                    IsTaxReserve = jar.IsTaxReserve,
                };
            })
            .ToList();
    }

    /// <summary>
    /// Who saves in the family's jars: the family, the viewer first and the others in the order they joined (members),
    /// then anyone else whose accounts have money in them or who started or shared one, with their names.
    /// </summary>
    private async Task<IReadOnlyList<(Guid Id, string Name, bool IsMember)>> PeopleAsync(
        Guid userId,
        Guid? familyId,
        IReadOnlyList<Jar> jars,
        IEnumerable<Guid> owners,
        CancellationToken cancellationToken)
    {
        var members = familyId is null
            ? []
            : (await dbContext.Families.AsNoTracking().Include(family => family.Members)
                .SingleAsync(family => family.Id == familyId, cancellationToken))
            .SeenBy(userId, null) ?? [];
        var ids = members.Concat(owners).Concat(jars.Where(jar => jar.IsFamily).Select(jar => jar.UserId))
            .Distinct().ToList();
        var names = await dbContext.Users.AsNoTracking()
            .Where(user => ids.Contains(user.Id))
            .ToDictionaryAsync(user => user.Id, user => user.DisplayName, cancellationToken);
        return ids.Select(id => (id, names.GetValueOrDefault(id) ?? string.Empty, members.Contains(id))).ToList();
    }

    /// <summary>
    /// A family jar's own part (F-037): who started or shared it, each one's part with where it lies, and whether it can
    /// be the viewer's own again. Everyone in the family is listed, also before they put money in; someone who left only
    /// while they still have money in it (leaving moves their part out, so it adds up to nothing).
    /// </summary>
    private static JarFamilyItem FamilyOf(
        Jar jar,
        Guid userId,
        IReadOnlyList<JarMove> moves,
        IReadOnlyDictionary<Guid, Guid> ownerOf,
        Dictionary<Guid, Account> accounts,
        IReadOnlyList<(Guid Id, string Name, bool IsMember)> people)
    {
        var parts = JarParts.Of(moves, ownerOf).ToDictionary(part => part.PersonId);
        var listed = people
            .Where(person =>
                person.Id == userId
                || person.IsMember
                || (parts.TryGetValue(person.Id, out var part) && part.Amount != 0))
            .Select(person =>
            {
                var part = parts.GetValueOrDefault(person.Id);
                return new JarPersonItem(
                    person.Id,
                    person.Name,
                    person.Id == userId,
                    part?.Amount ?? 0,
                    (part?.Places ?? [])
                        .Select(place => new JarPartPlaceItem(
                            NameFor(accounts[place.AccountId], userId), place.Amount))
                        .ToList());
            })
            .ToList();
        return new JarFamilyItem(
            jar.UserId,
            jar.StartedAsFamily,
            Kyiv.DateOf(jar.SharedAt ?? jar.CreatedAt),
            listed,
            JarParts.OnlyOf(moves, ownerOf, userId));
    }

    /// <summary>An account's name as the viewer may see it: none for another member's Hidden account (Q-018 point 3).</summary>
    private static string? NameFor(Account account, Guid viewerId) =>
        account.UserId != viewerId && account.FamilySees == AccountShare.Hidden ? null : account.Name;

    private static JarMoveItem HistoryLine(
        JarMove move,
        Account account,
        Guid viewerId,
        string jarCurrency,
        IReadOnlyDictionary<Guid, string> otherNames)
    {
        var named = NameFor(account, viewerId) is not null;
        return new JarMoveItem(
            move.Id,
            move.Date,
            move.Kind,
            move.Amount,
            named ? account.Id : null,
            named ? account.Name : null,
            named ? account.Currency : jarCurrency,
            named ? move.AccountAmount : move.Amount,
            move.OtherJarId,
            move.OtherJarId is { } other ? otherNames.GetValueOrDefault(other) : null,
            move.Month is { } month ? BudgetBuilder.MonthText(month) : null,
            account.UserId,
            move.NotCounted);
    }
}
