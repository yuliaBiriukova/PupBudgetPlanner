using PupBudgetPlanner.Domain.Budgets;
using PupBudgetPlanner.Domain.Jars;

namespace PupBudgetPlanner.Domain.Tests.Jars;

public sealed class JarTests
{
    private static readonly Guid Person = Guid.CreateVersion7();
    private static readonly Guid Deposit = Guid.CreateVersion7();
    private static readonly Guid MonoBlack = Guid.CreateVersion7();
    private static readonly Guid Dollars = Guid.CreateVersion7();
    private static readonly DateTimeOffset Now = new(2026, 11, 17, 9, 0, 0, TimeSpan.Zero);
    private static readonly DateOnly Today = new(2026, 11, 17);

    private static JarMove Move(Guid account, decimal amount, decimal? accountAmount = null) =>
        JarMove.Of(Guid.Empty, account, Today, JarMoveKind.PutIn, amount, accountAmount ?? amount, Now);

    [Fact]
    public void A_jar_keeps_a_trimmed_name_a_whole_goal_and_the_first_day_of_its_month()
    {
        var jar = Jar.Create(
            Person,
            new JarDetails("  Car ", JarIcon.Car, JarColor.Blue, "UAH", 399_999.6m, new DateOnly(2027, 12, 15), "  "),
            Now);

        jar.Name.Should().Be("Car");
        jar.Goal.Should().Be(400_000);
        jar.TargetMonth.Should().Be(new DateOnly(2027, 12, 1));
        jar.Note.Should().BeNull();
        jar.IsClosed.Should().BeFalse();
    }

    [Fact]
    public void A_closed_jar_keeps_the_moment_it_was_first_closed()
    {
        var jar = Jar.Create(Person, new JarDetails("Car", JarIcon.Car, JarColor.Blue, "UAH", null, null, null), Now);

        jar.Close(Now);
        jar.Close(Now.AddDays(1));

        jar.ClosedAt.Should().Be(Now);
        jar.IsClosed.Should().BeTrue();
    }

    [Fact]
    public void Saved_is_what_went_in_less_what_came_out()
    {
        JarMoney.SavedIn([Move(Deposit, 120_000), Move(MonoBlack, 22_000), Move(MonoBlack, -4_000)])
            .Should().Be(138_000);
    }

    [Fact]
    public void A_jars_money_lies_per_account_biggest_first_without_the_accounts_it_all_went_back_to()
    {
        var places = JarMoney.PlacesOf(
            [Move(MonoBlack, 22_000), Move(Deposit, 120_000), Move(MonoBlack, -4_000), Move(Dollars, 500), Move(Dollars, -500)]);

        places.Should().Equal(new JarPlace(Deposit, 120_000, 120_000), new JarPlace(MonoBlack, 18_000, 18_000));
    }

    [Fact]
    public void An_accounts_jar_money_is_in_its_own_currency()
    {
        // $100 went into a hryvnia jar as 4 135 ₴: the dollar account has $100 of it in jars
        var inJars = JarMoney.InJarsOf([Move(Dollars, 4_135, 100), Move(MonoBlack, 50_000)]);

        inJars.Should().BeEquivalentTo(new Dictionary<Guid, decimal> { [Dollars] = 100, [MonoBlack] = 50_000 });
    }

    [Fact]
    public void Taking_out_part_takes_its_share_of_the_account_amount_and_all_of_it_leaves_nothing()
    {
        // $300 went in as 12 405 ₴ at one rate
        var place = new JarPlace(Dollars, 12_405, 300);

        JarMoney.AccountShareOf(place, 4_135).Should().Be(100);
        JarMoney.AccountShareOf(place, 12_405).Should().Be(300);
    }

    private static (JarMove Move, decimal InMonth) Of(
        JarMoveKind kind, DateOnly date, decimal amount, DateOnly? month = null) =>
        (JarMove.Of(Guid.Empty, Deposit, date, kind, amount, amount, Now, month: month), amount);

    [Fact]
    public void The_months_jar_money_is_put_in_less_taken_out_and_its_own_saved_money()
    {
        var november = new DateOnly(2026, 11, 1);
        var moves = new[]
        {
            Of(JarMoveKind.PutIn, new DateOnly(2026, 11, 3), 15_000),
            Of(JarMoveKind.TakeOut, new DateOnly(2026, 11, 20), -2_000),
            // November's saved money, put in on the 2nd of December, is November's
            Of(JarMoveKind.SavedMoney, new DateOnly(2026, 12, 2), 4_000, november),
            // Between jars, another month's put in and another month's saved money don't count
            Of(JarMoveKind.MovedIn, new DateOnly(2026, 11, 5), 7_000),
            Of(JarMoveKind.MovedOut, new DateOnly(2026, 11, 5), -7_000),
            Of(JarMoveKind.PutIn, new DateOnly(2026, 10, 31), 9_000),
            Of(JarMoveKind.PutIn, new DateOnly(2026, 12, 1), 9_000),
            Of(JarMoveKind.SavedMoney, new DateOnly(2026, 11, 2), 3_000, november.AddMonths(-1)),
        };

        JarMoney.PutInDuring(november, moves).Should().Be(15_000 - 2_000 + 4_000);
    }

    [Fact]
    public void A_months_plan_for_a_jar_counts_its_saved_money_whenever_it_went_in_and_the_rest_by_its_day()
    {
        // B-053: December's saved 3 000 ₴ went in on the 1st of January, when 500 ₴ more came from another jar
        var december = new DateOnly(2026, 12, 1);
        var january = new DateOnly(2027, 1, 1);
        JarMove[] moves =
        [
            Of(JarMoveKind.PutIn, new DateOnly(2026, 12, 31), 1_000).Move,
            Of(JarMoveKind.TakeOut, new DateOnly(2026, 12, 31), -200).Move,
            Of(JarMoveKind.SavedMoney, january, 3_000, december).Move,
            Of(JarMoveKind.MovedIn, january, 500).Move,
            // Left out of the plans: added to the month's budget (I-053), and earned earlier (B-045)
            Of(JarMoveKind.TakeOut, january, -400, january).Move,
            JarMove.Of(Guid.Empty, Deposit, january, JarMoveKind.PutIn, 9_000, 9_000, Now, notCounted: true),
        ];

        JarMoney.SetAsideIn(december, moves).Should().Be(1_000 - 200 + 3_000);
        JarMoney.SetAsideIn(january, moves).Should().Be(500);
        JarMoney.SetAsideIn(january, [Of(JarMoveKind.TakeOut, january, -5_000).Move]).Should().Be(0);
    }

    [Fact]
    public void Taking_out_old_savings_doesnt_make_the_months_jar_money_less_than_nothing()
    {
        var november = new DateOnly(2026, 11, 1);

        JarMoney.PutInDuring(
                november,
                [Of(JarMoveKind.PutIn, new DateOnly(2026, 11, 3), 1_000),
                    Of(JarMoveKind.TakeOut, new DateOnly(2026, 11, 4), -5_000)])
            .Should().Be(0);
    }


    [Fact]
    public void Money_taken_out_to_the_months_budget_isnt_the_months_jar_money()
    {
        // I-053: 12 000 ₴ put into New laptop in December, all 32 000 ₴ taken out to spend: the budget is raised by
        // 32 000 ₴ instead, so the month still set 12 000 ₴ aside
        var december = new DateOnly(2026, 12, 1);
        var moves = new[]
        {
            Of(JarMoveKind.PutIn, new DateOnly(2026, 12, 2), 12_000),
            Of(JarMoveKind.TakeOut, new DateOnly(2026, 12, 3), -32_000, december),
        };

        moves[1].Move.AddedToBudget.Should().BeTrue();
        moves[0].Move.AddedToBudget.Should().BeFalse();
        JarMoney.PutInDuring(december, moves).Should().Be(12_000);
    }

    [Fact]
    public void Money_earned_before_the_month_isnt_its_jar_money_until_it_is_counted_again()
    {
        // B-045: 300 000 ₴ of earlier money and 15 000 ₴ of December's own put into a jar in December
        var december = new DateOnly(2026, 12, 1);
        var earlier = JarMove.Of(
            Guid.Empty, Deposit, december, JarMoveKind.PutIn, 300_000, 300_000, Now, notCounted: true);
        var moves = new[] { (earlier, 300_000m), Of(JarMoveKind.PutIn, december, 15_000) };

        JarMoney.PutInDuring(december, moves).Should().Be(15_000);
        JarMoney.SavedIn(moves.Select(row => row.Item1)).Should().Be(315_000);

        earlier.LeaveOutOfMonth(false);
        JarMoney.PutInDuring(december, moves).Should().Be(315_000);
    }

    [Fact]
    public void Only_money_put_in_is_left_out_of_the_month()
    {
        var takenOut = JarMove.Of(
            Guid.Empty, Deposit, new DateOnly(2026, 12, 1), JarMoveKind.TakeOut, -5_000, -5_000, Now, notCounted: true);
        takenOut.NotCounted.Should().BeFalse();

        takenOut.LeaveOutOfMonth(true);
        takenOut.NotCounted.Should().BeFalse();
    }

    [Fact]
    public void A_plain_take_out_still_counts_against_the_months_jar_money()
    {
        var december = new DateOnly(2026, 12, 1);

        JarMoney.PutInDuring(
                december,
                [Of(JarMoveKind.PutIn, new DateOnly(2026, 12, 2), 12_000),
                    Of(JarMoveKind.TakeOut, new DateOnly(2026, 12, 3), -5_000)])
            .Should().Be(7_000);
    }
    [Fact]
    public void Moves_are_whole()
    {
        var move = JarMove.Of(Guid.Empty, Dollars, Today, JarMoveKind.PutIn, 4_135.4m, 99.5m, Now);

        move.Amount.Should().Be(4_135);
        move.AccountAmount.Should().Be(100);
    }

    [Fact]
    public void A_month_plans_jars_in_the_order_they_were_planned_and_a_new_month_copies_them()
    {
        var car = Guid.CreateVersion7();
        var laptop = Guid.CreateVersion7();
        var october = BudgetMonth.Start(Person, new DateOnly(2026, 10, 1), Now);
        october.SetJar(car, 15_000.4m);
        october.SetJar(laptop, 12_000);
        october.SetJar(car, 14_000);

        var november = BudgetMonth.Start(Person, new DateOnly(2026, 11, 1), Now, october);

        november.Jars.OrderBy(jar => jar.Order).Select(jar => (jar.JarId, jar.Amount))
            .Should().Equal((car, 14_000m), (laptop, 12_000m));
        november.PlanAt("UAH").Jars.Should().HaveCount(2);

        november.SetJar(car, null);
        november.Jars.Select(jar => jar.JarId).Should().Equal(laptop);
    }
}
