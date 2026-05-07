# Low-Level Design (LLD)
# Job Portal System

---

**Document Version:** 1.0
**Date:** May 2026
**Project:** Job Portal — Microservices-Based Recruitment Platform

---

## Table of Contents

1. [Database Schemas](#1-database-schemas)
2. [API Contracts](#2-api-contracts)
3. [Service Internal Design](#3-service-internal-design)
4. [Frontend Architecture](#4-frontend-architecture)
5. [Authentication Flow — Detailed](#5-authentication-flow--detailed)
6. [Inter-Service Communication](#6-inter-service-communication)
7. [Error Handling & Response Format](#7-error-handling--response-format)
8. [Security Implementation](#8-security-implementation)
9. [Sequence Diagrams](#9-sequence-diagrams)
10. [Frontend Component Tree](#10-frontend-component-tree)

---

## 1. Database Schemas

### 1.1 IdentityDb — Users & Auth

**Table: Users**

| Column | Type | Constraints | Description |
|---|---|---|---|
| Id | UNIQUEIDENTIFIER | PK, DEFAULT NEWID() | User unique identifier |
| Email | NVARCHAR(256) | NOT NULL, UNIQUE | Login email |
| PasswordHash | NVARCHAR(MAX) | NOT NULL | BCrypt hashed password |
| Role | NVARCHAR(20) | NOT NULL | JobSeeker / Recruiter / Admin |
| DisplayName | NVARCHAR(100) | NULL | Optional display name |
| EmailVerified | BIT | DEFAULT 0 | Email verification status |
| EmailVerificationToken | NVARCHAR(MAX) | NULL | One-time verification token |
| EmailVerificationTokenExpiry | DATETIME2 | NULL | Token expiry (24h) |
| PasswordResetToken | NVARCHAR(MAX) | NULL | One-time reset token |
| PasswordResetTokenExpiry | DATETIME2 | NULL | Token expiry (1h) |
| FailedLoginAttempts | INT | DEFAULT 0 | Lockout counter |
| LockoutEnd | DATETIME2 | NULL | Lockout expiry timestamp |
| IsDeleted | BIT | DEFAULT 0 | Soft-delete / block flag |
| CreatedAt | DATETIME2 | DEFAULT GETUTCDATE() | Registration timestamp |
| UpdatedAt | DATETIME2 | DEFAULT GETUTCDATE() | Last update timestamp |


**Table: RefreshTokens**

| Column | Type | Constraints | Description |
|---|---|---|---|
| Id | UNIQUEIDENTIFIER | PK | Token identifier |
| UserId | UNIQUEIDENTIFIER | FK → Users.Id | Owner user |
| Token | NVARCHAR(MAX) | NOT NULL | Hashed refresh token |
| ExpiresAt | DATETIME2 | NOT NULL | Expiry (7 days) |
| IsRevoked | BIT | DEFAULT 0 | Revocation flag |
| CreatedAt | DATETIME2 | DEFAULT GETUTCDATE() | Issue timestamp |

---

### 1.2 JobDb — Jobs & Companies

**Table: Companies**

| Column | Type | Constraints | Description |
|---|---|---|---|
| Id | UNIQUEIDENTIFIER | PK | Company identifier |
| Name | NVARCHAR(200) | NOT NULL | Company name |
| Description | NVARCHAR(MAX) | NULL | Company description |
| Website | NVARCHAR(500) | NULL | Company website URL |
| LogoUrl | NVARCHAR(500) | NULL | Logo image URL |
| Industry | NVARCHAR(100) | NULL | Industry sector |
| Location | NVARCHAR(200) | NULL | Headquarters location |
| CreatedByRecruiterId | UNIQUEIDENTIFIER | NULL | Recruiter who created it |
| CreatedAt | DATETIME2 | DEFAULT GETUTCDATE() | Creation timestamp |

**Table: Jobs**

| Column | Type | Constraints | Description |
|---|---|---|---|
| Id | UNIQUEIDENTIFIER | PK | Job identifier |
| CompanyId | UNIQUEIDENTIFIER | FK → Companies.Id | Owning company |
| PostedByRecruiterId | UNIQUEIDENTIFIER | NOT NULL | Recruiter who posted |
| Title | NVARCHAR(300) | NOT NULL | Job title |
| Description | NVARCHAR(MAX) | NOT NULL | Full job description |
| Location | NVARCHAR(200) | NOT NULL | Job location |
| JobType | NVARCHAR(20) | NOT NULL | FullTime/PartTime/Contract/Remote |
| SalaryMin | DECIMAL(18,2) | NULL | Minimum salary (₹) |
| SalaryMax | DECIMAL(18,2) | NULL | Maximum salary (₹) |
| ModerationStatus | NVARCHAR(20) | DEFAULT 'Pending' | Pending/Approved/Flagged |
| CreatedAt | DATETIME2 | DEFAULT GETUTCDATE() | Post timestamp |
| UpdatedAt | DATETIME2 | DEFAULT GETUTCDATE() | Last update timestamp |

**Table: CompanyReviews**

| Column | Type | Constraints | Description |
|---|---|---|---|
| Id | UNIQUEIDENTIFIER | PK | Review identifier |
| CompanyId | UNIQUEIDENTIFIER | FK → Companies.Id | Reviewed company |
| ReviewerId | UNIQUEIDENTIFIER | NOT NULL | Job seeker who reviewed |
| Rating | INT | NOT NULL, CHECK 1-5 | Star rating |
| Comment | NVARCHAR(1000) | NOT NULL | Review text |
| IsApproved | BIT | DEFAULT 1 | Moderation flag |
| CreatedAt | DATETIME2 | DEFAULT GETUTCDATE() | Review timestamp |


---

### 1.3 ApplicationDb — Job Applications

**Table: Applications**

| Column | Type | Constraints | Description |
|---|---|---|---|
| Id | UNIQUEIDENTIFIER | PK | Application identifier |
| JobSeekerId | UNIQUEIDENTIFIER | NOT NULL | Applicant user ID |
| JobId | UNIQUEIDENTIFIER | NOT NULL | Applied job ID |
| ResumeId | UNIQUEIDENTIFIER | NULL | Attached resume ID |
| Status | NVARCHAR(20) | DEFAULT 'Submitted' | Submitted/Reviewed/Shortlisted/Rejected/Withdrawn |
| CoverLetter | NVARCHAR(2000) | NULL | Optional cover letter |
| AppliedAt | DATETIME2 | DEFAULT GETUTCDATE() | Application timestamp |
| UpdatedAt | DATETIME2 | DEFAULT GETUTCDATE() | Last status change |

**Table: ApplicationStatusHistory**

| Column | Type | Constraints | Description |
|---|---|---|---|
| Id | UNIQUEIDENTIFIER | PK | History entry ID |
| ApplicationId | UNIQUEIDENTIFIER | FK → Applications.Id | Parent application |
| Status | NVARCHAR(20) | NOT NULL | Status at this point |
| ChangedAt | DATETIME2 | DEFAULT GETUTCDATE() | When status changed |
| Note | NVARCHAR(500) | NULL | Optional recruiter note |

**Unique Constraint:** (JobSeekerId, JobId) — one application per job per seeker

---

### 1.4 ResumeDb — Resumes

**Table: Resumes**

| Column | Type | Constraints | Description |
|---|---|---|---|
| Id | UNIQUEIDENTIFIER | PK | Resume identifier |
| OwnerId | UNIQUEIDENTIFIER | NOT NULL | Job seeker user ID |
| Title | NVARCHAR(200) | NOT NULL | Resume title |
| Summary | NVARCHAR(MAX) | NULL | Professional summary (HTML) |
| TemplateId | NVARCHAR(50) | DEFAULT 'Classic' | Classic/Modern/Minimal/Creative |
| Certifications | NVARCHAR(MAX) | NULL | JSON array of certifications |
| CreatedAt | DATETIME2 | DEFAULT GETUTCDATE() | Creation timestamp |
| UpdatedAt | DATETIME2 | DEFAULT GETUTCDATE() | Last update timestamp |

**Table: ResumeEducations**

| Column | Type | Description |
|---|---|---|
| Id | UNIQUEIDENTIFIER | PK |
| ResumeId | UNIQUEIDENTIFIER | FK → Resumes.Id |
| Institution | NVARCHAR(200) | School/University name |
| Degree | NVARCHAR(200) | Degree title |
| FieldOfStudy | NVARCHAR(200) | Major/specialization |
| StartDate | NVARCHAR(20) | Start year/month |
| EndDate | NVARCHAR(20) | End year/month (null = Present) |

**Table: ResumeExperiences**

| Column | Type | Description |
|---|---|---|
| Id | UNIQUEIDENTIFIER | PK |
| ResumeId | UNIQUEIDENTIFIER | FK → Resumes.Id |
| Company | NVARCHAR(200) | Employer name |
| JobTitle | NVARCHAR(200) | Position held |
| Description | NVARCHAR(MAX) | Role description (HTML) |
| StartDate | NVARCHAR(20) | Start year/month |
| EndDate | NVARCHAR(20) | End year/month (null = Current) |

**Table: ResumeSkills**

| Column | Type | Description |
|---|---|---|
| Id | UNIQUEIDENTIFIER | PK |
| ResumeId | UNIQUEIDENTIFIER | FK → Resumes.Id |
| Name | NVARCHAR(100) | Skill name |
| Level | NVARCHAR(20) | Beginner/Intermediate/Expert |

**Table: ResumeProjects**

| Column | Type | Description |
|---|---|---|
| Id | UNIQUEIDENTIFIER | PK |
| ResumeId | UNIQUEIDENTIFIER | FK → Resumes.Id |
| Name | NVARCHAR(200) | Project name |
| Description | NVARCHAR(MAX) | Project description |
| Url | NVARCHAR(500) | Project URL (optional) |

**Table: UnlockRequests**

| Column | Type | Description |
|---|---|---|
| Id | UNIQUEIDENTIFIER | PK |
| ResumeId | UNIQUEIDENTIFIER | FK → Resumes.Id |
| RequestedByRecruiterId | UNIQUEIDENTIFIER | Recruiter requesting access |
| Status | NVARCHAR(20) | Pending/Approved/Rejected |
| CreatedAt | DATETIME2 | Request timestamp |


---

### 1.5 PaymentDb — Wallet & Transactions

**Table: RecruiterWallets**

| Column | Type | Constraints | Description |
|---|---|---|---|
| Id | UNIQUEIDENTIFIER | PK | Wallet identifier |
| RecruiterId | UNIQUEIDENTIFIER | NOT NULL, UNIQUE | Owner recruiter |
| Balance | INT | DEFAULT 0 | Current points balance |
| CreatedAt | DATETIME2 | DEFAULT GETUTCDATE() | Wallet creation |
| UpdatedAt | DATETIME2 | DEFAULT GETUTCDATE() | Last transaction |

**Table: Transactions**

| Column | Type | Constraints | Description |
|---|---|---|---|
| Id | UNIQUEIDENTIFIER | PK | Transaction identifier |
| WalletId | UNIQUEIDENTIFIER | FK → RecruiterWallets.Id | Owning wallet |
| Type | NVARCHAR(10) | NOT NULL | Credit / Debit |
| Points | INT | NOT NULL | Points amount |
| Description | NVARCHAR(500) | NULL | Transaction description |
| IdempotencyKey | NVARCHAR(200) | NULL, UNIQUE | Prevents duplicate charges |
| AmountPaid | DECIMAL(18,2) | NULL | Real money paid (for top-ups) |
| Currency | NVARCHAR(10) | NULL | Currency code (INR) |
| CreatedAt | DATETIME2 | DEFAULT GETUTCDATE() | Transaction timestamp |

**Points Pricing:**
- Top-up: ₹1 = 1 point
- Contact unlock: 50 points
- Resume view: 20 points

---

### 1.6 AdminDb — Audit Logs

**Table: AuditLogs**

| Column | Type | Constraints | Description |
|---|---|---|---|
| Id | UNIQUEIDENTIFIER | PK | Log entry identifier |
| AdminId | UNIQUEIDENTIFIER | NOT NULL | Admin who performed action |
| Action | NVARCHAR(100) | NOT NULL | Action name (e.g. ApproveJob) |
| TargetType | NVARCHAR(50) | NOT NULL | Entity type (User/Job) |
| TargetId | UNIQUEIDENTIFIER | NOT NULL | Affected entity ID |
| Details | NVARCHAR(MAX) | NULL | JSON details of change |
| CreatedAt | DATETIME2 | DEFAULT GETUTCDATE() | Action timestamp |

---

## 2. API Contracts

### 2.1 Identity Service — Auth Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | /gateway/auth/register | None | Register new user |
| POST | /gateway/auth/login | None | Login, returns JWT + refresh token |
| GET | /gateway/auth/verify-email?token= | None | Verify email address |
| POST | /gateway/auth/forgot-password | None | Send password reset email |
| POST | /gateway/auth/reset-password | None | Reset password with token |
| POST | /gateway/auth/refresh-token | None | Refresh access token |
| POST | /gateway/auth/logout | Bearer | Revoke refresh token |
| GET | /gateway/auth/me | Bearer | Get current user profile |
| GET | /gateway/auth/public-key | None | Get RSA public key (PEM) |

**POST /gateway/auth/login — Request:**
```json
{ "email": "user@example.com", "password": "Password123!" }
```

**POST /gateway/auth/login — Response 200:**
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGci...",
    "refreshToken": "abc123...",
    "expiresIn": 900
  }
}
```

**JWT Payload Claims:**
```json
{
  "sub": "user-guid",
  "email": "user@example.com",
  "http://schemas.microsoft.com/ws/2008/06/identity/claims/role": "Recruiter",
  "companyId": "company-guid-or-null",
  "exp": 1234567890
}
```


---

### 2.2 Job Catalog Service — Jobs & Companies

| Method | Path | Auth | Role | Description |
|---|---|---|---|---|
| GET | /gateway/jobs/search?q=&location=&page= | None | Any | Full-text job search via Elasticsearch |
| GET | /gateway/jobs/my | Bearer | Recruiter | Get recruiter's own jobs |
| GET | /gateway/jobs/{jobId} | Bearer | Any | Get job detail with company info |
| POST | /gateway/jobs | Bearer | Recruiter | Create new job (status: Pending) |
| PUT | /gateway/jobs/{jobId} | Bearer | Recruiter | Update job (blocked if Approved) |
| PATCH | /gateway/jobs/{jobId}/status | Bearer | Admin | Approve or Flag a job |
| GET | /gateway/companies/my | Bearer | Recruiter | Get recruiter's companies |
| GET | /gateway/companies/{companyId} | None | Any | Get company profile |
| POST | /gateway/companies | Bearer | Recruiter | Create new company |
| GET | /gateway/companies/{companyId}/reviews | None | Any | Get company reviews |
| POST | /gateway/companies/{companyId}/reviews | Bearer | JobSeeker | Submit company review |

**POST /gateway/jobs — Request:**
```json
{
  "companyId": "guid",
  "title": "Senior Developer",
  "description": "Full job description...",
  "location": "Bangalore, India",
  "jobType": "FullTime",
  "salaryMin": 800000,
  "salaryMax": 1500000
}
```

**GET /gateway/jobs/search — Response:**
```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "guid",
        "title": "Senior Developer",
        "companyName": "Acme Corp",
        "location": "Bangalore",
        "jobType": "FullTime",
        "salaryMin": 800000,
        "salaryMax": 1500000,
        "postedAt": "2026-05-01T10:00:00Z"
      }
    ],
    "totalCount": 42
  }
}
```

---

### 2.3 Application Service

| Method | Path | Auth | Role | Description |
|---|---|---|---|---|
| GET | /gateway/applications/my | Bearer | JobSeeker | Get seeker's applications |
| POST | /gateway/applications | Bearer | JobSeeker | Submit application |
| GET | /gateway/applications/{id} | Bearer | Any | Get application detail |
| DELETE | /gateway/applications/{id} | Bearer | JobSeeker | Withdraw application |
| GET | /gateway/applications/job/{jobId} | Bearer | Recruiter | Get all apps for a job |
| PATCH | /gateway/applications/{id}/status | Bearer | Recruiter | Update status |
| PATCH | /gateway/applications/{id}/shortlist | Bearer | Recruiter | Shortlist candidate |

**POST /gateway/applications — Request:**
```json
{
  "jobId": "guid",
  "coverLetter": "I am a great fit because...",
  "resumeId": "guid-or-null"
}
```

---

### 2.4 Resume Service

| Method | Path | Auth | Role | Description |
|---|---|---|---|---|
| GET | /gateway/resumes/my | Bearer | JobSeeker | Get seeker's resumes |
| POST | /gateway/resumes | Bearer | JobSeeker | Create resume |
| PUT | /gateway/resumes/{id} | Bearer | JobSeeker | Update resume |
| DELETE | /gateway/resumes/{id} | Bearer | JobSeeker | Delete resume |
| GET | /gateway/resumes/{id}/view | Bearer | Any | View resume (requires unlock for recruiters) |
| GET | /gateway/resumes/{id}/pdf | Bearer | JobSeeker | Download resume as PDF |
| POST | /gateway/resumes/{id}/unlock | Bearer | Recruiter | Request resume unlock |
| GET | /gateway/resumes/unlock-status/{requestId} | Bearer | Recruiter | Poll unlock status |

---

### 2.5 Payment Service

| Method | Path | Auth | Role | Description |
|---|---|---|---|---|
| GET | /gateway/payments/wallet/balance | Bearer | Recruiter | Get wallet balance |
| GET | /gateway/payments/wallet/transactions | Bearer | Recruiter | Get transaction history |
| POST | /gateway/payments/wallet/add-points | Bearer | Recruiter | Add points (demo top-up) |
| POST | /gateway/payments/wallet/unlock-contact | Bearer | Recruiter | Unlock candidate contact (50 pts) |

**POST /gateway/payments/wallet/unlock-contact — Request:**
```json
{ "jobSeekerId": "guid" }
```

**Response 200:**
```json
{
  "success": true,
  "data": {
    "contactInfo": {
      "email": "seeker@example.com",
      "phone": "+91-9876543210",
      "linkedIn": "https://linkedin.com/in/seeker"
    }
  }
}
```

---

### 2.6 Admin Service

| Method | Path | Auth | Role | Description |
|---|---|---|---|---|
| GET | /gateway/admin/users | Bearer | Admin | List users (paginated, filterable) |
| PUT | /gateway/admin/users/{id}/role | Bearer | Admin | Update user role |
| PATCH | /gateway/admin/users/{id}/block | Bearer | Admin | Block user |
| PATCH | /gateway/admin/users/{id}/unblock | Bearer | Admin | Unblock user |
| GET | /gateway/admin/jobs/moderation-queue | Bearer | Admin | Get pending jobs |
| POST | /gateway/admin/jobs/{id}/approve | Bearer | Admin | Approve job |
| POST | /gateway/admin/jobs/{id}/flag | Bearer | Admin | Flag job |
| GET | /gateway/admin/stats | Bearer | Admin | Platform statistics |
| GET | /gateway/admin/audit-logs | Bearer | Admin | Audit log (paginated) |
| GET | /gateway/admin/reports/revenue | Bearer | Admin | Revenue report |


---

## 3. Service Internal Design

### 3.1 Identity Service — Internal Architecture

```
Controllers/
  AuthController.cs          — Register, Login, Verify, Reset, Refresh, Logout, Me
Services/
  AuthService.cs             — Business logic: hashing, token generation, lockout
  RsaKeyProvider.cs          — Loads RSA private key from appsettings/file
  EmailService.cs            — SMTP email sending via Gmail
Data/
  IdentityDbContext.cs       — EF Core context for Users + RefreshTokens
  Entities/
    User.cs                  — User entity with lockout, verification fields
    RefreshToken.cs          — Refresh token with revocation support
```

**Login Logic (AuthService.Login):**
1. Find user by email → 404 if not found
2. Check `IsDeleted` → 403 if blocked
3. Check `LockoutEnd` → 423 if locked out
4. Verify BCrypt password hash → 401 if wrong, increment `FailedLoginAttempts`
5. If `FailedLoginAttempts >= 5` → set `LockoutEnd = now + 15min`
6. Check `EmailVerified` → 403 if not verified
7. Generate RSA-signed JWT (15 min) + random refresh token (7 days)
8. Store hashed refresh token in DB
9. Reset `FailedLoginAttempts = 0`
10. Return tokens

**JWT Generation:**
- Algorithm: RS256 (RSA-2048)
- Claims: sub, email, role, companyId, exp, iat, jti
- Private key loaded from `keys/private.pem` at startup
- Public key exposed at `GET /auth/public-key` for gateway validation

---

### 3.2 Job Catalog Service — Internal Architecture

```
Controllers/
  JobsController.cs          — CRUD for jobs, search, status update
  CompaniesController.cs     — Company CRUD, reviews, my-companies
Services/
  ElasticsearchService.cs    — Index/search/remove jobs in Elasticsearch
Repositories/
  JobRepository.cs           — EF queries for jobs with company joins
  CompanyRepository.cs       — EF queries for companies
Data/
  JobDbContext.cs             — EF context: Jobs, Companies, CompanyReviews
  Entities/
    Job.cs                   — Job entity with ModerationStatus
    Company.cs               — Company entity with CreatedByRecruiterId
    CompanyReview.cs         — Review entity with IsApproved flag
```

**Job Approval Flow:**
1. Recruiter POSTs job → saved with `ModerationStatus = "Pending"`
2. Admin calls `PATCH /jobs/{id}/status` with `{ "status": "Approved" }`
3. `JobsController.UpdateStatus` updates DB + calls `es.UpdateJobAsync(job, companyName)`
4. Elasticsearch indexes the job → now searchable by seekers
5. If flagged: `es.RemoveJobAsync(jobId)` removes from search index

**Edit Lock:**
- `PUT /jobs/{id}` checks `job.ModerationStatus == "Approved"` → returns 400 if true
- Frontend hides Edit button for Approved jobs

---

### 3.3 Application Service — Internal Architecture

```
Controllers/
  ApplicationsController.cs  — Submit, list, update status, shortlist, withdraw
Data/
  ApplicationDbContext.cs    — EF context: Applications, StatusHistory
  Entities/
    Application.cs           — Application with status enum
    StatusHistory.cs         — Immutable status change log
```

**Status State Machine:**
```
Submitted → Reviewed → Shortlisted
Submitted → Rejected
Reviewed  → Rejected
Any       → Withdrawn (by seeker only)
```

**Shortlist Logic:**
- If status is `Submitted`, auto-advance to `Reviewed` first, then `Shortlisted`
- Each status change appends a `StatusHistory` record
- Publishes `ApplicationStatusChanged` event to RabbitMQ

---

### 3.4 Resume Service — Internal Architecture

```
Controllers/
  ResumesController.cs       — CRUD, PDF export, unlock flow
Services/
  PdfService.cs              — Generates PDF from resume data using template
Data/
  ResumeDbContext.cs         — EF context with all resume tables
  Entities/
    Resume.cs                — Root resume entity
    ResumeEducation.cs       — Education entries
    ResumeExperience.cs      — Work experience entries
    ResumeSkill.cs           — Skills with proficiency level
    ResumeProject.cs         — Project entries
    UnlockRequest.cs         — Recruiter unlock requests
```

**Resume Unlock Flow:**
1. Recruiter calls `POST /resumes/{id}/unlock`
2. ResumeService calls PaymentService to deduct 20 points
3. If payment succeeds → creates `UnlockRequest` with `Status = Approved`
4. Recruiter calls `GET /resumes/{id}/view` → returns full resume data
5. If insufficient points → 402 response

---

### 3.5 Payment Service — Internal Architecture

```
Controllers/
  PaymentController.cs       — Wallet balance, top-up, unlock contact, transactions
Data/
  PaymentDbContext.cs        — EF context: RecruiterWallets, Transactions
  Entities/
    RecruiterWallet.cs       — Wallet with points balance
    Transaction.cs           — Credit/Debit transaction log
```

**Idempotency:**
- All debit operations accept an `IdempotencyKey`
- Duplicate requests with same key return the original transaction
- Prevents double-charging on network retries

**Contact Unlock:**
1. Recruiter calls `POST /payments/wallet/unlock-contact` with `{ jobSeekerId }`
2. PaymentService deducts 50 points from wallet
3. Calls IdentityService to fetch contact info for the seeker
4. Returns contact info (email, phone, LinkedIn) to recruiter

---

### 3.6 Admin Service — Internal Architecture

```
Controllers/
  AdminUsersController.cs    — List, block, unblock, role change
  AdminJobsController.cs     — Moderation queue, approve, flag
  AdminReportsController.cs  — Stats, revenue, audit logs
Repositories/
  UserRepository.cs          — Reads from IdentityDb (read-only)
  JobRepository.cs           — Reads from JobDb with company join
  PaymentRepository.cs       — Reads from PaymentDb for revenue
  AuditLogRepository.cs      — Writes to AdminDb
Data/
  AdminDbContext.cs          — EF context for AuditLogs
  IdentityReadDbContext.cs   — Read-only view of IdentityDb
  JobReadDbContext.cs        — Read-only view of JobDb + Companies
  ApplicationReadDbContext.cs — Read-only view of ApplicationDb
  PaymentReadDbContext.cs    — Read-only view of PaymentDb
```

**Cross-DB Read Pattern:**
- AdminService connects to other services' databases as read-only
- Uses separate `DbContext` instances per database
- No write operations to foreign databases
- Only writes to its own `AdminDb` (audit logs)

---

## 4. Frontend Architecture

### 4.1 Angular Project Structure

```
src/app/
  core/
    api/                     — HTTP service wrappers per backend service
      auth-api.service.ts
      job-api.service.ts
      application-api.service.ts
      company-api.service.ts
      resume-api.service.ts
      payment-api.service.ts
      admin-api.service.ts
    guards/
      role.guard.ts          — Route guard: wrong role → correct login page
    interceptors/
      auth.interceptor.ts    — Attaches Bearer token to all requests
      error.interceptor.ts   — Global HTTP error handling
    models/                  — TypeScript interfaces matching backend DTOs
    services/
      auth.service.ts        — Login, logout, token decode, role navigation
      storage.service.ts     — localStorage token management
      signalr.service.ts     — Real-time notification connection
      toast.service.ts       — Global toast notifications
  features/
    landing/                 — Public landing page
    auth/                    — Login (role-specific), register, forgot/reset password
    seeker/                  — Job search, applications, resumes, job detail
    recruiter/               — Dashboard, jobs, pipeline, wallet, transactions
    admin/                   — User management, job moderation, revenue
  layout/
    app-shell/               — Main shell: sidebar + topbar + router outlet
    auth-layout/             — Auth pages: branding panel + form panel
    sidebar/                 — Role-aware navigation + user info + logout
    topbar/                  — Welcome greeting
  shared/
    components/              — Reusable: PageHeader, StatusBadge, EmptyState, ConfirmDialog
    pipes/                   — TimeAgo, Initials, PointsFormat
```

### 4.2 State Management

- **No NgRx** — uses Angular Signals for local component state
- `AuthService.currentUser` — global signal for logged-in user
- Each component manages its own loading/error/data signals
- No shared store — services are the source of truth

### 4.3 Routing Strategy

```
/                          → LandingComponent (public)
/auth/login                → LoginComponent (generic)
/auth/login/seeker         → SeekerLoginComponent (role-enforced)
/auth/login/recruiter      → RecruiterLoginComponent (role-enforced)
/auth/login/admin          → AdminLoginComponent (role-enforced)
/seeker/**                 → roleGuard('JobSeeker') → AppShellComponent
/recruiter/**              → roleGuard('Recruiter') → AppShellComponent
/admin/**                  → roleGuard('Admin') → AppShellComponent
```

**Role Guard Behavior:**
- Not logged in → redirect to role-specific login page
- Wrong role → clear session + redirect to target role's login page
- Correct role → allow through

### 4.4 Auth Interceptor

```typescript
// Attaches token to every outgoing request
intercept(req, next) {
  const token = storage.getAccessToken();
  if (token) {
    req = req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
  }
  return next.handle(req).pipe(
    catchError(err => {
      if (err.status === 401) {
        // Try refresh token, retry request
        // If refresh fails → logout → navigate to /
      }
    })
  );
}
```


---

## 5. Authentication Flow — Detailed

### 5.1 Login Sequence

```
Browser          Angular          API Gateway       IdentityService      Redis/DB
  │                │                   │                  │                 │
  │──POST /login──►│                   │                  │                 │
  │                │──POST /gateway/auth/login──►         │                 │
  │                │                   │──forward──►      │                 │
  │                │                   │                  │──find user──►   │
  │                │                   │                  │◄──user data──   │
  │                │                   │                  │──verify BCrypt  │
  │                │                   │                  │──generate JWT   │
  │                │                   │                  │──store refresh──►│
  │                │                   │◄──200 tokens──   │                 │
  │                │◄──200 tokens──    │                  │                 │
  │                │──decode JWT       │                  │                 │
  │                │──set currentUser  │                  │                 │
  │                │──navigate to dashboard               │                 │
  │◄──redirect──   │                  │                  │                 │
```

### 5.2 Token Refresh Sequence

```
Angular          API Gateway       IdentityService
  │                   │                  │
  │──any request──►   │                  │
  │◄──401 expired──   │                  │
  │──POST /refresh-token──►              │
  │                   │──forward──►      │
  │                   │                  │──validate refresh token
  │                   │                  │──issue new JWT
  │                   │◄──new tokens──   │
  │◄──new tokens──    │                  │
  │──retry original request──►           │
```

### 5.3 Role-Specific Login Enforcement

When a user visits `/auth/login/recruiter`:
1. `recruiterLoginGuard` checks `auth.currentUser()`
2. If already Recruiter → redirect to `/recruiter/dashboard`
3. If different role → `auth.clearSession()` (clears tokens, resets signal)
4. Allow login page to render
5. On submit: `auth.loginAsRole(credentials, 'Recruiter')`
6. After login: decode JWT, check `role === 'Recruiter'`
7. If wrong role → throw `WRONG_ROLE` error → show error message
8. If correct → navigate to `/recruiter/dashboard`

---

## 6. Inter-Service Communication

### 6.1 Synchronous HTTP Calls

| From | To | Purpose |
|---|---|---|
| PaymentService | IdentityService | Fetch seeker contact info for unlock |
| ResumeService | PaymentService | Deduct points for resume unlock |
| AdminService | IdentityDb (direct) | Read user data for reports |
| AdminService | JobDb (direct) | Read job data for moderation |
| AdminService | PaymentDb (direct) | Read transaction data for revenue |

### 6.2 Asynchronous Events (RabbitMQ)

| Publisher | Event | Consumer | Action |
|---|---|---|---|
| ApplicationService | ApplicationStatusChanged | NotificationService | Send email to seeker |
| PaymentService | PaymentCompleted | WalletService | Update balance |
| ApplicationService | ApplicationSubmitted | RecruiterNotification | Push notification |

**Event Schema — ApplicationStatusChanged:**
```json
{
  "applicationId": "guid",
  "jobSeekerId": "guid",
  "jobId": "guid",
  "jobTitle": "Senior Developer",
  "newStatus": "Shortlisted",
  "changedAt": "2026-05-01T10:00:00Z"
}
```

### 6.3 Real-time (SignalR)

- Hub endpoint: `/hubs/notifications`
- Connection: established after login with JWT token
- Groups: user is added to group `user-{userId}` on connect
- Events pushed: `NewNotification`, `ApplicationStatusChanged`
- Frontend `SignalRService` maintains connection and exposes `unreadCount` signal

---

## 7. Error Handling & Response Format

### 7.1 Standard Response Envelope

All API responses use `ResponseEnvelope<T>`:

**Success:**
```json
{
  "success": true,
  "data": { ... },
  "meta": { "page": 1, "limit": 10, "total": 42 },
  "traceId": "abc-123"
}
```

**Error:**
```json
{
  "success": false,
  "error": "Company not found.",
  "traceId": "abc-123"
}
```

### 7.2 HTTP Status Codes Used

| Code | Meaning | Example |
|---|---|---|
| 200 | Success | GET, PUT, PATCH |
| 201 | Created | POST (new resource) |
| 400 | Bad Request | Validation error, approved job edit attempt |
| 401 | Unauthorized | Missing/expired token |
| 402 | Payment Required | Insufficient wallet points |
| 403 | Forbidden | Wrong role, blocked user, unverified email |
| 404 | Not Found | Resource doesn't exist |
| 409 | Conflict | Duplicate application, duplicate company name |
| 423 | Locked | Account locked out after failed logins |
| 500 | Server Error | Unhandled exception |

### 7.3 Global Exception Middleware

Each service has `GlobalExceptionMiddleware` that:
1. Catches all unhandled exceptions
2. Logs full stack trace via Serilog
3. Returns standardized 500 response (no stack trace in response)
4. Includes `traceId` for log correlation

---

## 8. Security Implementation

### 8.1 Password Security
- BCrypt hashing with work factor 12
- Minimum 8 characters enforced at API level
- Account lockout after 5 failed attempts (15-minute lockout)

### 8.2 JWT Security
- RSA-2048 asymmetric keys (private key signs, public key verifies)
- Access token: 15-minute expiry
- Refresh token: 7-day expiry, stored hashed in DB
- Token blacklisting on logout via Redis
- `jti` claim for token uniqueness

### 8.3 API Gateway Security
- Validates JWT signature on all protected routes using RSA public key
- Rate limiting: 100 requests/minute per IP
- CORS: only allows requests from `http://localhost:4200`

### 8.4 Role Authorization
- Each controller/action decorated with `[Authorize(Roles = "...")]`
- Frontend route guards enforce role before navigation
- Role-specific login pages prevent cross-role access

### 8.5 Input Validation
- FluentValidation / DataAnnotations on all request DTOs
- SQL injection prevented by EF Core parameterized queries
- XSS: Angular's template binding auto-escapes HTML

---

## 9. Sequence Diagrams

### 9.1 Post a Job (Recruiter)

```
Recruiter    Angular    API Gateway    JobCatalogService    Elasticsearch
    │            │            │               │                   │
    │─Step 1: Select/Create Company──►        │                   │
    │            │──POST /companies──►        │                   │
    │            │            │──forward──►   │                   │
    │            │            │◄──201 {companyId}──              │
    │─Step 2: Fill Job Form──►│               │                   │
    │            │──POST /jobs──►             │                   │
    │            │            │──forward──►   │                   │
    │            │            │               │──save (Pending)   │
    │            │            │◄──201 {jobId}──                  │
    │            │◄──201──    │               │                   │
    │◄──"Pending review"──    │               │                   │
```

### 9.2 Admin Approves Job

```
Admin        Angular    API Gateway    AdminService    JobCatalogService    Elasticsearch
  │              │            │              │                │                  │
  │─Click Approve──►          │              │                │                  │
  │              │──POST /admin/jobs/{id}/approve──►          │                  │
  │              │            │──forward──►  │                │                  │
  │              │            │              │──update JobDb (Approved)          │
  │              │            │              │──audit log     │                  │
  │              │            │◄──200──      │                │                  │
  │              │            │              │                │                  │
  │              │            │──PATCH /jobs/{id}/status──►   │                  │
  │              │            │                              │──update status    │
  │              │            │                              │──index job──►     │
  │              │            │                              │◄──indexed──       │
  │◄──"Approved"──            │                              │                  │
```

### 9.3 Seeker Applies for Job

```
Seeker       Angular    API Gateway    ApplicationService    NotificationService
  │              │            │               │                     │
  │─Open Apply Dialog──►      │               │                     │
  │─Select Resume + Cover Letter              │                     │
  │              │──POST /applications──►     │                     │
  │              │            │──forward──►   │                     │
  │              │            │               │──save application   │
  │              │            │               │──publish event──►   │
  │              │            │               │                     │──send email
  │              │            │◄──201──       │                     │
  │◄──"Applied"──│            │               │                     │
```

---

## 10. Frontend Component Tree

```
AppComponent
├── LandingComponent (/)
│   ├── Nav (logo, role-aware CTA)
│   ├── HeroSection
│   ├── RoleCards (Seeker / Recruiter / Admin)
│   ├── FeaturesSection
│   └── Footer
│
├── AuthLayoutComponent (/auth/*)
│   ├── BrandingPanel (role-themed gradient, stats, back-to-home)
│   └── RouterOutlet
│       ├── LoginComponent (/auth/login)
│       ├── SeekerLoginComponent (/auth/login/seeker)
│       ├── RecruiterLoginComponent (/auth/login/recruiter)
│       ├── AdminLoginComponent (/auth/login/admin)
│       ├── RegisterComponent (/auth/register)
│       ├── ForgotPasswordComponent (/auth/forgot-password)
│       └── ResetPasswordComponent (/auth/reset-password)
│
└── AppShellComponent (/seeker/* | /recruiter/* | /admin/*)
    ├── SidebarComponent
    │   ├── Logo + Role Badge
    │   ├── NavItems (role-specific)
    │   └── UserInfo + Logout Button
    ├── TopbarComponent (welcome greeting)
    └── RouterOutlet
        │
        ├── [Seeker Routes]
        │   ├── SeekerDashboardComponent
        │   ├── JobSearchComponent (Find Jobs)
        │   ├── JobDetailComponent (+ ApplyDialog + ReviewDialog)
        │   ├── ApplicationsListComponent
        │   ├── ApplicationDetailComponent
        │   ├── ResumeListComponent
        │   └── ResumeBuilderComponent
        │
        ├── [Recruiter Routes]
        │   ├── RecruiterDashboardComponent
        │   ├── JobListComponent (My Jobs)
        │   ├── JobFormComponent (Post/Edit — 2-step wizard)
        │   ├── PipelineOverviewComponent
        │   ├── KanbanPipelineComponent (per job)
        │   ├── CandidateProfileComponent
        │   ├── WalletComponent
        │   └── TransactionsComponent
        │
        └── [Admin Routes]
            ├── AdminDashboardComponent
            ├── UserManagementComponent
            ├── JobModerationComponent
            └── RevenueReportsComponent
```

---

## Appendix: Key Design Decisions

| Decision | Rationale |
|---|---|
| Database-per-service | Loose coupling, independent scaling, no cross-service DB locks |
| RSA JWT over HMAC | Gateway can verify tokens without sharing a secret key |
| AdminService cross-DB reads | Pragmatic CQRS — avoids building a separate reporting pipeline |
| Points-based wallet | Simplifies payment integration; no real payment gateway needed for demo |
| Elasticsearch for search | Full-text search with relevance ranking; SQL LIKE is insufficient |
| Angular Signals over NgRx | Simpler state management for this scale; no global store needed |
| Role-specific login pages | Better UX; prevents accidental cross-role login |
| Approved jobs locked | Prevents recruiters from editing live job listings after admin review |
| Soft-delete for users | Preserves audit trail; blocked users can be unblocked |

---

*End of Low-Level Design Document*
