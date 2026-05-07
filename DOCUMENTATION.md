# Job Portal System — Complete Documentation

> A beginner-friendly guide to understanding how this entire project works.

---

## Table of Contents

1. [What is this project?](#1-what-is-this-project)
2. [Tech Stack — What technologies are used?](#2-tech-stack)
3. [Architecture — How is it structured?](#3-architecture)
4. [How Frontend talks to Backend](#4-how-frontend-talks-to-backend)
5. [How Authentication works](#5-how-authentication-works)
6. [Each Service Explained](#6-each-service-explained)
7. [Database Design](#7-database-design)
8. [Async Communication (RabbitMQ)](#8-async-communication-rabbitmq)
9. [User Roles and What They Can Do](#9-user-roles)
10. [Running the Project](#10-running-the-project)
11. [All API Endpoints](#11-all-api-endpoints)

---

## 1. What is this project?

This is a **Job Portal** — like Naukri or LinkedIn Jobs — where:

- **Job Seekers** can search for jobs, apply, and build resumes
- **Recruiters** can post jobs, review applications, and unlock candidate contacts
- **Admins** can manage users, moderate job listings, and view reports

The project is built using **Microservices Architecture**. Instead of one big application, it is split into **7 small independent services**, each responsible for one specific thing. They all talk to each other through a central **API Gateway**.

---

## 2. Tech Stack

### What is each technology and why is it used?

| Technology | What it is | Why it's used here |
|---|---|---|
| **.NET 10 / C#** | Backend programming language and framework | Builds all 7 backend services |
| **Angular 17** | Frontend JavaScript framework | Builds the web UI that users see |
| **TypeScript** | Typed version of JavaScript | Used in Angular for safer code |
| **SQL Server** | Relational database | Stores all data (users, jobs, applications, etc.) |
| **Entity Framework Core** | ORM — maps C# classes to database tables | Lets you write C# instead of SQL |
| **Ocelot** | API Gateway library for .NET | Routes all frontend requests to the right service |
| **JWT (JSON Web Token)** | A secure token format | Used to prove who you are after login |
| **RSA (RS256)** | Encryption algorithm | Signs JWT tokens securely |
| **Redis** | In-memory key-value store | Stores logged-out tokens so they can't be reused |
| **RabbitMQ** | Message broker | Sends messages between services asynchronously |
| **MassTransit** | .NET library for RabbitMQ | Makes it easier to send/receive RabbitMQ messages |
| **Elasticsearch** | Search engine | Powers fast job search with filters |
| **Razorpay** | Payment gateway | Handles real money payments for wallet top-up |
| **Serilog** | Logging library | Writes structured logs to files and console |
| **FluentValidation** | Validation library | Validates incoming request data |
| **BCrypt** | Password hashing algorithm | Stores passwords securely (never plain text) |
| **SignalR** | Real-time communication | Sends live notifications to the browser |

---

## 3. Architecture

### The Big Picture

```
┌─────────────────────────────────────────────────────────────────┐
│                    USER'S BROWSER                               │
│              Angular App (localhost:4200)                       │
└──────────────────────────┬──────────────────────────────────────┘
                           │ HTTP requests to /gateway/*
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│                    API GATEWAY (Port 5000)                      │
│         Ocelot — routes requests, validates JWT tokens          │
└──┬──────────┬──────────┬──────────┬──────────┬──────────┬───────┘
   │          │          │          │          │          │
   ▼          ▼          ▼          ▼          ▼          ▼
:5001      :5002      :5003      :5004      :5005      :5006
Identity  JobCatalog  Application  Resume   Payment    Admin
Service   Service     Service     Service   Service   Service
   │          │          │          │          │          │
   ▼          ▼          ▼          ▼          ▼          ▼
IdentityDb  JobDb   ApplicationDb ResumeDb PaymentDb  AdminDb
                                    │          │
                                    └────┬─────┘
                                         ▼
                                      RabbitMQ
                                   (async messages)
```

### What is a Microservice?

Think of it like a restaurant kitchen. Instead of one chef doing everything, you have:
- A chef for starters
- A chef for main course
- A chef for desserts

Each chef (service) is independent. If the dessert chef is sick, the rest of the kitchen still works.

In this project:
- **IdentityService** = handles only login/signup
- **JobCatalogService** = handles only jobs and companies
- **ApplicationService** = handles only job applications
- etc.

---

## 4. How Frontend Talks to Backend

### Step-by-step flow

```
1. User opens browser → http://localhost:4200
2. Angular app loads
3. User clicks "Search Jobs"
4. Angular sends HTTP GET to http://localhost:4200/gateway/jobs/search
5. Angular's proxy.conf.json forwards /gateway/* to http://localhost:5000
6. API Gateway (port 5000) receives the request
7. Ocelot checks its routing table (ocelot.json)
8. Ocelot forwards to JobCatalogService at http://localhost:5002/jobs/search
9. JobCatalogService queries Elasticsearch
10. Response flows back: JobCatalogService → Gateway → Angular → Browser
```

### The Proxy (Development only)

In development, Angular runs on port 4200 and the Gateway runs on port 5000. Browsers block requests between different ports (CORS). To solve this, Angular has a `proxy.conf.json`:

```json
{
  "/gateway/**": {
    "target": "http://localhost:5000",
    "changeOrigin": true
  }
}
```

This means: "Any request starting with `/gateway/` — send it to port 5000 instead."

### The Response Envelope

Every API response is wrapped in a standard format:

```json
{
  "success": true,
  "data": { ... actual data ... },
  "meta": { "page": 1, "total": 50 },
  "error": null,
  "traceId": "abc123"
}
```

The Angular services unwrap this with `.pipe(map(r => r.data))`.

---

## 5. How Authentication Works

### Registration Flow

```
1. User fills register form (email, password, role)
2. Angular POST /gateway/auth/register
3. Gateway forwards to IdentityService
4. IdentityService:
   - Hashes password with BCrypt
   - Saves user to IdentityDb
   - Generates 6-digit verification code
   - Sends verification email via Gmail SMTP
5. User gets email, clicks verification link
6. GET /auth/verify-email?token=123456
7. User's EmailVerified = true in database
8. User can now login
```

### Login Flow

```
1. User enters email + password
2. Angular POST /gateway/auth/login
3. IdentityService:
   - Finds user by email
   - Checks if email is verified
   - Verifies password with BCrypt
   - Generates JWT access token (valid 15 minutes)
   - Generates refresh token (valid 7 days)
   - Saves refresh token hash to database
4. Returns { accessToken, refreshToken }
5. Angular stores tokens in localStorage
6. Angular decodes JWT to get user role
7. Redirects to role-specific dashboard
```

### What is a JWT Token?

A JWT looks like this:
```
eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiJ1c2VyMTIzIiwicm9sZSI6IlJlY3J1aXRlciJ9.signature
```

It has 3 parts separated by dots:
1. **Header** — algorithm used (RS256)
2. **Payload** — user data (userId, email, role, expiry)
3. **Signature** — proves it wasn't tampered with

The payload contains:
```json
{
  "sub": "user-uuid",
  "email": "user@example.com",
  "http://schemas.microsoft.com/ws/2008/06/identity/claims/role": "Recruiter",
  "exp": 1234567890
}
```

### How JWT is Validated

```
IdentityService generates RSA key pair on startup:
  - private.pem (kept secret, used to SIGN tokens)
  - public.pem (shared with everyone, used to VERIFY tokens)

API Gateway reads public.pem from disk on every request
Other services also read public.pem to validate tokens directly
```

### Token Refresh

Access tokens expire in 15 minutes. When that happens:
1. Angular's auth interceptor catches the 401 error
2. Automatically calls POST /gateway/auth/refresh-token
3. Gets a new access token
4. Retries the original request

### Logout

When user logs out:
1. JWT's unique ID (JTI) is added to Redis blocklist
2. Even if someone has the token, it's rejected
3. Refresh token is revoked in database

---

## 6. Each Service Explained

---

### 6.1 IdentityService (Port 5001)

**What it does:** Everything related to users — signup, login, profile

**Database:** `IdentityDb`

**Tables:**
- `Users` — stores all user accounts
- `RefreshTokens` — stores refresh token hashes

**Key files:**
- `Controllers/AuthController.cs` — all auth endpoints
- `Services/TokenService.cs` — generates and validates JWTs
- `Services/EmailService.cs` — sends emails via Gmail
- `Services/RedisBlocklistService.cs` — manages logout blocklist

**Security features:**
- Passwords hashed with BCrypt (never stored plain)
- Account locked for 15 minutes after 5 wrong passwords
- Email must be verified before login
- JWT tokens signed with RSA private key

---

### 6.2 JobCatalogService (Port 5002)

**What it does:** Job listings, company profiles, job search

**Database:** `JobDb`

**Tables:**
- `Companies` — company profiles
- `Jobs` — job listings
- `CompanyReviews` — reviews left by job seekers

**Key files:**
- `Controllers/JobsController.cs` — job CRUD and search
- `Controllers/CompaniesController.cs` — company management
- `Services/ElasticsearchService.cs` — search operations
- `Services/JobSyncService.cs` — syncs SQL data to Elasticsearch

**How job search works:**
```
1. When a job is created/updated → synced to Elasticsearch index
2. When user searches → query goes to Elasticsearch
3. Elasticsearch returns matching jobs with ranking
4. Results returned to frontend
```

**Job moderation workflow:**
```
Recruiter posts job → Status: "Pending"
Admin reviews → Status: "Approved" or "Flagged"
Only "Approved" jobs appear in search results
```

---

### 6.3 ApplicationService (Port 5003)

**What it does:** Job applications — apply, track, manage

**Database:** `ApplicationDb`

**Tables:**
- `Applications` — all job applications

**Key files:**
- `Controllers/ApplicationsController.cs` — application endpoints
- `Services/ApplicationStateMachine.cs` — manages status transitions
- `Services/RabbitMqPublisher.cs` — publishes status change events

**Application Status Flow:**
```
Submitted → Reviewed → Shortlisted → (Hired/Rejected)
                    ↘ Rejected
JobSeeker can Withdraw at any time
```

**State Machine rules:**
- JobSeeker can only withdraw their own application
- Recruiter can only update applications for their jobs
- Invalid status transitions are rejected

---

### 6.4 ResumeService (Port 5004)

**What it does:** Resume creation, PDF generation, resume unlock

**Database:** `ResumeDb`

**Tables:**
- `Resumes` — resume metadata
- `Educations` — education history
- `Experiences` — work experience
- `Skills` — skills list
- `Projects` — projects
- `ResumeUnlockRequests` — unlock requests from recruiters
- `UnlockedResumes` — which recruiters have access to which resumes

**Key files:**
- `Controllers/ResumesController.cs` — resume endpoints
- `Services/PdfGeneratorService.cs` — generates PDF from resume data
- `Consumers/GrantResumeAccessConsumer.cs` — listens for payment confirmation

**Resume Unlock Flow:**
```
1. Recruiter views a job seeker's profile
2. Recruiter clicks "Unlock Resume" (costs points)
3. PaymentService deducts points via RabbitMQ saga
4. If payment succeeds → GrantResumeAccessConsumer grants access
5. Recruiter can now view full resume and contact details
```

**4 Resume Templates:**
- Classic
- Modern
- Minimal
- Creative

---

### 6.5 PaymentService (Port 5005)

**What it does:** Wallet management, Razorpay payments, points system

**Database:** `PaymentDb`

**Tables:**
- `RecruiterWallets` — wallet with points balance
- `Transactions` — all credit/debit transactions
- `PointsDeductionRules` — how many points each action costs
- `UnlockResumeSagaStates` — tracks the resume unlock saga

**Key files:**
- `Controllers/PaymentController.cs` — payment endpoints
- `Services/WalletService.cs` — wallet operations
- `Services/RazorpayService.cs` — Razorpay integration
- `Sagas/UnlockResumeSaga.cs` — orchestrates the unlock workflow

**How Razorpay payment works:**
```
1. Recruiter clicks "Buy 100 points for ₹100"
2. POST /payments/wallet/purchase → creates Razorpay order
3. Frontend opens Razorpay payment popup
4. User pays with card/UPI
5. Razorpay sends webhook to POST /payments/wallet/webhook
6. PaymentService verifies signature
7. Points added to wallet
```

**MassTransit Saga (Resume Unlock):**
```
A "saga" is a multi-step workflow that can fail and recover.

Step 1: Recruiter requests unlock
Step 2: Saga deducts points from wallet
Step 3: If deduction succeeds → grant resume access
Step 4: If anything fails → refund points
```

---

### 6.6 AdminService (Port 5006)

**What it does:** System administration — users, moderation, reports

**Database:** `AdminDb` (owns AuditLogs) + reads from other DBs

**Tables:**
- `AuditLogs` — records every admin action

**Special feature — Cross-DB reads:**
AdminService has read-only connections to other databases:
- `IdentityReadDbContext` → reads Users from IdentityDb
- `JobReadDbContext` → reads Jobs from JobDb
- `PaymentReadDbContext` → reads Transactions from PaymentDb

This means AdminService can show data from all services without calling their APIs.

**Key files:**
- `Controllers/AdminUsersController.cs` — user management
- `Controllers/AdminJobsController.cs` — job moderation
- `Controllers/AdminReportsController.cs` — stats, revenue, audit logs

---

### 6.7 API Gateway (Port 5000)

**What it does:** Single entry point for all API calls

**Technology:** Ocelot (open-source .NET API Gateway)

**Key responsibilities:**
1. **Routing** — decides which service handles each request
2. **JWT Validation** — checks if the token is valid before forwarding
3. **Rate Limiting** — max 100 requests per minute per IP
4. **CORS** — allows requests from Angular (port 4200)

**How routing works (ocelot.json):**
```json
{
  "UpstreamPathTemplate": "/gateway/jobs/search",
  "UpstreamHttpMethod": ["GET"],
  "DownstreamPathTemplate": "/jobs/search",
  "DownstreamHostAndPorts": [{ "Host": "localhost", "Port": 5002 }]
}
```
- **Upstream** = what the frontend sends
- **Downstream** = where the gateway forwards it

---

## 7. Database Design

Each service has its own database. This is a core principle of microservices — **no shared databases**.

### IdentityDb
```
Users
├── Id (GUID, primary key)
├── Email (unique)
├── PasswordHash (BCrypt hash)
├── Role (JobSeeker / Recruiter / Admin)
├── DisplayName
├── EmailVerified (bool)
├── EmailVerificationToken
├── FailedLoginAttempts
├── LockoutEnd
└── IsDeleted (soft delete)

RefreshTokens
├── Id (GUID)
├── UserId (foreign key → Users)
├── TokenHash (BCrypt hash of token)
├── ExpiresAt
└── IsRevoked
```

### JobDb
```
Companies
├── Id (GUID)
├── Name
├── Description
├── Website
├── Industry
└── Location

Jobs
├── Id (GUID)
├── CompanyId (foreign key → Companies)
├── PostedByRecruiterId (GUID, from IdentityDb)
├── Title
├── Description
├── Location
├── JobType (FullTime/PartTime/Contract/Remote)
├── SalaryMin / SalaryMax
└── ModerationStatus (Pending/Approved/Flagged)

CompanyReviews
├── Id (GUID)
├── CompanyId (foreign key → Companies)
├── ReviewerId (GUID, from IdentityDb)
├── Rating (1-5)
└── Comment
```

### ApplicationDb
```
Applications
├── Id (GUID)
├── JobId (GUID, from JobDb)
├── ApplicantId (GUID, from IdentityDb)
├── Status (Submitted/Reviewed/Shortlisted/Rejected/Withdrawn)
├── CoverLetter
└── IsShortlisted
```

### ResumeDb
```
Resumes
├── Id (GUID)
├── UserId (GUID, from IdentityDb)
├── Title
├── Template (Classic/Modern/Minimal/Creative)
└── Summary

Educations / Experiences / Skills / Projects
└── (all linked to Resumes via ResumeId foreign key)
```

### PaymentDb
```
RecruiterWallets
├── Id (GUID)
├── RecruiterId (GUID, from IdentityDb)
└── PointsBalance

Transactions
├── Id (GUID)
├── WalletId (foreign key → RecruiterWallets)
├── Type (Credit/Debit)
├── Points
├── AmountPaid (for Razorpay payments)
└── Description
```

### AdminDb
```
AuditLogs
├── Id (GUID)
├── AdminId (GUID, from IdentityDb)
├── Action (e.g. "ApproveJob", "DeleteUser")
├── TargetType (e.g. "Job", "User")
├── TargetId (GUID)
└── Details (JSON string)
```

---

## 8. Async Communication (RabbitMQ)

Some operations don't need an immediate response. For these, services send messages through RabbitMQ.

### What is RabbitMQ?

Think of it like a postal service. Service A drops a letter in a mailbox. Service B picks it up when it's ready. They don't need to talk directly.

### Message Flows in this project

**1. Application Status Changed**
```
ApplicationService publishes → "ApplicationStatusChangedEvent"
(No consumer currently — reserved for future email notifications)
```

**2. Resume Unlock Saga**
```
PaymentService (Saga orchestrator):
  Step 1: Receives "UnlockResumeRequested"
  Step 2: Publishes "DeductPoints" to PaymentService consumer
  Step 3: If success → publishes "GrantResumeAccess" to ResumeService
  Step 4: ResumeService consumer grants access
  Step 5: If failure → publishes "RefundPoints"
```

**3. Deduct/Refund Points**
```
PaymentService consumers:
  - "deduct-points" queue → DeductPointsConsumer
  - "refund-points" queue → RefundPointsConsumer
```

---

## 9. User Roles

### JobSeeker
Can:
- Search and view jobs
- Apply to jobs
- Track application status
- Build and manage resumes
- View company profiles and reviews
- Submit company reviews

Cannot:
- Post jobs
- View other users' resumes (without unlock)
- Access admin panel

### Recruiter
Can:
- Create company profiles
- Post job listings
- View applications for their jobs
- Update application status (shortlist, reject)
- View candidate profiles
- Unlock resumes (costs points)
- Top up wallet with Razorpay
- View transaction history

Cannot:
- Apply to jobs
- Access admin panel

### Admin
Can:
- View all users
- Change user roles
- Soft-delete users
- View job moderation queue
- Approve or flag job listings
- View audit logs
- View revenue reports
- View all transactions

Cannot:
- Post jobs (unless role is changed)

---

## 10. Running the Project

### Prerequisites
- .NET 10 SDK
- Node.js 18+
- SQL Server Express
- Redis (localhost:6379)
- RabbitMQ (localhost:5672)
- Elasticsearch (localhost:9200)

### Start Order (important!)

IdentityService must start first because it generates the RSA keys that all other services need.

```bash
# Terminal 1 — IdentityService (generates RSA keys)
dotnet run --project IdentityService

# Terminal 2-6 — Other services (after IdentityService is up)
dotnet run --project JobCatalogService
dotnet run --project ApplicationService
dotnet run --project ResumeService
dotnet run --project PaymentService
dotnet run --project AdminService

# Terminal 7 — API Gateway
dotnet run --project ApiGateway

# Terminal 8 — Angular Frontend
cd job-portal-frontend
ng serve
```

### Test Accounts

| Role | Email | Password |
|---|---|---|
| Admin | batmantechiee@gmail.com | Batman@1234 |
| Recruiter | recruiter@jobportal.test | Recruiter@1234 |
| Job Seeker | seeker@jobportal.test | Seeker@1234 |

### URLs

| What | URL |
|---|---|
| Frontend | http://localhost:4200 |
| API Gateway | http://localhost:5000 |
| Gateway Swagger | http://localhost:5000/swagger |
| IdentityService Swagger | http://localhost:5001/swagger |
| JobCatalogService Swagger | http://localhost:5002/swagger |
| ApplicationService Swagger | http://localhost:5003/swagger |
| ResumeService Swagger | http://localhost:5004/swagger |
| PaymentService Swagger | http://localhost:5005/swagger |
| AdminService Swagger | http://localhost:5006/swagger |
| RabbitMQ Management | http://localhost:15672 (guest/guest) |
| Elasticsearch | http://localhost:9200 |

---

## 11. All API Endpoints

All endpoints are accessed through the Gateway at `http://localhost:5000`.

### Auth Endpoints (IdentityService)
| Method | URL | Auth | Description |
|---|---|---|---|
| POST | /gateway/auth/register | No | Register new account |
| POST | /gateway/auth/login | No | Login |
| GET | /gateway/auth/verify-email?token=X | No | Verify email |
| POST | /gateway/auth/forgot-password | No | Send reset email |
| POST | /gateway/auth/reset-password | No | Reset password |
| GET | /gateway/auth/public-key | No | Get RSA public key |
| POST | /gateway/auth/refresh-token | Yes | Refresh access token |
| POST | /gateway/auth/logout | Yes | Logout |
| GET | /gateway/auth/me | Yes | Get my profile |
| PUT | /gateway/auth/me | Yes | Update my profile |

### Job Endpoints (JobCatalogService)
| Method | URL | Auth | Description |
|---|---|---|---|
| GET | /gateway/jobs/search | No | Search jobs |
| GET | /gateway/jobs/{jobId} | No | Get job details |
| GET | /gateway/jobs/company/{companyId} | No | Get company's jobs |
| POST | /gateway/jobs | Recruiter | Post a job |
| PUT | /gateway/jobs/{jobId} | Recruiter | Update a job |
| PATCH | /gateway/jobs/{jobId}/status | Admin | Update moderation status |

### Company Endpoints (JobCatalogService)
| Method | URL | Auth | Description |
|---|---|---|---|
| GET | /gateway/companies/{companyId} | No | Get company profile |
| POST | /gateway/companies | Recruiter | Create company |
| GET | /gateway/companies/{companyId}/reviews | Yes | Get reviews |
| POST | /gateway/companies/{companyId}/reviews | JobSeeker | Submit review |

### Application Endpoints (ApplicationService)
| Method | URL | Auth | Description |
|---|---|---|---|
| POST | /gateway/applications | JobSeeker | Apply to job |
| GET | /gateway/applications/my | JobSeeker | My applications |
| GET | /gateway/applications/{id} | Yes | Get application |
| GET | /gateway/applications/job/{jobId} | Recruiter | Job's applications |
| PATCH | /gateway/applications/{id}/status | Recruiter | Update status |
| PATCH | /gateway/applications/{id}/shortlist | Recruiter | Shortlist candidate |
| DELETE | /gateway/applications/{id} | JobSeeker | Withdraw application |

### Resume Endpoints (ResumeService)
| Method | URL | Auth | Description |
|---|---|---|---|
| GET | /gateway/resumes/templates | No | Get templates |
| GET | /gateway/resumes/my | JobSeeker | My resumes |
| POST | /gateway/resumes | JobSeeker | Create resume |
| PUT | /gateway/resumes/{id} | JobSeeker | Update resume |
| GET | /gateway/resumes/{id}/pdf | JobSeeker | Download PDF |
| GET | /gateway/resumes/{id}/view | Recruiter | View resume (requires unlock) |

### Payment Endpoints (PaymentService)
| Method | URL | Auth | Description |
|---|---|---|---|
| GET | /gateway/payments/wallet/balance | Recruiter | Get points balance |
| POST | /gateway/payments/wallet/purchase | Recruiter | Buy points |
| POST | /gateway/payments/wallet/webhook | No | Razorpay webhook |
| POST | /gateway/payments/wallet/unlock-contact | Recruiter | Unlock contact |
| GET | /gateway/payments/wallet/transactions | Recruiter | Transaction history |
| GET | /gateway/payments/admin/transactions | Admin | All transactions |
| GET | /gateway/payments/admin/revenue | Admin | Revenue report |

### Admin Endpoints (AdminService)
| Method | URL | Auth | Description |
|---|---|---|---|
| GET | /gateway/admin/stats | Admin | Dashboard stats |
| GET | /gateway/admin/users | Admin | List all users |
| PUT | /gateway/admin/users/{id}/role | Admin | Change user role |
| DELETE | /gateway/admin/users/{id} | Admin | Delete user |
| GET | /gateway/admin/jobs/moderation-queue | Admin | Pending jobs |
| POST | /gateway/admin/jobs/{id}/approve | Admin | Approve job |
| POST | /gateway/admin/jobs/{id}/flag | Admin | Flag job |
| GET | /gateway/admin/audit-logs | Admin | Audit logs |
| GET | /gateway/admin/reports/transactions | Admin | Transaction report |
| GET | /gateway/admin/reports/revenue | Admin | Revenue report |

---

## Quick Reference — Port Map

```
4200  →  Angular Frontend
5000  →  API Gateway (Ocelot)
5001  →  IdentityService
5002  →  JobCatalogService
5003  →  ApplicationService
5004  →  ResumeService
5005  →  PaymentService
5006  →  AdminService
6379  →  Redis
5672  →  RabbitMQ
9200  →  Elasticsearch
1433  →  SQL Server
```

---

*Document generated for Job Portal System — April 2026*
