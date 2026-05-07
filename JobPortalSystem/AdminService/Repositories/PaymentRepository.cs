using AdminService.Data;
using AdminService.Models;
using AdminService.Repositories.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace AdminService.Repositories;

public class PaymentRepository(PaymentReadDbContext paymentDb) : IPaymentRepository
{
    public async Task<(List<TransactionReadModel> Transactions, int Total)> GetTransactionsAsync(
        int page, int limit, DateTime? from = null, DateTime? to = null)
    {
        var query = paymentDb.Transactions.AsQueryable();
        if (from.HasValue) query = query.Where(t => t.CreatedAt >= DateTime.SpecifyKind(from.Value.Date, DateTimeKind.Utc));
        if (to.HasValue)   query = query.Where(t => t.CreatedAt < DateTime.SpecifyKind(to.Value.Date.AddDays(1), DateTimeKind.Utc));

        var total = await query.CountAsync();
        var txns = await query
            .OrderByDescending(t => t.CreatedAt)
            .Skip((page - 1) * limit)
            .Take(limit)
            .ToListAsync();

        return (txns, total);
    }

    public Task<decimal> GetTotalRevenueAsync() =>
        paymentDb.Transactions
            .Where(t => t.Type == "Credit")
            .SumAsync(t => (decimal)(t.AmountPaid ?? t.Points));

    public async Task<List<RevenueReportItem>> GetRevenueAsync(DateTime? from = null, DateTime? to = null)
    {
        var query = paymentDb.Transactions
            .Where(t => t.Type == "Credit");

        if (from.HasValue) query = query.Where(t => t.CreatedAt >= DateTime.SpecifyKind(from.Value.Date, DateTimeKind.Utc));
        if (to.HasValue)   query = query.Where(t => t.CreatedAt < DateTime.SpecifyKind(to.Value.Date.AddDays(1), DateTimeKind.Utc));

        return await query
            .GroupBy(t => t.CreatedAt.Date)
            .Select(g => new RevenueReportItem
            {
                Date = g.Key,
                TotalAmount = g.Sum(t => (decimal)(t.AmountPaid ?? t.Points)),
                Count = g.Count()
            })
            .OrderBy(r => r.Date)
            .ToListAsync();
    }
}
