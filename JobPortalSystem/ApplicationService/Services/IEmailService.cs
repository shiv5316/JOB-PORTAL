namespace ApplicationService.Services;

public interface IEmailService
{
    Task SendApplicationActionNotificationAsync(string toEmail, string action, Guid jobId);
}
