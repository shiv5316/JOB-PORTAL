using AdminService.Common;
using AdminService.Data;
using AdminService.Repositories.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AdminService.Controllers;

[ApiController]
[Route("admin")]
[Authorize(Roles = "Admin")]
public class AdminReportsController(
    IAuditLogRepository auditLogRepository,
    IPaymentRepository paymentRepository,
    IUserRepository userRepository,
    IJobRepository jobRepository,
    ApplicationReadDbContext applicationDb) : ControllerBase
{
    /// <summary>Get platform-wide stats for the admin dashboard.</summary>
    [HttpGet("stats")]
    public async Task<IActionResult> GetStats()
    {
        var totalUsers = await userRepository.GetTotalCountAsync();
        var totalJobs = await jobRepository.GetTotalCountAsync();
        var totalRevenue = await paymentRepository.GetTotalRevenueAsync();
        var totalApplications = await applicationDb.Applications.CountAsync();

        return Ok(ResponseEnvelope<object>.Ok(new
        {
            totalUsers,
            totalJobs,
            totalApplications,
            totalRevenue
        }, traceId: HttpContext.TraceIdentifier));
    }

    /// <summary>Get paginated audit logs.</summary>
    [HttpGet("audit-logs")]
    public async Task<IActionResult> GetAuditLogs(
        [FromQuery] Guid? adminId, [FromQuery] string? action,
        [FromQuery] DateTime? from, [FromQuery] DateTime? to,
        [FromQuery] int page = 1, [FromQuery] int limit = 20)
    {
        await auditLogRepository.SeedStartupLogIfEmptyAsync();
        var (logs, total) = await auditLogRepository.GetAuditLogsAsync(adminId, action, from, to, page, limit);
        return Ok(ResponseEnvelope<object>.Ok(logs, new { page, limit, total }, HttpContext.TraceIdentifier));
    }

    /// <summary>Get all platform transactions.</summary>
    [HttpGet("reports/transactions")]
    public async Task<IActionResult> GetTransactions(
        [FromQuery] DateTime? from, [FromQuery] DateTime? to,
        [FromQuery] int page = 1, [FromQuery] int limit = 20)
    {
        var (txns, total) = await paymentRepository.GetTransactionsAsync(page, limit, from, to);
        return Ok(ResponseEnvelope<object>.Ok(txns, new { page, limit, total }, HttpContext.TraceIdentifier));
    }

    /// <summary>Get revenue report grouped by day with optional date range.</summary>
    [HttpGet("reports/revenue")]
    public async Task<IActionResult> GetRevenue([FromQuery] DateTime? from, [FromQuery] DateTime? to)
    {
        var revenue = await paymentRepository.GetRevenueAsync(from, to);
        return Ok(ResponseEnvelope<object>.Ok(revenue, traceId: HttpContext.TraceIdentifier));
    }
}
