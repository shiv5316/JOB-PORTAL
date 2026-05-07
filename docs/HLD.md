# High-Level Design (HLD)
# Job Portal System

---

**Document Version:** 1.0  
**Date:** May 2026  
**Project:** Job Portal — Microservices-Based Recruitment Platform  

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [System Goals & Requirements](#2-system-goals--requirements)
3. [Architecture Style](#3-architecture-style)
4. [System Architecture Diagram](#4-system-architecture-diagram)
5. [Microservices Overview](#5-microservices-overview)
6. [Technology Stack](#6-technology-stack)
7. [Data Storage Strategy](#7-data-storage-strategy)
8. [Communication Patterns](#8-communication-patterns)
9. [Authentication & Authorization](#9-authentication--authorization)
10. [Key Workflows](#10-key-workflows)
11. [Non-Functional Requirements](#11-non-functional-requirements)
12. [Deployment Overview](#12-deployment-overview)

---

## 1. Project Overview

The Job Portal System is a full-stack, microservices-based recruitment platform that connects three types of users:

- **Job Seekers** — browse jobs, apply, build resumes, track application status
- **Recruiters** — post jobs, manage hiring pipelines, unlock candidate contacts, manage wallet
- **Admins** — moderate job listings, manage users, view revenue reports and audit logs

The system is built on a microservices architecture with an Angular 17 frontend, .NET 10 backend services, SQL Server databases, Elasticsearch for job search, RabbitMQ for async messaging, Redis for caching, and JWT-based authentication using RSA key pairs.

---

## 2. System Goals & Requirements

### Functional Requirements

| # | Requirement |
|---|---|
| FR-01 | Users can register, verify email, login, and reset passwords |
| FR-02 | Role-based access: JobSeeker, Recruiter, Admin |
| FR-03 | Recruiters can create companies and post job listings |
| FR-04 | Job listings require admin approval before going live |
| FR-05 | Job Seekers can search jobs (full-text via Elasticsearch) |
| FR-06 | Job Seekers can apply with cover letter and resume |
| FR-07 | Recruiters manage applications via a Kanban pipeline |
| FR-08 | Recruiters can shortlist candidates and unlock contact info (paid) |
| FR-09 | Recruiters maintain a wallet with points for paid features |
| FR-10 | Job Seekers can build, edit, and download resumes as PDF |
| FR-11 | Admins can block/unblock users and moderate job listings |
| FR-12 | Admins view revenue reports and audit logs |
| FR-13 | Real-time notifications via SignalR |
| FR-14 | Email notifications for key events (registration, application updates) |

### Non-Functional Requirements

- **Scalability:** Each microservice scales independently
- **Security:** RSA-signed JWTs, role-based authorization, HTTPS
- **Availability:** Services are independently deployable
- **Maintainability:** Clean separation of concerns per service
- **Observability:** Structured logging (Serilog) with daily rolling log files

---

## 3. Architecture Style

The system follows a **Microservices Architecture** with the following principles:

- **Single Responsibility:** Each service owns one bounded context
- **Database per Service:** Each service has its own SQL Server database
- **API Gateway Pattern:** All client requests route through a single Ocelot gateway
- **Event-Driven Messaging:** RabbitMQ (via MassTransit) for async inter-service communication
- **CQRS-lite:** AdminService uses read-only DbContexts pointing to other services' databases for reporting

---

## 4. System Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                     Angular 17 Frontend                          │
│                    (localhost:4200)                              │
│  Job Seeker Portal | Recruiter Portal | Admin Portal            │
└──────────────────────────┬──────────────────────────────────────┘
                           │ HTTP/REST + SignalR
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│                    API Gateway (Ocelot)                          │
│                    (localhost:5000)                              │
│  • JWT Validation (RSA Public Key)                              │
│  • Rate Limiting (100 req/min)                                  │
│  • Route forwarding to downstream services                      │
└──┬──────┬──────┬──────┬──────┬──────┬──────┬───────────────────┘
   │      │      │      │      │      │      │
   ▼      ▼      ▼      ▼      ▼      ▼      ▼
 :5001  :5002  :5003  :5004  :5005  :5006
Identity  Job   App   Resume Payment Admin
Service Catalog Service Service Service Service

   ┌──────────────────────────────────────────┐
   │           Infrastructure Layer           │
   │  SQL Server  │  Elasticsearch  │  Redis  │
   │  RabbitMQ    │  SMTP (Gmail)   │         │
   └──────────────────────────────────────────┘
```

---

## 5. Microservices Overview

### 5.1 API Gateway (Port 5000)
- Built with **Ocelot** on .NET 10
- Single entry point for all client requests
- Validates JWT tokens using RSA public key fetched from IdentityService
- Forwards requests to appropriate downstream services
- Enforces rate limiting (100 requests/minute per client IP)
- Handles CORS for the Angular frontend

### 5.2 Identity Service (Port 5001)
- Manages user registration, login, email verification, password reset
- Issues **RSA-signed JWT access tokens** (15-min expiry) and refresh tokens (7-day expiry)
- Stores users in **IdentityDb** (SQL Server)
- Uses **Redis** for refresh token storage and blacklisting
- Sends emails via **SMTP (Gmail)** for verification and password reset
- Exposes public key endpoint for other services to validate tokens

### 5.3 Job Catalog Service (Port 5002)
- Manages job listings and company profiles
- Jobs require admin approval (ModerationStatus: Pending → Approved/Flagged)
- Approved jobs are indexed in **Elasticsearch** for full-text search
- Stores data in **JobDb** (SQL Server)
- Recruiters can only edit/delete their own jobs; approved jobs are locked

### 5.4 Application Service (Port 5003)
- Manages job applications submitted by Job Seekers
- Tracks application status: Submitted → Reviewed → Shortlisted / Rejected / Withdrawn
- Publishes events to **RabbitMQ** when application status changes
- Sends email notifications to applicants on status updates
- Stores data in **ApplicationDb** (SQL Server)

### 5.5 Resume Service (Port 5004)
- Manages resume creation, editing, and PDF generation
- Supports multiple templates (Classic, Modern, Minimal, Creative)
- Resume unlock flow: Recruiter requests unlock → PaymentService deducts points → Resume becomes viewable
- Stores data in **ResumeDb** (SQL Server)
- Integrates with PaymentService for unlock authorization

### 5.6 Payment Service (Port 5005)
- Manages recruiter wallet (points-based system)
- Handles top-up (demo payment flow), contact unlock, and transaction history
- Publishes payment events to **RabbitMQ**
- Stores data in **PaymentDb** (SQL Server)
- Provides admin revenue reporting endpoints

### 5.7 Admin Service (Port 5006)
- Read-only cross-database reporting service
- Reads from IdentityDb, JobDb, ApplicationDb, PaymentDb via separate read DbContexts
- Manages user blocking/unblocking and role management
- Maintains audit log in **AdminDb** (SQL Server)
- Provides moderation queue, revenue reports, and platform statistics

---

## 6. Technology Stack

| Layer | Technology |
|---|---|
| Frontend | Angular 17, Angular Material, TailwindCSS, TypeScript |
| Backend | .NET 10, ASP.NET Core Web API, C# |
| API Gateway | Ocelot |
| ORM | Entity Framework Core 10 |
| Database | SQL Server Express (per-service databases) |
| Search | Elasticsearch 8.x |
| Message Broker | RabbitMQ (via MassTransit) |
| Cache | Redis |
| Authentication | JWT (RSA-2048 asymmetric keys) |
| Real-time | SignalR (ASP.NET Core) |
| Email | SMTP via Gmail |
| Logging | Serilog (structured JSON + daily rolling files) |
| PDF Generation | Resume PDF export |

---

## 7. Data Storage Strategy

### Database-per-Service Pattern

Each microservice owns its own database. No service directly queries another service's database except AdminService (read-only, for reporting).

| Service | Database | Key Tables |
|---|---|---|
| IdentityService | IdentityDb | Users, RefreshTokens |
| JobCatalogService | JobDb | Jobs, Companies, CompanyReviews |
| ApplicationService | ApplicationDb | Applications, StatusHistory |
| ResumeService | ResumeDb | Resumes, UnlockRequests |
| PaymentService | PaymentDb | Wallets, Transactions |
| AdminService | AdminDb | AuditLogs |

### AdminService Cross-DB Read Pattern

AdminService uses **read-only EF DbContexts** pointing to other services' databases for reporting. This is a pragmatic CQRS approach — no write operations, only reads for admin dashboards.

### Elasticsearch

Job listings are indexed in Elasticsearch when approved. The index stores: `id`, `title`, `companyId`, `companyName`, `location`, `jobType`, `salaryMin`, `salaryMax`, `description`. Used exclusively for the job search feature.

---

## 8. Communication Patterns

### Synchronous (HTTP/REST)
- All client-to-service communication goes through the API Gateway
- Service-to-service calls (e.g., ResumeService → PaymentService) are direct HTTP

### Asynchronous (RabbitMQ via MassTransit)
- ApplicationService publishes `ApplicationStatusChanged` events
- PaymentService publishes `PaymentCompleted` events
- Consumers handle email notifications and cross-service state updates

### Real-time (SignalR)
- Notifications hub in IdentityService/ApplicationService
- Frontend connects after login with JWT token
- Push notifications for application status changes

---

## 9. Authentication & Authorization

### JWT Flow

```
1. User logs in → IdentityService validates credentials
2. IdentityService issues RSA-signed JWT (15 min) + Refresh Token (7 days)
3. Frontend stores tokens in localStorage
4. Every request includes Bearer token in Authorization header
5. API Gateway validates JWT signature using RSA public key
6. Downstream services re-validate token and extract role claims
7. On expiry, frontend calls /auth/refresh-token with refresh token
```

### Role-Based Access Control

| Role | Access |
|---|---|
| JobSeeker | Browse jobs, apply, manage resumes, view own applications |
| Recruiter | Post jobs, manage pipeline, wallet, unlock contacts |
| Admin | User management, job moderation, revenue reports, audit logs |

### Role Enforcement
- API Gateway: validates token signature
- Each service: validates role claim from JWT
- Frontend: route guards redirect wrong-role users to correct login page

---

## 10. Key Workflows

### 10.1 Job Posting & Approval Flow
```
Recruiter creates company → Posts job (status: Pending)
→ Admin reviews in moderation queue
→ Admin approves → Job indexed in Elasticsearch → Visible to seekers
→ Admin flags → Job removed from search
```

### 10.2 Job Application Flow
```
Seeker finds job via search → Views job detail
→ Opens apply dialog (selects resume + writes cover letter)
→ Application created (status: Submitted)
→ Recruiter views in pipeline → Moves to Reviewed → Shortlisted
→ Seeker receives email notification on status change
```

### 10.3 Resume Unlock Flow
```
Recruiter views candidate profile → Clicks "View Resume"
→ ResumeService checks if already unlocked
→ If not: requests unlock → PaymentService deducts points from wallet
→ Resume becomes viewable to recruiter
→ If insufficient points: redirect to wallet top-up
```

### 10.4 Contact Unlock Flow
```
Recruiter clicks "Unlock Contact" on candidate profile
→ PaymentService deducts points
→ IdentityService returns candidate contact info (email, phone, LinkedIn)
→ Contact info displayed to recruiter
```

---

## 11. Non-Functional Requirements

| Requirement | Implementation |
|---|---|
| Security | RSA-2048 JWT, HTTPS, role-based guards, input validation |
| Rate Limiting | 100 requests/minute per IP at API Gateway |
| Logging | Serilog structured JSON logs, daily rolling files per service |
| Error Handling | Global exception middleware in each service, standardized `ResponseEnvelope<T>` |
| CORS | Configured at API Gateway for Angular frontend origins |
| Token Security | Short-lived access tokens (15 min), refresh token rotation |
| Data Isolation | Database-per-service, no cross-service DB writes |

---

## 12. Deployment Overview

### Local Development Setup

| Component | Host | Port |
|---|---|---|
| Angular Frontend | localhost | 4200 |
| API Gateway | localhost | 5000 |
| Identity Service | localhost | 5001 |
| Job Catalog Service | localhost | 5002 |
| Application Service | localhost | 5003 |
| Resume Service | localhost | 5004 |
| Payment Service | localhost | 5005 |
| Admin Service | localhost | 5006 |
| SQL Server Express | localhost | 1433 |
| Elasticsearch | localhost | 9200 |
| RabbitMQ | localhost | 5672 |
| Redis | localhost | 6379 |

### Prerequisites
- .NET 10 SDK
- Node.js 20+ / npm
- SQL Server Express
- Elasticsearch 8.x
- RabbitMQ
- Redis

---

*End of High-Level Design Document*
