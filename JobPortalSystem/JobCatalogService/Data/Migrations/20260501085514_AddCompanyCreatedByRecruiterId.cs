using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace JobCatalogService.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddCompanyCreatedByRecruiterId : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "CreatedByRecruiterId",
                table: "Companies",
                type: "uniqueidentifier",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "CreatedByRecruiterId",
                table: "Companies");
        }
    }
}
