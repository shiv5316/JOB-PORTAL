using JobCatalogService.Data;
using JobCatalogService.Data.Entities;
using Microsoft.EntityFrameworkCore;

namespace JobCatalogService.Services;

public class ElasticsearchService(JobDbContext db) : IElasticsearchService
{
    public async Task<object> SearchAsync(
        string? q, string? location, string? jobType,
        decimal? salaryMin, decimal? salaryMax, int page, int limit)
    {
        var query = db.Jobs
            .Include(j => j.Company)
            .Where(j => j.ModerationStatus == "Approved")
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(q))
        {
            var term = q.ToLower();
            query = query.Where(j =>
                j.Title.ToLower().Contains(term) ||
                j.Description.ToLower().Contains(term) ||
                j.Location.ToLower().Contains(term));
        }

        if (!string.IsNullOrWhiteSpace(location))
        {
            var loc = location.ToLower();
            query = query.Where(j => j.Location.ToLower().Contains(loc));
        }

        if (!string.IsNullOrWhiteSpace(jobType))
            query = query.Where(j => j.JobType == jobType);

        if (salaryMin.HasValue)
            query = query.Where(j => j.SalaryMin == null || j.SalaryMin >= salaryMin.Value);

        if (salaryMax.HasValue)
            query = query.Where(j => j.SalaryMax == null || j.SalaryMax <= salaryMax.Value);

        var total = await query.CountAsync();

        var jobs = await query
            .OrderByDescending(j => j.CreatedAt)
            .Skip((page - 1) * limit)
            .Take(limit)
            .Select(j => new
            {
                id = j.Id,
                title = j.Title,
                companyId = j.CompanyId,
                companyName = j.Company != null ? j.Company.Name : string.Empty,
                location = j.Location,
                jobType = j.JobType,
                salaryMin = j.SalaryMin,
                salaryMax = j.SalaryMax,
                description = j.Description,
                status = j.ModerationStatus,
                postedAt = j.CreatedAt,
            })
            .ToListAsync();

        return new { total, items = jobs };
    }

    public Task IndexJobAsync(Job job, string companyName) => Task.CompletedTask;
    public Task UpdateJobAsync(Job job, string companyName) => Task.CompletedTask;
    public Task RemoveJobAsync(Guid jobId) => Task.CompletedTask;
}
