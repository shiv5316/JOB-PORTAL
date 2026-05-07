using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ResumeService.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddSagaPattern : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "ResumeUnlockRequests",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    RecruiterId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ResumeId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    Status = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ResumeUnlockRequests", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "UnlockedResumes",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    RecruiterId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ResumeId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    UnlockedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_UnlockedResumes", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ResumeUnlockRequests_RecruiterId",
                table: "ResumeUnlockRequests",
                column: "RecruiterId");

            migrationBuilder.CreateIndex(
                name: "IX_UnlockedResumes_RecruiterId_ResumeId",
                table: "UnlockedResumes",
                columns: new[] { "RecruiterId", "ResumeId" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ResumeUnlockRequests");

            migrationBuilder.DropTable(
                name: "UnlockedResumes");
        }
    }
}
