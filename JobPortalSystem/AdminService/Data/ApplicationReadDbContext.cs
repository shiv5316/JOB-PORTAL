using Microsoft.EntityFrameworkCore;

namespace AdminService.Data;

public class ApplicationReadDbContext(DbContextOptions<ApplicationReadDbContext> options) : DbContext(options)
{
    public DbSet<ApplicationReadModel> Applications => Set<ApplicationReadModel>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<ApplicationReadModel>(e =>
        {
            e.ToTable("Applications");
            e.HasKey(a => a.Id);
        });
    }
}

public class ApplicationReadModel
{
    public Guid Id { get; set; }
    public Guid JobSeekerId { get; set; }
    public Guid JobId { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime AppliedAt { get; set; }
}
