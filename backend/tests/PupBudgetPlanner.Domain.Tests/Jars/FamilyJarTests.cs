using PupBudgetPlanner.Domain.Budgets;
using PupBudgetPlanner.Domain.Jars;

namespace PupBudgetPlanner.Domain.Tests.Jars;

/// <summary>F-037: a jar the family saves in, each one's part on their own accounts.</summary>
public sealed class FamilyJarTests
{
    private static readonly Guid Olena = Guid.CreateVersion7();
    private static readonly Guid Andriy = Guid.CreateVersion7();
    private static readonly Guid Family = Guid.CreateVersion7();
    private static readonly Guid Deposit = Guid.CreateVersion7();
    private static readonly Guid SalaryCard = Guid.CreateVersion7();
    private static readonly Guid HiddenCard = Guid.CreateVersion7();
    private static readonly DateTimeOffset Now = new(2026, 12, 10, 9, 0, 0, TimeSpan.Zero);
    private static readonly DateOnly Today = new(2026, 12, 10);

    private static readonly IReadOnlyDictionary<Guid, Guid> OwnerOf = new Dictionary<Guid, Guid>
    {
        [Deposit] = Olena, [SalaryCard] = Andriy, [HiddenCard] = Andriy,
    };

    private static readonly JarDetails Apartment =
        new("Apartment", JarIcon.Home, JarColor.Blue, "UAH", 600_000, new DateOnly(2028, 6, 1), null);

    private static JarMove Move(Guid account, decimal amount, JarMoveKind kind = JarMoveKind.PutIn) =>
        JarMove.Of(Guid.Empty, account, Today, kind, amount, amount, Now);

    [Fact]
    public void A_jar_started_as_the_familys_says_so_and_when()
    {
        var jar = Jar.Create(Olena, Apartment, Now, Family);

        jar.IsFamily.Should().BeTrue();
        jar.FamilyId.Should().Be(Family);
        jar.SharedAt.Should().Be(Now);
        jar.StartedAsFamily.Should().BeTrue();
    }

    [Fact]
    public void A_jar_of_ones_own_shared_later_keeps_who_shared_it_and_when()
    {
        var jar = Jar.Create(Olena, Apartment, Now.AddMonths(-11));

        jar.ShareWith(Family, Now);

        jar.IsFamily.Should().BeTrue();
        jar.UserId.Should().Be(Olena);
        jar.StartedAsFamily.Should().BeFalse();
        jar.SharedAt.Should().Be(Now);
    }

    [Fact]
    public void A_family_jar_made_ones_own_is_no_longer_the_familys()
    {
        var jar = Jar.Create(Andriy, Apartment, Now, Family);

        jar.MakeOwn(Olena);

        jar.IsFamily.Should().BeFalse();
        jar.UserId.Should().Be(Olena);
        jar.SharedAt.Should().BeNull();
    }

    [Fact]
    public void Each_ones_part_is_what_lies_on_their_own_accounts_biggest_first()
    {
        var parts = JarParts.Of(
            [Move(Deposit, 100_000), Move(SalaryCard, 50_000), Move(HiddenCard, 25_000), Move(SalaryCard, 10_000)],
            OwnerOf);

        parts.Should().HaveCount(2);
        parts[0].PersonId.Should().Be(Olena);
        parts[0].Amount.Should().Be(100_000);
        parts[1].PersonId.Should().Be(Andriy);
        parts[1].Amount.Should().Be(85_000);
        parts[1].Places.Should().Equal(new JarPlace(SalaryCard, 60_000, 60_000), new JarPlace(HiddenCard, 25_000, 25_000));
    }

    [Fact]
    public void Taking_out_lowers_only_ones_own_part()
    {
        var parts = JarParts.Of(
            [Move(Deposit, 100_000), Move(SalaryCard, 60_000), Move(Deposit, -30_000, JarMoveKind.TakeOut)], OwnerOf);

        parts.Single(part => part.PersonId == Olena).Amount.Should().Be(70_000);
        parts.Single(part => part.PersonId == Andriy).Amount.Should().Be(60_000);
    }

    [Fact]
    public void It_can_be_ones_own_again_only_while_nobody_else_has_put_money_in()
    {
        JarParts.OnlyOf([Move(Deposit, 100_000)], OwnerOf, Olena).Should().BeTrue();
        JarParts.OnlyOf([], OwnerOf, Olena).Should().BeTrue();
        JarParts.OnlyOf([Move(Deposit, 100_000), Move(SalaryCard, 1)], OwnerOf, Olena).Should().BeFalse();
        // Put in and taken out again still counts as having put money in (Q-018 point 2)
        JarParts.OnlyOf(
                [Move(Deposit, 100_000), Move(SalaryCard, 5_000), Move(SalaryCard, -5_000, JarMoveKind.TakeOut)],
                OwnerOf,
                Olena)
            .Should().BeFalse();
    }

    [Fact]
    public void Leaving_with_ones_part_moves_it_into_a_jar_of_ones_own_on_the_same_accounts()
    {
        var familyJar = Guid.CreateVersion7();
        var ownJar = Guid.CreateVersion7();
        var places = new[] { new JarPlace(SalaryCard, 60_000, 60_000), new JarPlace(HiddenCard, 25_000, 600) };

        var moves = JarParts.Leaving(familyJar, places, ownJar, Today, Now);

        moves.Should().HaveCount(4);
        moves.Where(move => move.JarId == familyJar).Should().OnlyContain(move =>
            move.Kind == JarMoveKind.MovedOut && move.OtherJarId == ownJar);
        moves.Where(move => move.JarId == ownJar).Should().OnlyContain(move =>
            move.Kind == JarMoveKind.MovedIn && move.OtherJarId == familyJar);
        JarMoney.SavedIn(moves.Where(move => move.JarId == familyJar)).Should().Be(-85_000);
        JarMoney.PlacesOf(moves.Where(move => move.JarId == ownJar))
            .Should().BeEquivalentTo(places);
    }

    [Fact]
    public void Leaving_without_it_frees_ones_part_on_the_same_accounts()
    {
        var familyJar = Guid.CreateVersion7();

        var moves = JarParts.Leaving(familyJar, [new JarPlace(SalaryCard, 60_000, 60_000)], null, Today, Now);

        moves.Should().ContainSingle().Which.Should().Match<JarMove>(move =>
            move.Kind == JarMoveKind.TakeOut && move.Amount == -60_000 && move.AccountId == SalaryCard &&
            move.JarId == familyJar);
    }

    [Fact]
    public void A_jar_of_ones_own_kept_on_leaving_has_the_family_jars_details()
    {
        var jar = Jar.Create(Andriy, Apartment with { Note = "Two rooms" }, Now, Family);

        var own = Jar.Create(Olena, jar.Details, Now);

        own.Details.Should().Be(jar.Details);
        own.IsFamily.Should().BeFalse();
    }

    [Fact]
    public void The_familys_month_plans_its_jars_within_the_total_a_jar_in_another_currency_at_its_rate()
    {
        var jarInDollars = Guid.CreateVersion7();
        var apartment = Guid.CreateVersion7();
        var plan = FamilyBudgetMonth.Start(Family, new DateOnly(2026, 12, 1), Now);

        plan.SetTotal(50_000, "UAH");
        plan.SetJar(apartment, 20_000);
        plan.SetJar(jarInDollars, 500);

        var rules = plan.PlanAt("UAH", null, new Dictionary<Guid, decimal> { [jarInDollars] = 41.35m });
        rules.Jars[apartment].Should().Be(20_000);
        rules.Jars[jarInDollars].Should().Be(20_675);
        rules.Overflows([]).Should().BeEmpty();
        plan.Jars.Select(jar => jar.Order).Should().Equal(0, 1);

        plan.SetJar(apartment, 30_000);
        plan.PlanAt("UAH", null, new Dictionary<Guid, decimal> { [jarInDollars] = 41.35m }).Overflows([])
            .Should().ContainSingle().Which.IsTotal.Should().BeTrue();

        plan.SetJar(apartment, null);
        plan.Jars.Should().ContainSingle().Which.JarId.Should().Be(jarInDollars);
    }

    [Fact]
    public void A_new_month_of_the_family_starts_with_the_last_ones_jars()
    {
        var apartment = Guid.CreateVersion7();
        var last = FamilyBudgetMonth.Start(Family, new DateOnly(2026, 11, 1), Now);
        last.SetJar(apartment, 20_000);

        var next = FamilyBudgetMonth.Start(Family, new DateOnly(2026, 12, 1), Now, last);

        next.Jars.Should().ContainSingle().Which.Should().Match<FamilyJarBudget>(jar =>
            jar.JarId == apartment && jar.Amount == 20_000 && jar.FamilyBudgetMonthId == next.Id);
    }
}
