using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PupBudgetPlanner.Domain.Accounts;
using PupBudgetPlanner.Domain.Budgets;
using PupBudgetPlanner.Domain.Families;
using PupBudgetPlanner.Domain.Jars;
using PupBudgetPlanner.Infrastructure.Identity;

namespace PupBudgetPlanner.Infrastructure.Persistence;

internal sealed class JarConfiguration : IEntityTypeConfiguration<Jar>
{
    /// <summary>Longest <see cref="JarIcon"/>, <see cref="JarColor"/> and <see cref="JarMoveKind"/> names, stored as text.</summary>
    internal const int EnumMaxLength = 20;

    public void Configure(EntityTypeBuilder<Jar> builder)
    {
        builder.Property(jar => jar.Name).HasMaxLength(Jar.NameMaxLength);
        builder.Property(jar => jar.Note).HasMaxLength(Jar.NoteMaxLength);
        builder.Property(jar => jar.Currency).HasMaxLength(Currencies.CodeLength).IsFixedLength();
        builder.Property(jar => jar.Icon).HasConversion<string>().HasMaxLength(EnumMaxLength);
        builder.Property(jar => jar.Color).HasConversion<string>().HasMaxLength(EnumMaxLength);
        builder.Property(jar => jar.Goal).HasPrecision(18, 2);
        builder.Ignore(jar => jar.IsClosed);
        builder.Ignore(jar => jar.IsFamily);
        builder.Ignore(jar => jar.StartedAsFamily);
        builder.Ignore(jar => jar.Details);

        // A person's jars go with their account (a family jar is handed to someone still in the family first, F-037)
        builder.HasOne<AppUser>().WithMany().HasForeignKey(jar => jar.UserId).OnDelete(DeleteBehavior.Cascade);
        builder.HasIndex(jar => jar.UserId);

        // One Taxes jar a person (F-039)
        builder.HasIndex([nameof(Jar.UserId)], "ix_jars_user_id_tax_reserve").IsUnique().HasFilter("is_tax_reserve")
            .HasDatabaseName("ix_jars_user_id_tax_reserve");

        // A family's jars (F-037): before a family is deleted its jars are kept by the last one or closed
        builder.HasOne<Family>().WithMany().HasForeignKey(jar => jar.FamilyId).OnDelete(DeleteBehavior.SetNull);
        builder.HasIndex(jar => jar.FamilyId);
    }
}

internal sealed class JarPositionConfiguration : IEntityTypeConfiguration<JarPosition>
{
    public void Configure(EntityTypeBuilder<JarPosition> builder)
    {
        builder.HasKey(place => new { place.UserId, place.JarId });

        // A person's order goes with their account, a jar's places with the jar (I-056)
        builder.HasOne<AppUser>().WithMany().HasForeignKey(place => place.UserId).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<Jar>().WithMany().HasForeignKey(place => place.JarId).OnDelete(DeleteBehavior.Cascade);
        builder.HasIndex(place => place.JarId);
    }
}

internal sealed class JarMoveConfiguration : IEntityTypeConfiguration<JarMove>
{
    public void Configure(EntityTypeBuilder<JarMove> builder)
    {
        builder.Property(move => move.Kind).HasConversion<string>().HasMaxLength(JarConfiguration.EnumMaxLength);
        builder.Property(move => move.Amount).HasPrecision(18, 2);
        builder.Property(move => move.AccountAmount).HasPrecision(18, 2);
        builder.Ignore(move => move.AddedToBudget);

        // A jar's history goes with the jar (only with the person: jars are closed, not deleted)
        builder.HasOne<Jar>().WithMany().HasForeignKey(move => move.JarId).OnDelete(DeleteBehavior.Cascade);
        builder.HasIndex(move => move.JarId);

        // An account with jar money can't be deleted (the service says so); deleting the person removes both at once
        builder.HasOne<Account>().WithMany().HasForeignKey(move => move.AccountId).OnDelete(DeleteBehavior.Cascade);
        builder.HasIndex(move => move.AccountId);

        // The other jar of a move between jars: only named, kept when it closes; forgotten when it is deleted with its
        // person, as another member's jar can be since F-037
        builder.HasOne<Jar>().WithMany().HasForeignKey(move => move.OtherJarId).OnDelete(DeleteBehavior.SetNull);
    }
}

internal sealed class JarBudgetConfiguration : IEntityTypeConfiguration<JarBudget>
{
    public void Configure(EntityTypeBuilder<JarBudget> builder)
    {
        builder.ToTable("jar_budgets");
        builder.HasKey(jar => new { jar.BudgetMonthId, jar.JarId });
        builder.Property(jar => jar.Amount).HasPrecision(18, 2);

        builder.HasOne<BudgetMonth>().WithMany(plan => plan.Jars).HasForeignKey(jar => jar.BudgetMonthId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<Jar>().WithMany().HasForeignKey(jar => jar.JarId).OnDelete(DeleteBehavior.Cascade);
        builder.HasIndex(jar => jar.JarId);
    }
}

internal sealed class FamilyJarBudgetConfiguration : IEntityTypeConfiguration<FamilyJarBudget>
{
    public void Configure(EntityTypeBuilder<FamilyJarBudget> builder)
    {
        builder.ToTable("family_jar_budgets");
        builder.HasKey(jar => new { jar.FamilyBudgetMonthId, jar.JarId });
        builder.Property(jar => jar.Amount).HasPrecision(18, 2);

        builder.HasOne<FamilyBudgetMonth>().WithMany(plan => plan.Jars).HasForeignKey(jar => jar.FamilyBudgetMonthId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<Jar>().WithMany().HasForeignKey(jar => jar.JarId).OnDelete(DeleteBehavior.Cascade);
        builder.HasIndex(jar => jar.JarId);
    }
}
