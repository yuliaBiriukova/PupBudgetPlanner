using Microsoft.EntityFrameworkCore;
using Npgsql;
using PupBudgetPlanner.Application.Access;
using PupBudgetPlanner.Application.Families;
using PupBudgetPlanner.Domain.Families;
using PupBudgetPlanner.Domain.Invitations;
using PupBudgetPlanner.Infrastructure.Access;
using PupBudgetPlanner.Infrastructure.Budgets;
using PupBudgetPlanner.Infrastructure.Categories;
using PupBudgetPlanner.Infrastructure.Jars;
using PupBudgetPlanner.Infrastructure.Persistence;

namespace PupBudgetPlanner.Infrastructure.Families;

internal sealed class FamilyService(AppDbContext dbContext, TimeProvider clock) : IFamilyService
{
    public async Task<FamilyView?> GetAsync(Guid userId, CancellationToken cancellationToken)
    {
        var family = await FamilyOfAsync(userId, tracked: false, cancellationToken);
        if (family is null)
        {
            return null;
        }

        var memberIds = family.Members.Select(m => m.UserId).ToList();
        var people = await dbContext.Users.AsNoTracking()
            .Where(user => memberIds.Contains(user.Id))
            .Select(user => new { user.Id, user.DisplayName, user.FamilySeesTransactions })
            .ToDictionaryAsync(user => user.Id, cancellationToken);
        // Who keeps an account or a category from the others (F-030): the family views say so
        var keepAccounts = await dbContext.Accounts.AsNoTracking()
            .Where(account => memberIds.Contains(account.UserId) && account.FamilySees != AccountShare.Everything)
            .Select(account => account.UserId)
            .Distinct()
            .ToListAsync(cancellationToken);
        var keepCategories = await (
                from category in dbContext.Categories
                join categoryGroup in dbContext.CategoryGroups on category.GroupId equals categoryGroup.Id
                where category.IsPrivate && memberIds.Contains(categoryGroup.UserId)
                select categoryGroup.UserId)
            .Union(dbContext.CategoryGroups
                .Where(categoryGroup => categoryGroup.IsPrivate && memberIds.Contains(categoryGroup.UserId))
                .Select(categoryGroup => categoryGroup.UserId))
            .Distinct()
            .ToListAsync(cancellationToken);

        var members = family.Members
            .OrderByDescending(m => family.IsOwner(m.UserId))
            .ThenBy(m => m.JoinedAt)
            .Select(m =>
            {
                var person = people.GetValueOrDefault(m.UserId);
                var transactions = person?.FamilySeesTransactions ?? TransactionShare.Every;
                return new FamilyMemberItem(
                    m.UserId,
                    person?.DisplayName ?? string.Empty,
                    family.IsOwner(m.UserId),
                    m.UserId == userId,
                    family.StartedBy(m.UserId),
                    m.JoinedAt,
                    transactions,
                    transactions == TransactionShare.Totals ||
                    keepAccounts.Contains(m.UserId) ||
                    keepCategories.Contains(m.UserId));
            })
            .ToList();

        return new FamilyView(family.Id, family.Name, family.CreatedAt, family.IsOwner(userId), members);
    }

    public async Task<(FamilyActionOutcome Outcome, IReadOnlyList<InvitationItem> Invitations)> InvitationsAsync(
        Guid userId, CancellationToken cancellationToken)
    {
        var (outcome, familyId) = await OwnersFamilyAsync(userId, cancellationToken);
        return familyId is { } id
            ? (outcome, await InvitationLinks.ListAsync(dbContext, i => i.FamilyId == id, clock.GetUtcNow(), cancellationToken))
            : (outcome, []);
    }

    public async Task<(FamilyActionOutcome Outcome, InvitationsChanged Changed)> CancelInvitationsAsync(
        Guid userId, InvitationsRequest request, CancellationToken cancellationToken)
    {
        var (outcome, familyId) = await OwnersFamilyAsync(userId, cancellationToken);
        return familyId is { } id
            ? (outcome, await InvitationLinks.CancelAsync(
                dbContext.Invitations.Where(i => i.FamilyId == id), request, clock.GetUtcNow(), cancellationToken))
            : (outcome, new InvitationsChanged(0));
    }

    public async Task<(FamilyActionOutcome Outcome, InvitationsChanged Changed)> DeleteInvitationsAsync(
        Guid userId, InvitationsRequest request, CancellationToken cancellationToken)
    {
        var (outcome, familyId) = await OwnersFamilyAsync(userId, cancellationToken);
        return familyId is { } id
            ? (outcome, await InvitationLinks.DeleteAsync(
                dbContext.Invitations.Where(i => i.FamilyId == id), request, cancellationToken))
            : (outcome, new InvitationsChanged(0));
    }

    /// <summary>The family whose links the person may see and change: their own, when they are its owner.</summary>
    private async Task<(FamilyActionOutcome Outcome, Guid? FamilyId)> OwnersFamilyAsync(
        Guid userId, CancellationToken cancellationToken)
    {
        var family = await FamilyOfAsync(userId, tracked: false, cancellationToken);
        return family is null ? (FamilyActionOutcome.NoFamily, null)
            : !family.IsOwner(userId) ? (FamilyActionOutcome.NotOwner, null)
            : (FamilyActionOutcome.Done, family.Id);
    }

    public async Task<FamilyActionOutcome> StartAsync(
        Guid userId, StartFamilyRequest request, CancellationToken cancellationToken)
    {
        if (await InAFamilyAsync(userId, cancellationToken))
        {
            return FamilyActionOutcome.AlreadyInFamily;
        }

        dbContext.Families.Add(Family.Start(userId, request.Name, clock.GetUtcNow()));
        return await SavedAsync(cancellationToken) ? FamilyActionOutcome.Done : FamilyActionOutcome.AlreadyInFamily;
    }

    public Task<FamilyActionOutcome> RenameAsync(
        Guid userId, RenameFamilyRequest request, CancellationToken cancellationToken) =>
        ChangeAsync(userId, family => family.Rename(userId, request.Name), cancellationToken);

    public async Task<(FamilyActionOutcome Outcome, CreatedInvitation? Invitation)> InviteAsync(
        Guid userId, CreateInvitationRequest request, CancellationToken cancellationToken)
    {
        var family = await FamilyOfAsync(userId, tracked: false, cancellationToken);
        if (family is null)
        {
            return (FamilyActionOutcome.NoFamily, null);
        }

        if (!family.IsOwner(userId))
        {
            return (FamilyActionOutcome.NotOwner, null);
        }

        var token = InvitationToken.New();
        var invitation = Invitation.Create(
            InvitationToken.Hash(token), request.Note, userId, clock.GetUtcNow(), family.Id);
        dbContext.Invitations.Add(invitation);
        await dbContext.SaveChangesAsync(cancellationToken);

        return (FamilyActionOutcome.Done, new CreatedInvitation(invitation.Id, token, invitation.Note, invitation.ExpiresAt));
    }

    public async Task<FamilyActionOutcome> CancelInvitationAsync(
        Guid userId, Guid invitationId, CancellationToken cancellationToken)
    {
        var family = await FamilyOfAsync(userId, tracked: false, cancellationToken);
        if (family is null)
        {
            return FamilyActionOutcome.NoFamily;
        }

        if (!family.IsOwner(userId))
        {
            return FamilyActionOutcome.NotOwner;
        }

        var invitation = await dbContext.Invitations
            .SingleOrDefaultAsync(i => i.Id == invitationId && i.FamilyId == family.Id, cancellationToken);
        if (invitation is null)
        {
            return FamilyActionOutcome.NotFound;
        }

        if (!invitation.Cancel(clock.GetUtcNow()))
        {
            return FamilyActionOutcome.NotWaiting;
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        return FamilyActionOutcome.Done;
    }

    /// <summary>The one taken out keeps their categories, as their own (F-035).</summary>
    public async Task<FamilyActionOutcome> RemoveAsync(
        Guid userId, Guid memberId, CancellationToken cancellationToken)
    {
        await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);
        var joined = await dbContext.FamilyMembers.AsNoTracking()
            .Where(member => member.UserId == memberId)
            .Select(member => new { member.FamilyId, member.JoinedAt })
            .SingleOrDefaultAsync(cancellationToken);
        var outcome = await ChangeAsync(userId, family => family.Remove(userId, memberId), cancellationToken);
        if (outcome == FamilyActionOutcome.Done)
        {
            // Their spending still counts in the family's budget until today (F-036)
            await FamilyDepartures.RecordAsync(
                dbContext, joined!.FamilyId, memberId, joined.JoinedAt, clock.GetUtcNow(), cancellationToken);
            await FamilyCategoryLinks.LeaveAsync(dbContext, [memberId], cancellationToken);
            // Their part of the family's jars stays theirs, in jars of their own with the same names (Q-018 point 4)
            await FamilyJars.LeaveAsync(dbContext, joined.FamilyId, memberId, keep: true, clock, cancellationToken);
            await transaction.CommitAsync(cancellationToken);
        }

        return outcome;
    }

    public async Task<FamilyActionOutcome> LeaveAsync(
        Guid userId, LeaveFamilyRequest request, CancellationToken cancellationToken)
    {
        var family = await FamilyOfAsync(userId, tracked: true, cancellationToken);
        if (family is null)
        {
            return FamilyActionOutcome.NoFamily;
        }

        // The one who leaves keeps their categories, as their own (F-035)
        var joinedAt = family.Members.FirstOrDefault(member => member.UserId == userId)?.JoinedAt;
        switch (family.Leave(userId, request.NewOwnerId))
        {
            case LeaveOutcome.Left or LeaveOutcome.HandedOver:
                await using (var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken))
                {
                    await dbContext.SaveChangesAsync(cancellationToken);
                    // Their spending still counts in the family's budget until today (F-036)
                    await FamilyDepartures.RecordAsync(
                        dbContext, family.Id, userId, joinedAt!.Value, clock.GetUtcNow(), cancellationToken);
                    await FamilyCategoryLinks.LeaveAsync(dbContext, [userId], cancellationToken);
                    // Their part of the family's jars: a jar of their own, or freed (Q-018 point 4)
                    await FamilyJars.LeaveAsync(
                        dbContext, family.Id, userId, request.KeepJarParts, clock, cancellationToken);
                    await transaction.CommitAsync(cancellationToken);
                }

                return FamilyActionOutcome.Done;
            case LeaveOutcome.Emptied:
                await using (var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken))
                {
                    // The last one keeps the family's jars as their own (Q-018 point 4)
                    await FamilyJars.KeepAllAsync(dbContext, family.Id, userId, cancellationToken);
                    await FamilyCleanup.DeleteAsync(dbContext, family, clock.GetUtcNow(), cancellationToken);
                    await FamilyCategoryLinks.LeaveAsync(dbContext, [userId], cancellationToken);
                    await transaction.CommitAsync(cancellationToken);
                }

                return FamilyActionOutcome.Done;
            case LeaveOutcome.NotMember:
                return FamilyActionOutcome.NoFamily;
            default:
                return FamilyActionOutcome.NewOwnerNeeded;
        }
    }

    public async Task<MoneyScope?> ScopeAsync(Guid userId, Who who, CancellationToken cancellationToken)
    {
        if (who.IsMe || who.PersonId == userId)
        {
            return MoneyScope.Own(userId);
        }

        var family = await FamilyOfAsync(userId, tracked: false, cancellationToken);
        return family?.SeenBy(userId, who.PersonId) is { } people
            ? new MoneyScope(userId, people) { Kept = await KeptAsync(userId, people, cancellationToken) }
            : null;
    }

    /// <summary>What the others among <paramref name="people"/> keep from the viewer, from their settings (F-030).</summary>
    private async Task<KeptFromFamily> KeptAsync(
        Guid viewerId, IReadOnlyList<Guid> people, CancellationToken cancellationToken)
    {
        var others = people.Where(person => person != viewerId).ToList();
        if (others.Count == 0)
        {
            return KeptFromFamily.Nothing;
        }

        var accounts = await dbContext.Accounts.AsNoTracking()
            .Where(account => others.Contains(account.UserId) && account.FamilySees != AccountShare.Everything)
            .Select(account => new KeptAccount(account.Id, account.UserId, account.FamilySees))
            .ToListAsync(cancellationToken);
        var categories = await (
                from category in dbContext.Categories
                join categoryGroup in dbContext.CategoryGroups on category.GroupId equals categoryGroup.Id
                where (category.IsPrivate || categoryGroup.IsPrivate) && others.Contains(categoryGroup.UserId)
                select new KeptCategory(category.Id, categoryGroup.UserId))
            .ToListAsync(cancellationToken);
        var groups = await dbContext.CategoryGroups.AsNoTracking()
            .Where(categoryGroup => categoryGroup.IsPrivate && others.Contains(categoryGroup.UserId))
            .Select(categoryGroup => new KeptGroup(categoryGroup.Id, categoryGroup.UserId))
            .ToListAsync(cancellationToken);
        var totalsOnly = await dbContext.Users.AsNoTracking()
            .Where(user => others.Contains(user.Id) && user.FamilySeesTransactions == TransactionShare.Totals)
            .Select(user => user.Id)
            .ToListAsync(cancellationToken);

        return KeptFromFamily.For(viewerId, accounts, categories, totalsOnly, groups);
    }

    public async Task<FamilyActionOutcome> JoinAsync(
        Guid userId, JoinFamilyRequest request, CancellationToken cancellationToken)
    {
        if (await InAFamilyAsync(userId, cancellationToken))
        {
            return FamilyActionOutcome.AlreadyInFamily;
        }

        var now = clock.GetUtcNow();
        await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);

        var used = await FamilyCleanup.UseLinkAsync(
            dbContext, InvitationToken.Hash(request.Token), userId, now, createdAccount: false, cancellationToken);
        var family = used?.FamilyId is { } familyId
            ? await dbContext.Families.Include(f => f.Members).SingleOrDefaultAsync(f => f.Id == familyId, cancellationToken)
            : null;
        if (family is null)
        {
            // Disposing the transaction without committing leaves the link as it was
            return FamilyActionOutcome.InvitationGone;
        }

        family.Join(userId, now);
        if (!await SavedAsync(cancellationToken))
        {
            return FamilyActionOutcome.AlreadyInFamily;
        }

        await FamilyCategoryLinks.JoinAsync(dbContext, userId, cancellationToken);

        await transaction.CommitAsync(cancellationToken);
        return FamilyActionOutcome.Done;
    }

    /// <summary>Loads the person's family, applies <paramref name="change"/> and saves it when it was done.</summary>
    private async Task<FamilyActionOutcome> ChangeAsync(
        Guid userId, Func<Family, FamilyOutcome> change, CancellationToken cancellationToken)
    {
        var family = await FamilyOfAsync(userId, tracked: true, cancellationToken);
        if (family is null)
        {
            return FamilyActionOutcome.NoFamily;
        }

        var outcome = change(family);
        if (outcome == FamilyOutcome.Done)
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        return outcome switch
        {
            FamilyOutcome.Done => FamilyActionOutcome.Done,
            FamilyOutcome.NotOwner => FamilyActionOutcome.NotOwner,
            FamilyOutcome.IsOwner => FamilyActionOutcome.IsOwner,
            _ => FamilyActionOutcome.NotFound,
        };
    }

    private Task<Family?> FamilyOfAsync(Guid userId, bool tracked, CancellationToken cancellationToken)
    {
        var families = tracked ? dbContext.Families : dbContext.Families.AsNoTracking();
        return families.Include(f => f.Members)
            .SingleOrDefaultAsync(f => f.Members.Any(m => m.UserId == userId), cancellationToken);
    }

    private Task<bool> InAFamilyAsync(Guid userId, CancellationToken cancellationToken) =>
        dbContext.FamilyMembers.AnyAsync(m => m.UserId == userId, cancellationToken);

    /// <summary>Saves; false when the person got into a family at the same moment (the one-family index).</summary>
    private async Task<bool> SavedAsync(CancellationToken cancellationToken)
    {
        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
            return true;
        }
        catch (DbUpdateException exception) when (exception.InnerException is PostgresException
        {
            SqlState: PostgresErrorCodes.UniqueViolation,
            ConstraintName: FamilyMemberConfiguration.OneFamilyIndex,
        })
        {
            return false;
        }
    }
}
