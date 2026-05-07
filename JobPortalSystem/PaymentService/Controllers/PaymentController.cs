using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PaymentService.Common;
using PaymentService.Models.DTOs;
using PaymentService.Repositories.Interfaces;
using PaymentService.Services;

namespace PaymentService.Controllers;

[ApiController]
[Route("payments")]
public class PaymentController(
    IWalletService walletService,
    IPaymentRepository paymentRepository,
    ILogger<PaymentController> logger) : ControllerBase
{
    private Guid GetUserId() => Guid.Parse(
        User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub") ?? Guid.Empty.ToString());

    [HttpGet("wallet/balance")]
    [Authorize(Roles = "Recruiter")]
    public async Task<IActionResult> GetBalance()
    {
        var recruiterId = GetUserId();
        await walletService.EnsureWalletExistsAsync(recruiterId);
        var balance = await walletService.GetBalanceAsync(recruiterId);
        return Ok(ResponseEnvelope<object>.Ok(new { balance }, traceId: HttpContext.TraceIdentifier));
    }

    [HttpPost("wallet/add-points")]
    [Authorize(Roles = "Recruiter,Admin")]
    public async Task<IActionResult> AddPoints([FromBody] AddPointsRequest req)
    {
        var traceId = HttpContext.TraceIdentifier;
        var recruiterId = req.RecruiterId != Guid.Empty ? req.RecruiterId : GetUserId();

        var idempotencyKey = $"topup_{recruiterId}_{DateTime.UtcNow.Ticks}";
        await walletService.CreditAsync(recruiterId, req.Points, idempotencyKey, amountPaid: req.AmountPaid ?? req.Points);
        var balance = await walletService.GetBalanceAsync(recruiterId);

        return Ok(ResponseEnvelope<object>.Ok(new { message = $"{req.Points} points added.", newBalance = balance }, traceId: traceId));
    }

    [HttpPost("wallet/deduct")]
    public async Task<IActionResult> Deduct([FromBody] DeductRequest req)
    {
        var traceId = HttpContext.TraceIdentifier;
        var (success, error) = await walletService.DeductAsync(req.RecruiterId, req.Action);

        if (!success)
        {
            if (error.Contains("Insufficient"))
                return StatusCode(402, ResponseEnvelope<object>.Fail(error, traceId));
            if (error.Contains("conflict"))
                return Conflict(ResponseEnvelope<object>.Fail(error, traceId));
            return BadRequest(ResponseEnvelope<object>.Fail(error, traceId));
        }

        return Ok(ResponseEnvelope<object>.Ok(new { message = "Points deducted." }, traceId: traceId));
    }

    [HttpPost("wallet/unlock-contact")]
    [Authorize(Roles = "Recruiter")]
    public async Task<IActionResult> UnlockContact([FromBody] UnlockContactRequest req)
    {
        var traceId = HttpContext.TraceIdentifier;
        var recruiterId = GetUserId();

        // Ensure wallet exists before attempting deduction
        await walletService.EnsureWalletExistsAsync(recruiterId);

        var (success, error) = await walletService.DeductAsync(recruiterId, "ContactUnlock");

        if (!success)
        {
            if (error.Contains("Insufficient"))
                return StatusCode(402, ResponseEnvelope<object>.Fail(error, traceId));
            return BadRequest(ResponseEnvelope<object>.Fail(error, traceId));
        }

        return Ok(ResponseEnvelope<object>.Ok(new
        {
            jobSeekerId = req.JobSeekerId,
            message = "Contact unlocked."
        }, traceId: traceId));
    }

    [HttpGet("wallet/transactions")]
    [Authorize(Roles = "Recruiter")]
    public async Task<IActionResult> GetTransactions([FromQuery] int page = 1, [FromQuery] int limit = 20)
    {
        var recruiterId = GetUserId();
        var (txns, _) = await paymentRepository.GetTransactionsAsync(recruiterId, page, limit);
        return Ok(ResponseEnvelope<object>.Ok(txns, new { page, limit }, HttpContext.TraceIdentifier));
    }

    [HttpGet("admin/transactions")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetAllTransactions(
        [FromQuery] DateTime? from, [FromQuery] DateTime? to,
        [FromQuery] int page = 1, [FromQuery] int limit = 200)
    {
        var (txns, total) = await paymentRepository.GetTransactionsAsync(null, page, limit, from, to);
        return Ok(ResponseEnvelope<object>.Ok(txns, new { page, limit, total }, HttpContext.TraceIdentifier));
    }

    [HttpGet("admin/revenue")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetRevenue([FromQuery] DateTime? from, [FromQuery] DateTime? to)
    {
        var revenue = await paymentRepository.GetRevenueReportAsync(from, to);
        return Ok(ResponseEnvelope<object>.Ok(revenue, traceId: HttpContext.TraceIdentifier));
    }
}
