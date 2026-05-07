using AdminService.Data;
using AdminService.Repositories;

namespace AdminService.Repositories.Interfaces;

public interface IJobRepository
{
    Task<List<JobModerationDto>> GetModerationQueueAsync();
    Task<JobReadModel?> GetJobByIdAsync(Guid jobId);
    Task UpdateJobAsync(JobReadModel job);
    Task<int> GetTotalCountAsync();
}
