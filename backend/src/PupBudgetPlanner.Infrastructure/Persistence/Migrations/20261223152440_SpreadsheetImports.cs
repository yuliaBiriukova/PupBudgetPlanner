using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PupBudgetPlanner.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class SpreadsheetImports : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "spreadsheet_imports",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    file_name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_spreadsheet_imports", x => x.id);
                    table.ForeignKey(
                        name: "fk_spreadsheet_imports_users_user_id",
                        column: x => x.user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "imported_entries",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    import_id = table.Column<Guid>(type: "uuid", nullable: false),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    date = table.Column<DateOnly>(type: "date", nullable: false),
                    type = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    category_id = table.Column<Guid>(type: "uuid", nullable: false),
                    currency = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: false),
                    amount = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_imported_entries", x => x.id);
                    table.CheckConstraint("ck_imported_entries_income_or_expense", "type IN ('Income', 'Expense')");
                    table.ForeignKey(
                        name: "fk_imported_entries_categories_category_id",
                        column: x => x.category_id,
                        principalTable: "categories",
                        principalColumn: "id");
                    table.ForeignKey(
                        name: "fk_imported_entries_spreadsheet_imports_import_id",
                        column: x => x.import_id,
                        principalTable: "spreadsheet_imports",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "imported_years",
                columns: table => new
                {
                    import_id = table.Column<Guid>(type: "uuid", nullable: false),
                    year = table.Column<int>(type: "integer", nullable: false),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_imported_years", x => new { x.import_id, x.year });
                    table.ForeignKey(
                        name: "fk_imported_years_spreadsheet_imports_import_id",
                        column: x => x.import_id,
                        principalTable: "spreadsheet_imports",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_imported_entries_category_id",
                table: "imported_entries",
                column: "category_id");

            migrationBuilder.CreateIndex(
                name: "ix_imported_entries_import_id",
                table: "imported_entries",
                column: "import_id");

            migrationBuilder.CreateIndex(
                name: "ix_imported_entries_user_id_date",
                table: "imported_entries",
                columns: new[] { "user_id", "date" });

            migrationBuilder.CreateIndex(
                name: "ix_imported_years_user_id_year",
                table: "imported_years",
                columns: new[] { "user_id", "year" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_spreadsheet_imports_user_id",
                table: "spreadsheet_imports",
                column: "user_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "imported_entries");

            migrationBuilder.DropTable(
                name: "imported_years");

            migrationBuilder.DropTable(
                name: "spreadsheet_imports");
        }
    }
}
