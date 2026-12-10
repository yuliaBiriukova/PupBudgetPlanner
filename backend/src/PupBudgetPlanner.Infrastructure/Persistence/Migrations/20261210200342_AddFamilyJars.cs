using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PupBudgetPlanner.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddFamilyJars : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "fk_jar_moves_jars_other_jar_id",
                table: "jar_moves");

            migrationBuilder.AddColumn<Guid>(
                name: "family_id",
                table: "jars",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "shared_at",
                table: "jars",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "family_jar_budgets",
                columns: table => new
                {
                    family_budget_month_id = table.Column<Guid>(type: "uuid", nullable: false),
                    jar_id = table.Column<Guid>(type: "uuid", nullable: false),
                    amount = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    order = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_family_jar_budgets", x => new { x.family_budget_month_id, x.jar_id });
                    table.ForeignKey(
                        name: "fk_family_jar_budgets_family_budget_months_family_budget_month",
                        column: x => x.family_budget_month_id,
                        principalTable: "family_budget_months",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_family_jar_budgets_jars_jar_id",
                        column: x => x.jar_id,
                        principalTable: "jars",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_jars_family_id",
                table: "jars",
                column: "family_id");

            migrationBuilder.CreateIndex(
                name: "ix_family_jar_budgets_jar_id",
                table: "family_jar_budgets",
                column: "jar_id");

            migrationBuilder.AddForeignKey(
                name: "fk_jar_moves_jars_other_jar_id",
                table: "jar_moves",
                column: "other_jar_id",
                principalTable: "jars",
                principalColumn: "id",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "fk_jars_families_family_id",
                table: "jars",
                column: "family_id",
                principalTable: "families",
                principalColumn: "id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "fk_jar_moves_jars_other_jar_id",
                table: "jar_moves");

            migrationBuilder.DropForeignKey(
                name: "fk_jars_families_family_id",
                table: "jars");

            migrationBuilder.DropTable(
                name: "family_jar_budgets");

            migrationBuilder.DropIndex(
                name: "ix_jars_family_id",
                table: "jars");

            migrationBuilder.DropColumn(
                name: "family_id",
                table: "jars");

            migrationBuilder.DropColumn(
                name: "shared_at",
                table: "jars");

            migrationBuilder.AddForeignKey(
                name: "fk_jar_moves_jars_other_jar_id",
                table: "jar_moves",
                column: "other_jar_id",
                principalTable: "jars",
                principalColumn: "id");
        }
    }
}
