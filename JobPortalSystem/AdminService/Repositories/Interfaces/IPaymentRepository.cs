using AdminService.Data;
using AdminService.Models;

namespace AdminService.Repositories.Interfaces;

public interface IPaymentRepository
{
    Task<(List<TransactionReadModel> Transactions, int Total)> GetTransactionsAsync(int page, int limit, DateTime? from = null, DateTime? to = null);
    Task<List<RevenueReportItem>> GetRevenueAsync(DateTime? from = null, DateTime? to = null);
    Task<decimal> GetTotalRevenueAsync();
}
