using MailKit.Net.Smtp;
using MailKit.Security;
using MimeKit;

namespace ApplicationService.Services;

public class EmailService(IConfiguration config, ILogger<EmailService> logger) : IEmailService
{
    public async Task SendApplicationActionNotificationAsync(string toEmail, string action, Guid jobId)
    {
        var subject = $"Application {action} Successful";
        var htmlContent = $"<p>You have successfully <strong>{action.ToLower()}</strong> for the job ID: {jobId}.</p>";
        await SendEmailAsync(toEmail, subject, htmlContent);
    }

    private async Task SendEmailAsync(string toEmail, string subject, string htmlContent)
    {
        try
        {
            var emailMsg = new MimeMessage();
            string fromEmail = config["Smtp:Username"] ?? "noreply@jobportal.local";
            // Default fromEmail might need to be a valid format even if dummy, e.g. "x@y.z"
            if (!fromEmail.Contains("@")) fromEmail = "noreply@jobportal.local";

            string fromName = config["Smtp:FromName"] ?? "Job Portal Support";
            
            emailMsg.From.Add(new MailboxAddress(fromName, fromEmail));
            if (!string.IsNullOrWhiteSpace(toEmail) && toEmail.Contains("@"))
            {
                emailMsg.To.Add(new MailboxAddress("", toEmail));
            }
            else
            {
                logger.LogWarning("Invalid toEmail provided: {Email}. Skipping send.", toEmail);
                return;
            }

            emailMsg.Subject = subject;

            var bodyBuilder = new BodyBuilder { HtmlBody = htmlContent };
            emailMsg.Body = bodyBuilder.ToMessageBody();

            using var client = new SmtpClient();
            
            var host = config["Smtp:Host"] ?? "smtp.gmail.com";
            var port = config.GetValue<int>("Smtp:Port", 587);
            var useSsl = config.GetValue<bool>("Smtp:EnableSsl", true);
            var password = config["Smtp:Password"] ?? "";

            await client.ConnectAsync(host, port, SecureSocketOptions.Auto);
            
            if (!string.IsNullOrEmpty(password) && password != "your-app-password")
            {
                await client.AuthenticateAsync(fromEmail, password);
            }
            else
            {
                logger.LogWarning("Email sending bypassed. Configure actual 'Smtp:Password' in appsettings.json to send emails.");
                return;
            }

            await client.SendAsync(emailMsg);
            await client.DisconnectAsync(true);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Failed to send email to {Email} — swallowing error", toEmail);
        }
    }
}
