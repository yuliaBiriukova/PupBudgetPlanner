using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PupBudgetPlanner.Domain.Accounts;
using PupBudgetPlanner.Domain.Budgets;
using PupBudgetPlanner.Domain.Categories;
using PupBudgetPlanner.Domain.Families;
using PupBudgetPlanner.Infrastructure.Identity;

namespace PupBudgetPlanner.Infrastructure.Persistence;

internal sealed class BudgetMonthConfiguration : IEntityTypeConfiguration<BudgetMonth>
{
    public void Configure(EntityTypeBuilder<BudgetMonth> builder)
    {
        builder.Property(plan => plan.Total).HasPrecision(18, 2);
        builder.Property(plan => plan.TaxExpected).HasPrecision(18, 2);
        builder.Property(plan => plan.TaxByHand).HasPrecision(18, 2);
        builder.Property(plan => plan.TotalCurrency).HasMaxLength(Currencies.CodeLength).IsFixedLength();
        builder.Ignore(plan => plan.LineCurrencies);

        // One plan a person a month (F-033)
        builder.HasIndex(plan => new { plan.UserId, plan.Month }).IsUnique();

        // A person's plans go with their account
        builder.HasOne<AppUser>().WithMany().HasForeignKey(plan => plan.UserId).OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(plan => plan.Groups).WithOne().HasForeignKey(group => group.BudgetMonthId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.HasMany(plan => plan.Categories).WithOne().HasForeignKey(category => category.BudgetMonthId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class GroupBudgetConfiguration : IEntityTypeConfiguration<GroupBudget>
{
    public void Configure(EntityTypeBuilder<GroupBudget> builder)
    {
        builder.ToTable("group_budgets");
        builder.HasKey(group => new { group.BudgetMonthId, group.GroupId });
        builder.Property(group => group.Amount).HasPrecision(18, 2);
        builder.Property(group => group.Currency).HasMaxLength(Currencies.CodeLength).IsFixedLength();

        // A deleted group (only an empty one can be, F-029) takes its budgets with it
        builder.HasOne<CategoryGroup>().WithMany().HasForeignKey(group => group.GroupId).OnDelete(DeleteBehavior.Cascade);
        builder.HasIndex(group => group.GroupId);
    }
}

internal sealed class CategoryBudgetConfiguration : IEntityTypeConfiguration<CategoryBudget>
{
    public void Configure(EntityTypeBuilder<CategoryBudget> builder)
    {
        builder.ToTable("category_budgets");
        builder.HasKey(category => new { category.BudgetMonthId, category.CategoryId });
        builder.Property(category => category.Amount).HasPrecision(18, 2);
        builder.Property(category => category.Currency).HasMaxLength(Currencies.CodeLength).IsFixedLength();

        // A deleted category (only one without transactions can be, F-029) takes its budgets with it
        builder.HasOne<Category>().WithMany().HasForeignKey(category => category.CategoryId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.HasIndex(category => category.CategoryId);
    }
}

internal sealed class FamilyBudgetMonthConfiguration : IEntityTypeConfiguration<FamilyBudgetMonth>
{
    public void Configure(EntityTypeBuilder<FamilyBudgetMonth> builder)
    {
        builder.Property(plan => plan.Total).HasPrecision(18, 2);
        builder.Property(plan => plan.TotalCurrency).HasMaxLength(Currencies.CodeLength).IsFixedLength();
        builder.Ignore(plan => plan.LineCurrencies);

        // One plan a family a month (F-036): whoever plans first plans it for all
        builder.HasIndex(plan => new { plan.FamilyId, plan.Month }).IsUnique();

        // A family's plans go with it
        builder.HasOne<Family>().WithMany().HasForeignKey(plan => plan.FamilyId).OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(plan => plan.Groups).WithOne().HasForeignKey(group => group.FamilyBudgetMonthId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.HasMany(plan => plan.Categories).WithOne().HasForeignKey(category => category.FamilyBudgetMonthId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

/// <summary>By the Family group's link, which every member's copy carries: no row of anyone's to point at.</summary>
internal sealed class FamilyGroupBudgetConfiguration : IEntityTypeConfiguration<FamilyGroupBudget>
{
    public void Configure(EntityTypeBuilder<FamilyGroupBudget> builder)
    {
        builder.ToTable("family_group_budgets");
        builder.HasKey(group => new { group.FamilyBudgetMonthId, group.GroupLink });
        builder.Property(group => group.Amount).HasPrecision(18, 2);
        builder.Property(group => group.Currency).HasMaxLength(Currencies.CodeLength).IsFixedLength();
    }
}

internal sealed class FamilyCategoryBudgetConfiguration : IEntityTypeConfiguration<FamilyCategoryBudget>
{
    public void Configure(EntityTypeBuilder<FamilyCategoryBudget> builder)
    {
        builder.ToTable("family_category_budgets");
        builder.HasKey(category => new { category.FamilyBudgetMonthId, category.CategoryLink });
        builder.Property(category => category.Amount).HasPrecision(18, 2);
        builder.Property(category => category.Currency).HasMaxLength(Currencies.CodeLength).IsFixedLength();
    }
}

internal sealed class FamilyDepartureConfiguration : IEntityTypeConfiguration<FamilyDeparture>
{
    public void Configure(EntityTypeBuilder<FamilyDeparture> builder)
    {
        builder.HasIndex(departure => new { departure.FamilyId, departure.LeftAt });

        // Kept while the family is; the person's account going takes their spending with it
        builder.HasOne<Family>().WithMany().HasForeignKey(departure => departure.FamilyId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<AppUser>().WithMany().HasForeignKey(departure => departure.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(departure => departure.Categories).WithOne()
            .HasForeignKey(category => category.FamilyDepartureId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class FamilyDepartureCategoryConfiguration : IEntityTypeConfiguration<FamilyDepartureCategory>
{
    public void Configure(EntityTypeBuilder<FamilyDepartureCategory> builder)
    {
        builder.ToTable("family_departure_categories");
        builder.HasKey(category => new { category.FamilyDepartureId, category.CategoryId });

        // A deleted category (only one without transactions can be) has nothing to count
        builder.HasOne<Category>().WithMany().HasForeignKey(category => category.CategoryId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
