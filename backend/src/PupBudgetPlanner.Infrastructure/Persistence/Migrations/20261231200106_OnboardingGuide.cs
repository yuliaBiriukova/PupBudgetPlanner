using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PupBudgetPlanner.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class OnboardingGuide : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "guide_ended_at",
                table: "users",
                type: "timestamp with time zone",
                nullable: true);

            // People who already use the app don't get the guide by themselves (F-041)
            migrationBuilder.Sql("UPDATE users SET guide_ended_at = now();");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "guide_ended_at",
                table: "users");
        }
    }
}
