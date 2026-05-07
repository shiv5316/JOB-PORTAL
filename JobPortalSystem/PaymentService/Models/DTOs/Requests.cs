namespace PaymentService.Models.DTOs;

public class DeductRequest { public Guid RecruiterId { get; set; } public string Action { get; set; } = string.Empty; }
public class UnlockContactRequest { public Guid JobSeekerId { get; set; } }
public class AddPointsRequest
{
    public Guid RecruiterId { get; set; }
    public int Points { get; set; }
    public decimal? AmountPaid { get; set; }
}
