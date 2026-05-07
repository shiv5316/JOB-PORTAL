using Microsoft.EntityFrameworkCore;
using PaymentService.Data;
using PaymentService.Data.Entities;
using PaymentService.Models.DTOs;
using PaymentService.Repositories.Interfaces;

namespace PaymentService.Repositories;

public class PaymentRepository(PaymentDbContext db) : IPaymentRepository
{
    public Task<RecruiterWallet?> GetWalletAsync(Guid recruiterId)
    {
        return db.RecruiterWallets.FirstOrDefaultAsync(w => w.RecruiterId == recruiterId);
    }

    public async Task EnsureWalletExistsAsync(Guid recruiterId)
    {
        if (!await db.RecruiterWallets.AnyAsync(w => w.RecruiterId == recruiterId))
        {
            db.RecruiterWallets.Add(new RecruiterWallet { RecruiterId = recruiterId });
            await db.SaveChangesAsync();
        }
    }

    public Task UpdateWalletAsync(RecruiterWallet wallet)
    {
        db.RecruiterWallets.Update(wallet);
        return Task.CompletedTask;
    }

    public Task AddTransactionAsync(Transaction transaction)
    {
        db.Transactions.Add(transaction);
        return Task.CompletedTask;
    }

    public Task<bool> TransactionIdempotencyExistsAsync(string idempotencyKey)
    {
        return db.Transactions.AnyAsync(t => t.IdempotencyKey == idempotencyKey);
    }

    public Task<PointsDeductionRule?> GetDeductionRuleAsync(string action)
    {
        return db.PointsDeductionRules.FirstOrDefaultAsync(r => r.Action == action && r.IsActive);
    }

    public async Task<(List<TransactionResponseDto> Transactions, int TotalCount)> GetTransactionsAsync(
        Guid? recruiterId, int page, int limit, DateTime? from = null, DateTime? to = null)
    {
        var query = db.Transactions.AsQueryable();

        if (recruiterId.HasValue)
        {
            var wallet = await db.RecruiterWallets.FirstOrDefaultAsync(w => w.RecruiterId == recruiterId.Value);
            if (wallet == null) return (new List<TransactionResponseDto>(), 0);
            query = query.Where(t => t.WalletId == wallet.Id);
        }

        if (from.HasValue) query = query.Where(t => t.CreatedAt >= DateTime.SpecifyKind(from.Value.Date, DateTimeKind.Utc));
        if (to.HasValue)   query = query.Where(t => t.CreatedAt < DateTime.SpecifyKind(to.Value.Date.AddDays(1), DateTimeKind.Utc));

        var total = await query.CountAsync();
        var txns = await query
            .OrderByDescending(t => t.CreatedAt)
            .Skip((page - 1) * limit)
            .Take(limit)
            .ToListAsync();

        return (txns.Select(TransactionResponseDto.FromEntity).ToList(), total);
    }

    public async Task<List<RevenueReportDto>> GetRevenueReportAsync(DateTime? from = null, DateTime? to = null)
    {
        var query = db.Transactions
            .Where(t => t.Type == TransactionType.Credit && t.AmountPaid.HasValue);

        if (from.HasValue) query = query.Where(t => t.CreatedAt >= DateTime.SpecifyKind(from.Value.Date, DateTimeKind.Utc));
        if (to.HasValue)   query = query.Where(t => t.CreatedAt < DateTime.SpecifyKind(to.Value.Date.AddDays(1), DateTimeKind.Utc));

        return await query
            .GroupBy(t => t.CreatedAt.Date)
            .Select(g => new RevenueReportDto
            {
                Date = g.Key,
                TotalAmount = g.Sum(t => t.AmountPaid ?? 0),
                Count = g.Count()
            })
            .OrderByDescending(r => r.Date)
            .ToListAsync();
    }

    public Task SaveChangesAsync()
    {
        return db.SaveChangesAsync();
    }
}
