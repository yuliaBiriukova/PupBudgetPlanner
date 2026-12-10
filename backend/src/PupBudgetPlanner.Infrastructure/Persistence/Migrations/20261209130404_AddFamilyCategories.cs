using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PupBudgetPlanner.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddFamilyCategories : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "categories_note_open",
                table: "family_members",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<Guid>(
                name: "family_link",
                table: "category_groups",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "is_hidden_for_me_only",
                table: "category_groups",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<Guid>(
                name: "family_link",
                table: "categories",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "is_hidden_for_me_only",
                table: "categories",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "is_new_from_family",
                table: "categories",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.CreateIndex(
                name: "ix_category_groups_family_link",
                table: "category_groups",
                column: "family_link");

            migrationBuilder.CreateIndex(
                name: "ix_categories_family_link",
                table: "categories",
                column: "family_link");

            // F-035, Q-016 point 2: in a family of two or more, the groups every member has (same kind and name) become
            // Family, linked, and in them the categories every member has (same name); private ones (F-030) stay Mine
            migrationBuilder.Sql(
                """
                WITH sizes AS (
                    SELECT family_id, count(*) AS people FROM family_members GROUP BY family_id HAVING count(*) > 1),
                common AS (
                    SELECT m.family_id, g.kind, lower(btrim(g.name)) AS name_key
                    FROM category_groups g
                    JOIN family_members m ON m.user_id = g.user_id
                    JOIN sizes s ON s.family_id = m.family_id
                    WHERE NOT g.is_private
                    GROUP BY m.family_id, g.kind, lower(btrim(g.name)), s.people
                    HAVING count(*) = s.people),
                links AS MATERIALIZED (
                    SELECT family_id, kind, name_key, gen_random_uuid() AS link FROM common)
                UPDATE category_groups g SET family_link = l.link
                FROM family_members m, links l
                WHERE m.user_id = g.user_id AND l.family_id = m.family_id AND l.kind = g.kind
                    AND l.name_key = lower(btrim(g.name)) AND NOT g.is_private;
                """);
            migrationBuilder.Sql(
                """
                WITH sizes AS (
                    SELECT family_id, count(*) AS people FROM family_members GROUP BY family_id HAVING count(*) > 1),
                common AS (
                    SELECT g.family_link, lower(btrim(c.name)) AS name_key
                    FROM categories c
                    JOIN category_groups g ON g.id = c.group_id
                    JOIN family_members m ON m.user_id = g.user_id
                    JOIN sizes s ON s.family_id = m.family_id
                    WHERE g.family_link IS NOT NULL AND NOT c.is_private
                    GROUP BY g.family_link, lower(btrim(c.name)), s.people
                    HAVING count(*) = s.people),
                links AS MATERIALIZED (
                    SELECT family_link, name_key, gen_random_uuid() AS link FROM common)
                UPDATE categories c SET family_link = l.link
                FROM category_groups g, links l
                WHERE g.id = c.group_id AND l.family_link = g.family_link
                    AND l.name_key = lower(btrim(c.name)) AND NOT c.is_private;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_category_groups_family_link",
                table: "category_groups");

            migrationBuilder.DropIndex(
                name: "ix_categories_family_link",
                table: "categories");

            migrationBuilder.DropColumn(
                name: "categories_note_open",
                table: "family_members");

            migrationBuilder.DropColumn(
                name: "family_link",
                table: "category_groups");

            migrationBuilder.DropColumn(
                name: "is_hidden_for_me_only",
                table: "category_groups");

            migrationBuilder.DropColumn(
                name: "family_link",
                table: "categories");

            migrationBuilder.DropColumn(
                name: "is_hidden_for_me_only",
                table: "categories");

            migrationBuilder.DropColumn(
                name: "is_new_from_family",
                table: "categories");
        }
    }
}
