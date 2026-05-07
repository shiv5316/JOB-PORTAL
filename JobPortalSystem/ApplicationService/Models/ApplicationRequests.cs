namespace ApplicationService.Models;

public class CreateApplicationRequest
{
    public Guid JobId { get; set; }
    public Guid? ResumeId { get; set; }
    public string? CoverLetter { get; set; }
}

public class UpdateStatusRequest
{
    public string NewStatus { get; set; } = string.Empty;
}
