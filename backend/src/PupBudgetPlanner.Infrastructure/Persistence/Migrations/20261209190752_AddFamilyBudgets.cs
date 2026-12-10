using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PupBudgetPlanner.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddFamilyBudgets : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "family_budget_months",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    family_id = table.Column<Guid>(type: "uuid", nullable: false),
                    month = table.Column<DateOnly>(type: "date", nullable: false),
                    total = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_family_budget_months", x => x.id);
                    table.ForeignKey(
                        name: "fk_family_budget_months_families_family_id",
                        column: x => x.family_id,
                        principalTable: "families",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "family_departures",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    family_id = table.Column<Guid>(type: "uuid", nullable: false),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    joined_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    left_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_family_departures", x => x.id);
                    table.ForeignKey(
                        name: "fk_family_departures_families_family_id",
                        column: x => x.family_id,
                        principalTable: "families",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_family_departures_users_user_id",
                        column: x => x.user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "family_category_budgets",
                columns: table => new
                {
                    family_budget_month_id = table.Column<Guid>(type: "uuid", nullable: false),
                    category_link = table.Column<Guid>(type: "uuid", nullable: false),
                    amount = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_family_category_budgets", x => new { x.family_budget_month_id, x.category_link });
                    table.ForeignKey(
                        name: "fk_family_category_budgets_family_budget_months_family_budget_",
                        column: x => x.family_budget_month_id,
                        principalTable: "family_budget_months",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "family_group_budgets",
                columns: table => new
                {
                    family_budget_month_id = table.Column<Guid>(type: "uuid", nullable: false),
                    group_link = table.Column<Guid>(type: "uuid", nullable: false),
                    amount = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_family_group_budgets", x => new { x.family_budget_month_id, x.group_link });
                    table.ForeignKey(
                        name: "fk_family_group_budgets_family_budget_months_family_budget_mon",
                        column: x => x.family_budget_month_id,
                        principalTable: "family_budget_months",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "family_departure_categories",
                columns: table => new
                {
                    family_departure_id = table.Column<Guid>(type: "uuid", nullable: false),
                    category_id = table.Column<Guid>(type: "uuid", nullable: false),
                    family_link = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_family_departure_categories", x => new { x.family_departure_id, x.category_id });
                    table.ForeignKey(
                        name: "fk_family_departure_categories_categories_category_id",
                        column: x => x.category_id,
                        principalTable: "categories",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_family_departure_categories_family_departures_family_depart",
                        column: x => x.family_departure_id,
                        principalTable: "family_departures",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_family_budget_months_family_id_month",
                table: "family_budget_months",
                columns: new[] { "family_id", "month" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_family_departure_categories_category_id",
                table: "family_departure_categories",
                column: "category_id");

            migrationBuilder.CreateIndex(
                name: "ix_family_departures_family_id_left_at",
                table: "family_departures",
                columns: new[] { "family_id", "left_at" });

            migrationBuilder.CreateIndex(
                name: "ix_family_departures_user_id",
                table: "family_departures",
                column: "user_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "family_category_budgets");

            migrationBuilder.DropTable(
                name: "family_departure_categories");

            migrationBuilder.DropTable(
                name: "family_group_budgets");

            migrationBuilder.DropTable(
                name: "family_departures");

            migrationBuilder.DropTable(
                name: "family_budget_months");
        }
    }
}
