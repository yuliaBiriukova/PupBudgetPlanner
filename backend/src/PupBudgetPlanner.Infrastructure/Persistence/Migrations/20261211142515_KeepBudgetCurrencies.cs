using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PupBudgetPlanner.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class KeepBudgetCurrencies : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // I-042: every amount of a plan is kept with its currency. Plans made before are in their owner's report
            // currency (the family owner's for a family's plan), as they were read until now.
            AddCurrency(migrationBuilder, "budget_months", "total_currency");
            AddCurrency(migrationBuilder, "group_budgets", "currency");
            AddCurrency(migrationBuilder, "family_budget_months", "total_currency");
            AddCurrency(migrationBuilder, "family_group_budgets", "currency");

            migrationBuilder.Sql("""
                UPDATE budget_months AS plan SET total_currency = owner.report_currency
                FROM users AS owner WHERE owner.id = plan.user_id AND plan.total IS NOT NULL;

                UPDATE group_budgets AS line SET currency = owner.report_currency
                FROM budget_months AS plan JOIN users AS owner ON owner.id = plan.user_id
                WHERE plan.id = line.budget_month_id;

                UPDATE category_budgets AS line SET currency = owner.report_currency
                FROM budget_months AS plan JOIN users AS owner ON owner.id = plan.user_id
                WHERE plan.id = line.budget_month_id AND line.currency IS NULL;

                UPDATE family_budget_months AS plan SET total_currency = owner.report_currency
                FROM families AS family JOIN users AS owner ON owner.id = family.owner_id
                WHERE family.id = plan.family_id AND plan.total IS NOT NULL;

                UPDATE family_group_budgets AS line SET currency = owner.report_currency
                FROM family_budget_months AS plan
                    JOIN families AS family ON family.id = plan.family_id
                    JOIN users AS owner ON owner.id = family.owner_id
                WHERE plan.id = line.family_budget_month_id;

                UPDATE family_category_budgets AS line SET currency = owner.report_currency
                FROM family_budget_months AS plan
                    JOIN families AS family ON family.id = plan.family_id
                    JOIN users AS owner ON owner.id = family.owner_id
                WHERE plan.id = line.family_budget_month_id AND line.currency IS NULL;
                """);

            SetRequired(migrationBuilder, "group_budgets", required: true);
            SetRequired(migrationBuilder, "category_budgets", required: true);
            SetRequired(migrationBuilder, "family_group_budgets", required: true);
            SetRequired(migrationBuilder, "family_category_budgets", required: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(name: "currency", table: "group_budgets");
            migrationBuilder.DropColumn(name: "currency", table: "family_group_budgets");
            migrationBuilder.DropColumn(name: "total_currency", table: "family_budget_months");
            migrationBuilder.DropColumn(name: "total_currency", table: "budget_months");
            SetRequired(migrationBuilder, "family_category_budgets", required: false);
            SetRequired(migrationBuilder, "category_budgets", required: false);
        }

        private static void AddCurrency(MigrationBuilder migrationBuilder, string table, string name) =>
            migrationBuilder.AddColumn<string>(
                name: name, table: table, type: "character(3)", fixedLength: true, maxLength: 3, nullable: true);

        private static void SetRequired(MigrationBuilder migrationBuilder, string table, bool required) =>
            migrationBuilder.AlterColumn<string>(
                name: "currency",
                table: table,
                type: "character(3)",
                fixedLength: true,
                maxLength: 3,
                nullable: !required,
                oldClrType: typeof(string),
                oldType: "character(3)",
                oldFixedLength: true,
                oldMaxLength: 3,
                oldNullable: required);
    }
}
