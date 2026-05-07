using PaymentService.Data.Entities;
using PaymentService.Models.DTOs;

namespace PaymentService.Repositories.Interfaces;

public interface IPaymentRepository
{
    Task<RecruiterWallet?> GetWalletAsync(Guid recruiterId);
    Task EnsureWalletExistsAsync(Guid recruiterId);
    Task UpdateWalletAsync(RecruiterWallet wallet);
    Task AddTransactionAsync(Transaction transaction);
    Task<bool> TransactionIdempotencyExistsAsync(string idempotencyKey);
    Task<PointsDeductionRule?> GetDeductionRuleAsync(string action);
    Task<(List<TransactionResponseDto> Transactions, int TotalCount)> GetTransactionsAsync(Guid? recruiterId, int page, int limit, DateTime? from = null, DateTime? to = null);
    Task<List<RevenueReportDto>> GetRevenueReportAsync(DateTime? from = null, DateTime? to = null);
    Task SaveChangesAsync();
}
