using Microsoft.EntityFrameworkCore;
using PaymentService.Data;
using PaymentService.Data.Entities;

namespace PaymentService.Services;

public class DeductionRuleSeedService(IServiceProvider services, ILogger<DeductionRuleSeedService> logger) : IHostedService
{
    public async Task StartAsync(CancellationToken cancellationToken)
    {
        try
        {
            using var scope = services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<PaymentDbContext>();

            if (!await db.PointsDeductionRules.AnyAsync(cancellationToken))
            {
                db.PointsDeductionRules.AddRange(
                    new PointsDeductionRule { Action = "ResumeView", Points = 10 },
                    new PointsDeductionRule { Action = "ContactUnlock", Points = 20 }
                );
                await db.SaveChangesAsync(cancellationToken);
                logger.LogInformation("Seeded PointsDeductionRules: ResumeView=10, ContactUnlock=20");
            }
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Failed to seed PointsDeductionRules. The application will continue without seeding.");
        }
    }

    public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;
}
