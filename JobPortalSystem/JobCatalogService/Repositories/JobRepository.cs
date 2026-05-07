using JobCatalogService.Data;
using JobCatalogService.Data.Entities;
using JobCatalogService.Repositories.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace JobCatalogService.Repositories;

public class JobRepository(JobDbContext db) : IJobRepository
{
    public Task<Job?> GetJobByIdAsync(Guid jobId)
    {
        return db.Jobs.Include(j => j.Company).FirstOrDefaultAsync(j => j.Id == jobId);
    }

    public Task<List<Job>> GetJobsByCompanyAsync(Guid companyId)
    {
        return db.Jobs
            .Where(j => j.CompanyId == companyId && j.ModerationStatus == "Approved")
            .ToListAsync();
    }

    public Task<List<Job>> GetJobsByRecruiterAsync(Guid recruiterId)
    {
        // Return ALL statuses so recruiter can see pending/flagged jobs too
        return db.Jobs
            .Include(j => j.Company)
            .Where(j => j.PostedByRecruiterId == recruiterId)
            .OrderByDescending(j => j.CreatedAt)
            .ToListAsync();
    }

    public Task<List<Job>> GetModerationQueueAsync()
    {
        return db.Jobs
            .Include(j => j.Company)
            .Where(j => j.ModerationStatus == "Pending")
            .OrderByDescending(j => j.CreatedAt)
            .ToListAsync();
    }

    public Task AddJobAsync(Job job)
    {
        db.Jobs.Add(job);
        return db.SaveChangesAsync();
    }

    public Task UpdateJobAsync(Job job)
    {
        db.Jobs.Update(job);
        return db.SaveChangesAsync();
    }

    public Task DeleteJobAsync(Job job)
    {
        db.Jobs.Remove(job);
        return db.SaveChangesAsync();
    }
}
