using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using ResumeService.Common;
using ResumeService.Data.Entities;
using ResumeService.Models.DTOs;
using ResumeService.Repositories.Interfaces;
using ResumeService.Services;
using System.Security.Claims;
using ResumeService.Data;
using MassTransit;
using Microsoft.EntityFrameworkCore;
using System.Net.Http.Json;

namespace ResumeService.Controllers;

[ApiController]
[Route("resumes")]
public class ResumesController(
    IResumeRepository resumeRepository,
    IPdfGeneratorService pdfService,
    ResumeDbContext db,
    IPublishEndpoint publishEndpoint,
    IHttpClientFactory httpClientFactory,
    IConfiguration configuration,
    ILogger<ResumesController> logger) : ControllerBase
{
    private Guid GetUserId() =>
        Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? User.FindFirstValue("sub")
            ?? Guid.Empty.ToString());

    [HttpGet("templates")]
    public IActionResult GetTemplates() =>
        Ok(ResponseEnvelope<object>.Ok(
            new[]
            {
                new { templateId = "Classic",  name = "Classic"  },
                new { templateId = "Modern",   name = "Modern"   },
                new { templateId = "Minimal",  name = "Minimal"  },
                new { templateId = "Creative", name = "Creative" }
            },
            traceId: HttpContext.TraceIdentifier));

    [HttpGet("my")]
    [Authorize(Roles = "JobSeeker")]
    public async Task<IActionResult> GetMyResumes()
    {
        var ownerId = GetUserId();
        var resumes = await resumeRepository.GetResumesByOwnerAsync(ownerId);
        var dtos = resumes.Select(r => new { r.Id, r.Title, r.Summary, r.TemplateId, r.UpdatedAt }).ToList();
        return Ok(ResponseEnvelope<object>.Ok(dtos, traceId: HttpContext.TraceIdentifier));
    }

    [HttpPost]
    [Authorize(Roles = "JobSeeker")]
    public async Task<IActionResult> CreateResume([FromBody] CreateResumeRequest req)
    {
        var ownerId = GetUserId();
        var resume = new Resume
        {
            OwnerId = ownerId,
            Title = req.Title,
            Summary = req.Summary,
            TemplateId = req.TemplateId ?? "Classic",
            Certifications = req.Certifications
        };

        if (req.Educations != null)
            foreach (var e in req.Educations)
                resume.Educations.Add(new ResumeEducation
                {
                    Institution = e.Institution, Degree = e.Degree,
                    FieldOfStudy = e.FieldOfStudy, StartDate = e.StartDate, EndDate = e.EndDate
                });

        if (req.Experiences != null)
            foreach (var e in req.Experiences)
                resume.Experiences.Add(new ResumeExperience
                {
                    Company = e.Company, JobTitle = e.JobTitle, Description = e.Description,
                    StartDate = e.StartDate, EndDate = e.EndDate, IsCurrentRole = e.IsCurrentRole
                });

        if (req.Skills != null)
            foreach (var s in req.Skills)
                resume.Skills.Add(new ResumeSkill { Name = s.Name, Level = s.Level });

        if (req.Projects != null)
            foreach (var p in req.Projects)
                resume.Projects.Add(new ResumeProject { Name = p.Name, Description = p.Description, Url = p.Url });

        await resumeRepository.AddResumeAsync(resume);
        return StatusCode(201, ResponseEnvelope<object>.Ok(new { resumeId = resume.Id }, traceId: HttpContext.TraceIdentifier));
    }

    [HttpPut("{resumeId:guid}")]
    [Authorize(Roles = "JobSeeker")]
    public async Task<IActionResult> UpdateResume(Guid resumeId, [FromBody] CreateResumeRequest req)
    {
        var ownerId = GetUserId();
        
        using var transaction = await db.Database.BeginTransactionAsync();
        try
        {
            var resume = await resumeRepository.GetResumeWithDetailsAsync(resumeId);

            if (resume == null)
                return NotFound(ResponseEnvelope<object>.Fail("Resume not found.", HttpContext.TraceIdentifier));
            if (resume.OwnerId != ownerId)
                return Forbid();

            resume.Title = req.Title;
            resume.Summary = req.Summary;
            resume.TemplateId = req.TemplateId ?? resume.TemplateId;
            resume.Certifications = req.Certifications;
            resume.UpdatedAt = DateTime.UtcNow;

            await resumeRepository.RemoveDetailsAsync(resume);

            if (req.Educations != null)
                foreach (var e in req.Educations)
                    resume.Educations.Add(new ResumeEducation
                    {
                        Institution = e.Institution, Degree = e.Degree,
                        FieldOfStudy = e.FieldOfStudy, StartDate = e.StartDate, EndDate = e.EndDate
                    });

            if (req.Experiences != null)
                foreach (var e in req.Experiences)
                    resume.Experiences.Add(new ResumeExperience
                    {
                        Company = e.Company, JobTitle = e.JobTitle, Description = e.Description,
                        StartDate = e.StartDate, EndDate = e.EndDate, IsCurrentRole = e.IsCurrentRole
                    });

            if (req.Skills != null)
                foreach (var s in req.Skills)
                    resume.Skills.Add(new ResumeSkill { Name = s.Name, Level = s.Level });

            if (req.Projects != null)
                foreach (var p in req.Projects)
                    resume.Projects.Add(new ResumeProject { Name = p.Name, Description = p.Description, Url = p.Url });

            await resumeRepository.SaveChangesAsync();
            await transaction.CommitAsync();
            
            return Ok(ResponseEnvelope<object>.Ok(new { resumeId }, traceId: HttpContext.TraceIdentifier));
        }
        catch (Exception)
        {
            await transaction.RollbackAsync();
            throw;
        }
    }

    [HttpGet("{resumeId:guid}/pdf")]
    [Authorize(Roles = "JobSeeker")]
    public async Task<IActionResult> GetPdf(Guid resumeId)
    {
        var ownerId = GetUserId();
        var resume = await resumeRepository.GetResumeWithDetailsAsync(resumeId);

        if (resume == null)
            return NotFound(ResponseEnvelope<object>.Fail("Resume not found.", HttpContext.TraceIdentifier));
        if (resume.OwnerId != ownerId)
            return Forbid();

        var pdf = pdfService.GeneratePdf(resume);
        return File(pdf, "application/pdf", $"resume-{resumeId}.pdf");
    }

    [HttpPost("{resumeId:guid}/unlock")]
    [Authorize(Roles = "Recruiter")]
    public async Task<IActionResult> UnlockResume(Guid resumeId)
    {
        var recruiterId = GetUserId();
        var traceId = HttpContext.TraceIdentifier;

        var resume = await resumeRepository.GetResumeWithDetailsAsync(resumeId);
        if (resume == null)
            return NotFound(ResponseEnvelope<object>.Fail("Resume not found.", traceId));

        var req = new ResumeUnlockRequest
        {
            RecruiterId = recruiterId,
            ResumeId = resumeId,
            Status = "Pending"
        };
        db.ResumeUnlockRequests.Add(req);
        await db.SaveChangesAsync();

        await publishEndpoint.Publish(new JobPortalSystem.Messages.UnlockResumeRequested(req.Id, recruiterId, resumeId));

        return Accepted(ResponseEnvelope<object>.Ok(new { unlockRequestId = req.Id, status = "Processing" }, traceId: traceId));
    }

    [HttpGet("unlock-status/{unlockRequestId:guid}")]
    [Authorize(Roles = "Recruiter")]
    public async Task<IActionResult> GetUnlockStatus(Guid unlockRequestId)
    {
        var recruiterId = GetUserId();
        var traceId = HttpContext.TraceIdentifier;

        var req = await db.ResumeUnlockRequests.FindAsync(unlockRequestId);
        if (req == null)
            return NotFound(ResponseEnvelope<object>.Fail("Unlock request not found.", traceId));

        if (req.RecruiterId != recruiterId)
            return Forbid();

        return Ok(ResponseEnvelope<object>.Ok(new { unlockRequestId, status = req.Status }, traceId: traceId));
    }

    [HttpGet("{resumeId:guid}")]
    [Authorize(Roles = "JobSeeker")]
    public async Task<IActionResult> GetResume(Guid resumeId)
    {
        var ownerId = GetUserId();
        var traceId = HttpContext.TraceIdentifier;

        var resume = await resumeRepository.GetResumeWithDetailsAsync(resumeId);
        if (resume == null)
            return NotFound(ResponseEnvelope<object>.Fail("Resume not found.", traceId));
        if (resume.OwnerId != ownerId)
            return Forbid();

        var dto = ResumeResponseDto.FromEntity(resume);
        return Ok(ResponseEnvelope<object>.Ok(dto, traceId: traceId));
    }

    [HttpGet("{resumeId:guid}/view")]
    [Authorize(Roles = "Recruiter")]
    public async Task<IActionResult> ViewResume(Guid resumeId)
    {
        var recruiterId = GetUserId();
        var traceId = HttpContext.TraceIdentifier;

        // Check if already unlocked
        var isUnlocked = await db.UnlockedResumes.AnyAsync(u => u.RecruiterId == recruiterId && u.ResumeId == resumeId);

        if (!isUnlocked)
        {
            // Deduct points synchronously via PaymentService HTTP call
            var paymentBaseUrl = configuration["PaymentService:BaseUrl"] ?? "http://localhost:5005";
            using var http = httpClientFactory.CreateClient();
            // Forward the recruiter's JWT so PaymentService can identify them
            var authHeader = Request.Headers.Authorization.ToString();

            var deductResp = await http.SendAsync(new HttpRequestMessage(HttpMethod.Post,
                $"{paymentBaseUrl}/payments/wallet/deduct")
            {
                Content = JsonContent.Create(new { recruiterId, action = "ResumeView" }),
                Headers = { { "Authorization", authHeader } }
            });

            if (!deductResp.IsSuccessStatusCode)
            {
                var body = await deductResp.Content.ReadAsStringAsync();
                if ((int)deductResp.StatusCode == 402)
                    return StatusCode(402, ResponseEnvelope<object>.Fail("Insufficient points to view this resume.", traceId));
                return StatusCode(402, ResponseEnvelope<object>.Fail("Payment required to view this resume.", traceId));
            }

            // Grant access
            db.UnlockedResumes.Add(new ResumeService.Data.Entities.UnlockedResume
            {
                RecruiterId = recruiterId,
                ResumeId = resumeId,
                UnlockedAt = DateTime.UtcNow
            });
            await db.SaveChangesAsync();
        }

        var resume = await resumeRepository.GetResumeWithDetailsAsync(resumeId);
        if (resume == null)
            return NotFound(ResponseEnvelope<object>.Fail("Resume not found.", traceId));

        var dto = ResumeResponseDto.FromEntity(resume);
        return Ok(ResponseEnvelope<object>.Ok(dto, traceId: traceId));
    }

    [HttpPost("upload")]
    [Authorize(Roles = "JobSeeker")]
    [RequestSizeLimit(10 * 1024 * 1024)] // 10 MB
    public async Task<IActionResult> UploadResume([FromForm] string title, IFormFile file)
    {
        var ownerId = GetUserId();
        var traceId = HttpContext.TraceIdentifier;

        if (file == null || file.Length == 0)
            return BadRequest(ResponseEnvelope<object>.Fail("No file provided.", traceId));

        if (!file.ContentType.Equals("application/pdf", StringComparison.OrdinalIgnoreCase)
            && !file.FileName.EndsWith(".pdf", StringComparison.OrdinalIgnoreCase))
            return BadRequest(ResponseEnvelope<object>.Fail("Only PDF files are allowed.", traceId));

        if (string.IsNullOrWhiteSpace(title))
            return BadRequest(ResponseEnvelope<object>.Fail("Title is required.", traceId));

        // Store file in uploads folder
        var uploadsDir = Path.Combine("uploads", "resumes");
        Directory.CreateDirectory(uploadsDir);
        var fileName = $"{Guid.NewGuid()}.pdf";
        var filePath = Path.Combine(uploadsDir, fileName);

        await using (var stream = System.IO.File.Create(filePath))
            await file.CopyToAsync(stream);

        var resume = new Resume
        {
            OwnerId = ownerId,
            Title = title.Trim(),
            PdfPath = filePath,
            TemplateId = "Uploaded"
        };

        await resumeRepository.AddResumeAsync(resume);
        return StatusCode(201, ResponseEnvelope<object>.Ok(new { resumeId = resume.Id }, traceId: traceId));
    }

    [HttpGet("{resumeId:guid}/download")]
    [Authorize(Roles = "JobSeeker")]
    public async Task<IActionResult> DownloadUploadedPdf(Guid resumeId)
    {
        var ownerId = GetUserId();
        var traceId = HttpContext.TraceIdentifier;

        var resume = await resumeRepository.GetResumeWithDetailsAsync(resumeId);
        if (resume == null)
            return NotFound(ResponseEnvelope<object>.Fail("Resume not found.", traceId));
        if (resume.OwnerId != ownerId)
            return Forbid();
        if (string.IsNullOrEmpty(resume.PdfPath) || !System.IO.File.Exists(resume.PdfPath))
            return NotFound(ResponseEnvelope<object>.Fail("No uploaded PDF for this resume.", traceId));

        var bytes = await System.IO.File.ReadAllBytesAsync(resume.PdfPath);
        return File(bytes, "application/pdf", $"{resume.Title}.pdf");
    }

    [HttpGet("{resumeId:guid}/view-pdf")]
    [Authorize(Roles = "Recruiter")]
    public async Task<IActionResult> ViewUploadedPdf(Guid resumeId)
    {
        var recruiterId = GetUserId();
        var traceId = HttpContext.TraceIdentifier;

        var isUnlocked = await db.UnlockedResumes.AnyAsync(u => u.RecruiterId == recruiterId && u.ResumeId == resumeId);
        if (!isUnlocked)
            return StatusCode(402, ResponseEnvelope<object>.Fail("Resume not unlocked.", traceId));

        var resume = await resumeRepository.GetResumeWithDetailsAsync(resumeId);
        if (resume == null)
            return NotFound(ResponseEnvelope<object>.Fail("Resume not found.", traceId));
        if (string.IsNullOrEmpty(resume.PdfPath) || !System.IO.File.Exists(resume.PdfPath))
            return NotFound(ResponseEnvelope<object>.Fail("No uploaded PDF for this resume.", traceId));

        var bytes = await System.IO.File.ReadAllBytesAsync(resume.PdfPath);
        return File(bytes, "application/pdf", $"{resume.Title}.pdf");
    }

    [HttpDelete("{resumeId:guid}")]
    [Authorize(Roles = "JobSeeker")]
    public async Task<IActionResult> DeleteResume(Guid resumeId)
    {
        var ownerId = GetUserId();
        var traceId = HttpContext.TraceIdentifier;

        var resume = await resumeRepository.GetResumeWithDetailsAsync(resumeId);
        if (resume == null)
            return NotFound(ResponseEnvelope<object>.Fail("Resume not found.", traceId));
        if (resume.OwnerId != ownerId)
            return Forbid();

        await resumeRepository.RemoveDetailsAsync(resume);
        await resumeRepository.DeleteResumeAsync(resume);
        await resumeRepository.SaveChangesAsync();

        return Ok(ResponseEnvelope<object>.Ok(new { resumeId, deleted = true }, traceId: traceId));
    }
}
