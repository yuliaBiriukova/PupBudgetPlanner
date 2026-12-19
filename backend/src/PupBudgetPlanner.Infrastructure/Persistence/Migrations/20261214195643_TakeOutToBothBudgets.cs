using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PupBudgetPlanner.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class TakeOutToBothBudgets : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "for_own_month",
                table: "jar_moves",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            // A take-out added to a person's own month (I-053, before it could raise both) keeps raising it
            migrationBuilder.Sql(
                "UPDATE jar_moves SET for_own_month = TRUE WHERE kind = 'TakeOut' AND month IS NOT NULL AND NOT for_family;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "for_own_month",
                table: "jar_moves");
        }
    }
}
