using PupBudgetPlanner.Domain.Jars;

namespace PupBudgetPlanner.Domain.Tests.Jars;

/// <summary>I-056: each person's own order of the jars they see.</summary>
public sealed class JarOrderTests
{
    private static readonly Guid Olena = Guid.CreateVersion7();
    private static readonly Guid Family = Guid.CreateVersion7();
    private static readonly DateTimeOffset Start = new(2026, 12, 1, 9, 0, 0, TimeSpan.Zero);

    private readonly Jar car = NewJar("Car", 0);
    private readonly Jar laptop = NewJar("Laptop", 2);
    private readonly Jar italy = NewJar("Italy", 1, Family);

    [Fact]
    public void Before_a_jar_is_moved_the_familys_come_first_then_the_persons_own_oldest_first() =>
        JarOrder.Sort([laptop, car, italy], new Dictionary<Guid, int>()).Should().Equal(italy, car, laptop);

    [Fact]
    public void Moved_jars_are_in_the_persons_order_with_the_familys_between_their_own() =>
        JarOrder.Sort([italy, car, laptop], Places(laptop, italy, car)).Should().Equal(laptop, italy, car);

    [Fact]
    public void Jars_without_a_place_come_last_the_newest_at_the_end()
    {
        var gift = NewJar("Gift", 3, Family);

        JarOrder.Sort([gift, laptop, car, italy], Places(italy, car)).Should().Equal(italy, car, laptop, gift);
    }

    [Fact]
    public void An_old_jar_shared_with_the_family_today_is_new_to_the_other_members()
    {
        car.ShareWith(Family, Start.AddDays(5));

        JarOrder.Sort([car, italy, laptop], Places(italy)).Should().Equal(italy, laptop, car);
    }

    [Fact]
    public void The_asked_order_is_kept() =>
        JarOrder.Of([laptop.Id, car.Id, italy.Id], [car.Id, italy.Id, laptop.Id])
            .Should().Equal(laptop.Id, car.Id, italy.Id);

    [Fact]
    public void Someone_elses_jar_is_left_out_and_a_jar_the_asker_didnt_know_of_stays_last() =>
        JarOrder.Of([laptop.Id, Guid.CreateVersion7(), car.Id], [car.Id, laptop.Id, italy.Id])
            .Should().Equal(laptop.Id, car.Id, italy.Id);

    private static Dictionary<Guid, int> Places(params Jar[] jars) =>
        jars.Select((jar, index) => (jar.Id, index)).ToDictionary(place => place.Id, place => place.index);

    private static Jar NewJar(string name, int day, Guid? familyId = null) =>
        Jar.Create(
            Olena, new JarDetails(name, JarIcon.Car, JarColor.Blue, "UAH", null, null, null), Start.AddDays(day), familyId);
}
