using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PupBudgetPlanner.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class FopTaxes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateOnly>(
                name: "tax_quarter",
                table: "transactions",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "is_tax_reserve",
                table: "jars",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "is_taxed",
                table: "categories",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<decimal>(
                name: "tax_by_hand",
                table: "budget_months",
                type: "numeric(18,2)",
                precision: 18,
                scale: 2,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "tax_expected",
                table: "budget_months",
                type: "numeric(18,2)",
                precision: 18,
                scale: 2,
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "is_taxed",
                table: "accounts",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.CreateTable(
                name: "tax_quarters",
                columns: table => new
                {
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    quarter = table.Column<DateOnly>(type: "date", nullable: false),
                    closed_on = table.Column<DateOnly>(type: "date", nullable: true),
                    set_aside = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    by_hand = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_tax_quarters", x => new { x.user_id, x.quarter });
                    table.ForeignKey(
                        name: "fk_tax_quarters_users_user_id",
                        column: x => x.user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "tax_settings",
                columns: table => new
                {
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    category_id = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_tax_settings", x => x.user_id);
                    table.ForeignKey(
                        name: "fk_tax_settings_categories_category_id",
                        column: x => x.category_id,
                        principalTable: "categories",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_tax_settings_users_user_id",
                        column: x => x.user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "taxes",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    kind = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    value = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    yearly = table.Column<bool>(type: "boolean", nullable: false),
                    paid = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    due_day = table.Column<int>(type: "integer", nullable: true),
                    due_months_after = table.Column<int>(type: "integer", nullable: true),
                    order = table.Column<int>(type: "integer", nullable: false),
                    paid_from = table.Column<DateOnly>(type: "date", nullable: true),
                    paid_before = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_taxes", x => x.id);
                    table.CheckConstraint("ck_taxes_due", "(due_day IS NULL) = (due_months_after IS NULL)");
                    table.ForeignKey(
                        name: "fk_taxes_users_user_id",
                        column: x => x.user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.AddCheckConstraint(
                name: "ck_transactions_tax_quarter_expense",
                table: "transactions",
                sql: "tax_quarter IS NULL OR type = 'Expense'");

            migrationBuilder.CreateIndex(
                name: "ix_jars_user_id_tax_reserve",
                table: "jars",
                column: "user_id",
                unique: true,
                filter: "is_tax_reserve");

            migrationBuilder.CreateIndex(
                name: "ix_tax_settings_category_id",
                table: "tax_settings",
                column: "category_id");

            migrationBuilder.CreateIndex(
                name: "ix_taxes_user_id",
                table: "taxes",
                column: "user_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "tax_quarters");

            migrationBuilder.DropTable(
                name: "tax_settings");

            migrationBuilder.DropTable(
                name: "taxes");

            migrationBuilder.DropCheckConstraint(
                name: "ck_transactions_tax_quarter_expense",
                table: "transactions");

            migrationBuilder.DropIndex(
                name: "ix_jars_user_id_tax_reserve",
                table: "jars");

            migrationBuilder.DropColumn(
                name: "tax_quarter",
                table: "transactions");

            migrationBuilder.DropColumn(
                name: "is_tax_reserve",
                table: "jars");

            migrationBuilder.DropColumn(
                name: "is_taxed",
                table: "categories");

            migrationBuilder.DropColumn(
                name: "tax_by_hand",
                table: "budget_months");

            migrationBuilder.DropColumn(
                name: "tax_expected",
                table: "budget_months");

            migrationBuilder.DropColumn(
                name: "is_taxed",
                table: "accounts");
        }
    }
}
