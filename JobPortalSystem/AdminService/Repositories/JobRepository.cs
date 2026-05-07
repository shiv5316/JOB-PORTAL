using AdminService.Data;
using AdminService.Repositories.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace AdminService.Repositories;

public class JobRepository(JobReadDbContext jobDb) : IJobRepository
{
    public Task<List<JobModerationDto>> GetModerationQueueAsync()
    {
        return jobDb.Jobs
            .Where(j => j.ModerationStatus == "Pending")
            .Join(jobDb.Companies,
                j => j.CompanyId,
                c => c.Id,
                (j, c) => new JobModerationDto
                {
                    Id = j.Id,
                    Title = j.Title,
                    CompanyId = j.CompanyId,
                    CompanyName = c.Name,
                    Status = j.ModerationStatus,
                    PostedAt = j.CreatedAt
                })
            .ToListAsync();
    }

    public Task<int> GetTotalCountAsync() => jobDb.Jobs.CountAsync();

    public Task<JobReadModel?> GetJobByIdAsync(Guid jobId)
    {
        return jobDb.Jobs.FindAsync(jobId).AsTask();
    }

    public Task UpdateJobAsync(JobReadModel job)
    {
        jobDb.Jobs.Update(job);
        return jobDb.SaveChangesAsync();
    }
}

public class JobModerationDto
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public Guid CompanyId { get; set; }
    public string CompanyName { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public DateTime PostedAt { get; set; }
}
