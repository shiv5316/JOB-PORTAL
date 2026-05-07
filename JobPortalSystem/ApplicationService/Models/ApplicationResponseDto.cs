using ApplicationService.Data.Entities;

namespace ApplicationService.Models;

public class ApplicationResponseDto
{
    public Guid Id { get; set; }
    public Guid JobSeekerId { get; set; }
    public Guid JobId { get; set; }
    public Guid? ResumeId { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? CoverLetter { get; set; }
    public DateTime AppliedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public static ApplicationResponseDto FromEntity(Application entity)
    {
        return new ApplicationResponseDto
        {
            Id = entity.Id,
            JobSeekerId = entity.JobSeekerId,
            JobId = entity.JobId,
            ResumeId = entity.ResumeId,
            Status = entity.Status.ToString(),
            CoverLetter = entity.CoverLetter,
            AppliedAt = entity.AppliedAt,
            UpdatedAt = entity.UpdatedAt
        };
    }
}
