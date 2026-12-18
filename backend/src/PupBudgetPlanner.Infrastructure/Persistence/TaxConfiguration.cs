using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PupBudgetPlanner.Domain.Categories;
using PupBudgetPlanner.Domain.Taxes;
using PupBudgetPlanner.Infrastructure.Identity;

namespace PupBudgetPlanner.Infrastructure.Persistence;

internal sealed class TaxConfiguration : IEntityTypeConfiguration<Tax>
{
    public void Configure(EntityTypeBuilder<Tax> builder)
    {
        builder.Property(tax => tax.Name).HasMaxLength(Tax.NameMaxLength);
        builder.Property(tax => tax.Kind).HasConversion<string>().HasMaxLength(JarConfiguration.EnumMaxLength);
        builder.Property(tax => tax.Paid).HasConversion<string>().HasMaxLength(JarConfiguration.EnumMaxLength);
        builder.Property(tax => tax.PaidBefore).HasConversion<string>().HasMaxLength(JarConfiguration.EnumMaxLength);
        builder.Property(tax => tax.Value).HasPrecision(18, 2);
        builder.Ignore(tax => tax.Due);
        builder.ToTable(table => table.HasCheckConstraint(
            "ck_taxes_due", "(due_day IS NULL) = (due_months_after IS NULL)"));

        // A person's taxes go with their account
        builder.HasOne<AppUser>().WithMany().HasForeignKey(tax => tax.UserId).OnDelete(DeleteBehavior.Cascade);
        builder.HasIndex(tax => tax.UserId);
    }
}

internal sealed class TaxSettingsConfiguration : IEntityTypeConfiguration<TaxSettings>
{
    public void Configure(EntityTypeBuilder<TaxSettings> builder)
    {
        builder.HasKey(settings => settings.UserId);
        builder.HasOne<AppUser>().WithMany().HasForeignKey(settings => settings.UserId).OnDelete(DeleteBehavior.Cascade);

        // Categories aren't deleted, only archived; with the person both go at once
        builder.HasOne<Category>().WithMany().HasForeignKey(settings => settings.CategoryId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class TaxQuarterConfiguration : IEntityTypeConfiguration<TaxQuarter>
{
    public void Configure(EntityTypeBuilder<TaxQuarter> builder)
    {
        builder.HasKey(quarter => new { quarter.UserId, quarter.Quarter });
        builder.Property(quarter => quarter.SetAside).HasPrecision(18, 2);
        builder.HasOne<AppUser>().WithMany().HasForeignKey(quarter => quarter.UserId).OnDelete(DeleteBehavior.Cascade);
    }
}
