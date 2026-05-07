# Case Study
# Job Portal System — Microservices-Based Recruitment Platform

---

**Document Version:** 1.0
**Date:** May 2026
**Author:** Development Team
**Project Type:** Full-Stack Web Application (Academic / Portfolio Project)

---

## Executive Summary

The Job Portal System is a production-grade, microservices-based recruitment platform built to connect job seekers, recruiters, and platform administrators through a unified digital experience. The system was designed from the ground up using modern cloud-native principles — independent deployable services, event-driven communication, and a responsive Angular frontend — to solve the real-world problem of fragmented hiring workflows.

This case study documents the problem statement, design decisions, technical challenges, solutions implemented, and lessons learned throughout the development of this platform.

---

## 1. Problem Statement

### 1.1 Background

Traditional job portals suffer from several well-known pain points:

- **For Job Seekers:** Applying to jobs is repetitive, resume management is scattered across platforms, and application status updates are opaque or delayed.
- **For Recruiters:** Managing hundreds of applicants across multiple job postings is chaotic without a structured pipeline. Verifying candidate contact details is cumbersome and uncontrolled.
- **For Platform Admins:** Moderating job listings manually, tracking revenue, and managing user accounts across a monolithic system is slow and error-prone.

### 1.2 Goals

The project aimed to build a platform that:

1. Provides role-specific portals for three distinct user types
2. Enables structured hiring pipeline management (Kanban-style)
3. Supports full-text job search with relevance ranking
4. Implements a points-based economy for premium recruiter features
5. Enforces admin oversight on all job listings before they go live
6. Scales each functional domain independently

---

## 2. Stakeholders & User Roles

| Role | Primary Goals | Key Pain Points Addressed |
|---|---|---|
| **Job Seeker** | Find relevant jobs, apply easily, track status | Resume builder, real-time status updates, one-click apply |
| **Recruiter** | Post jobs, manage candidates, hire efficiently | Kanban pipeline, candidate unlock, wallet management |
| **Admin** | Maintain platform quality and integrity | Job moderation queue, user blocking, revenue visibility |

---

## 3. Solution Overview

### 3.1 Architecture Choice — Why Microservices?

The team evaluated two architectural approaches:

**Option A: Monolithic Architecture**
- Pros: Simpler to develop initially, single deployment
- Cons: All domains coupled together, scaling one feature requires scaling everything, team bottlenecks

**Option B: Microservices Architecture**
- Pros: Independent scaling, clear domain boundaries, technology flexibility per service
- Cons: Higher initial complexity, distributed system challenges

**Decision: Microservices** was chosen because:
- Each domain (auth, jobs, applications, payments, resumes) has distinct data models and scaling needs
- The project serves as a learning exercise in distributed systems design
- Independent deployability allows iterative development without full-system restarts

### 3.2 System at a Glance

The final system comprises **7 backend microservices** and **1 Angular frontend**:

| Service | Responsibility | Port |
|---|---|---|
| API Gateway (Ocelot) | Single entry point, JWT validation, rate limiting | 5000 |
| Identity Service | Auth, users, email verification, JWT issuance | 5001 |
| Job Catalog Service | Jobs, companies, Elasticsearch search | 5002 |
| Application Service | Applications, status tracking, notifications | 5003 |
| Resume Service | Resume CRUD, PDF export, unlock flow | 5004 |
| Payment Service | Wallet, points, transactions, contact unlock | 5005 |
| Admin Service | Moderation, user management, reporting | 5006 |
| Angular Frontend | Role-specific SPA portals | 4200 |

---

## 4. Key Features Built

### 4.1 Role-Specific Portals

Three completely separate dashboard experiences are served from a single Angular application, with route guards enforcing role boundaries. Attempting to access a wrong-role route clears the session and redirects to the appropriate login page — preventing accidental cross-role access.

### 4.2 Two-Step Job Posting Wizard

A significant UX improvement over traditional job portals: recruiters no longer need to manually look up company IDs. The job posting flow is split into two pages:
- **Step 1:** Select an existing company (loaded automatically) or create a new one inline
- **Step 2:** Fill in job details with the selected company pre-attached

This eliminated a major friction point where recruiters had to copy-paste database IDs.

### 4.3 Kanban Hiring Pipeline

Each job listing has its own drag-and-drop Kanban board with four columns: Submitted → Reviewed → Shortlisted → Rejected. Recruiters can move candidates between stages with optimistic UI updates and automatic rollback on failure. This mirrors tools like Trello or Jira but purpose-built for hiring.

### 4.4 Points-Based Economy

Recruiters purchase points (₹1 = 1 point) and spend them on premium features:
- **Resume View:** 20 points — unlocks a candidate's full resume
- **Contact Unlock:** 50 points — reveals email, phone, and LinkedIn

This creates a monetization layer while keeping basic job posting free. All transactions are logged with idempotency keys to prevent double-charging.

### 4.5 Admin Moderation Queue

Every job posted by a recruiter starts in `Pending` status and is invisible to job seekers. An admin must explicitly approve it before it gets indexed in Elasticsearch and becomes searchable. Approved jobs are locked from further edits — ensuring the reviewed version is what seekers see.

### 4.6 Full-Text Job Search

Job search is powered by Elasticsearch rather than SQL LIKE queries. When a job is approved, it is indexed with title, description, company name, location, and salary range. Seekers get relevance-ranked results with keyword highlighting, far superior to basic database queries.

### 4.7 Resume Builder

Job seekers can build structured resumes with sections for education, experience, skills, projects, and certifications. Resumes support four visual templates and can be exported as PDF. Resumes can be attached to job applications, giving recruiters richer candidate profiles.

---

## 5. Technical Challenges & Solutions

### Challenge 1: JWT Validation Across Services

**Problem:** With 7 services, each needing to validate JWT tokens, sharing a symmetric HMAC secret would be a security risk — any compromised service could forge tokens.

**Solution:** RSA-2048 asymmetric keys. The Identity Service holds the private key and signs tokens. All other services (and the API Gateway) fetch the public key from `GET /auth/public-key` and use it only for verification. A compromised downstream service cannot forge tokens.

---

### Challenge 2: Cross-Service Data for Admin Reports

**Problem:** The Admin Service needs to display data from multiple databases (users, jobs, applications, payments) for dashboards and reports. Building a full event-sourced read model was out of scope.

**Solution:** A pragmatic CQRS approach — the Admin Service connects to other services' databases as **read-only** using separate EF Core DbContexts. This gives immediate access to live data without building a separate data pipeline. Write operations remain strictly within each service's own database.

---

### Challenge 3: Company Name Missing in Job Listings

**Problem:** The Application Service stores only `jobId` — no company name. When seekers view their applications, the company column showed "—" because the enrichment logic was reading `companyName` as a flat field, but the Job Catalog API returns it nested under `company: { name: "..." }`.

**Solution:** Updated the `enrichWithJobData` method in the Angular `ApplicationApiService` to handle both flat (`companyName`) and nested (`company.name`) response shapes, covering both the Elasticsearch search endpoint (flat) and the REST job detail endpoint (nested).

---

### Challenge 4: Role Enforcement on Login

**Problem:** If a recruiter was logged in and clicked "Find Jobs" (a seeker route), the role guard was redirecting to `/403` — a dead end. Users had no way to switch roles without manually clearing localStorage.

**Solution:** Redesigned the role guard to be context-aware:
- Wrong role accessing a protected route → `auth.clearSession()` + redirect to the target role's login page
- Role-specific login pages (`/auth/login/recruiter`) check the current session and clear it if a different role is logged in
- `loginAsRole()` method validates the JWT role claim after login and rejects wrong-role credentials with a clear error message

---

### Challenge 5: Duplicate Class Declarations During Development

**Problem:** Several times during iterative development, `strReplace` operations on large inline-template components left the old class body intact after inserting the new one, causing Angular build failures with "duplicate export" errors.

**Solution:** Implemented a systematic cleanup approach — after any large component rewrite, verify with `Select-String` that only one `export class` declaration exists per file, and use PowerShell's `[System.IO.File]::WriteAllLines()` for reliable file writes when the IDE file lock caused issues.

---

### Challenge 6: Elasticsearch Company Name Indexing

**Problem:** When jobs were indexed in Elasticsearch, the company name was stored as an empty string because the `Job` entity's `Company` navigation property was not loaded (no `Include()` in the query path used during indexing).

**Solution:** Updated all repository methods that feed into Elasticsearch indexing to use `.Include(j => j.Company)`, ensuring the company name is available when building the search document.

---

### Challenge 7: Post a Job — Removing Manual Company ID Entry

**Problem:** The original job form required recruiters to manually type their company's UUID — a terrible UX that required opening SSMS or another tool to find the ID.

**Solution:** Built a two-step wizard:
1. Added `GET /companies/my` endpoint to the Job Catalog Service that returns only companies created by the current recruiter (using the new `CreatedByRecruiterId` column added via EF migration)
2. Step 1 of the wizard loads these companies as clickable cards — select one or create a new one inline
3. The selected company's ID is passed automatically to Step 2 — no manual ID entry anywhere

---

## 6. Architecture Decisions & Trade-offs

### 6.1 Database-per-Service

**Decision:** Each service has its own SQL Server database.

**Trade-off:** More databases to manage locally, but complete data isolation. No service can accidentally corrupt another's data. Each service can evolve its schema independently.

### 6.2 No Shared Libraries

**Decision:** No shared NuGet packages between services. Each service defines its own DTOs and models.

**Trade-off:** Some code duplication (e.g., `ResponseEnvelope<T>` exists in each service), but zero coupling. Changing one service's response format doesn't break others.

### 6.3 Angular Signals Over NgRx

**Decision:** Used Angular 17 Signals for state management instead of NgRx.

**Trade-off:** No global state store, but significantly less boilerplate. Each component manages its own `signal<T>` for loading/error/data states. Appropriate for this scale — NgRx would be overkill.

### 6.4 Points System Over Real Payments

**Decision:** Demo payment flow (fake card form) instead of integrating Razorpay/Stripe.

**Trade-off:** Not production-ready for real money, but the wallet architecture (idempotency keys, transaction log, debit/credit model) mirrors a real payment system and can be swapped for a real gateway with minimal changes.

### 6.5 Soft Delete for Users

**Decision:** `IsDeleted = true` instead of hard DELETE for blocked users.

**Trade-off:** Blocked users remain in the database, but this preserves audit trails, application history, and allows unblocking. Hard deletes would cascade-delete all related data.

---

## 7. Technology Stack Justification

| Technology | Why Chosen |
|---|---|
| **.NET 10 / ASP.NET Core** | High performance, mature ecosystem, excellent EF Core support, native JWT/RSA support |
| **Angular 17** | Component-based SPA, strong TypeScript support, Angular Material for consistent UI |
| **Ocelot API Gateway** | Purpose-built for .NET microservices, simple JSON configuration, built-in JWT validation |
| **Entity Framework Core** | Code-first migrations, LINQ queries, strong SQL Server integration |
| **Elasticsearch** | Industry-standard full-text search, relevance ranking, horizontal scaling |
| **RabbitMQ + MassTransit** | Reliable async messaging, MassTransit abstracts broker details |
| **Redis** | Fast in-memory store for refresh token blacklisting and caching |
| **Serilog** | Structured JSON logging, daily rolling files, easy log correlation via traceId |
| **SQL Server Express** | Free, familiar, strong EF Core support for local development |

---

## 8. Metrics & Scale Considerations

While this is a development/portfolio project, the architecture supports the following scale targets:

| Metric | Current (Dev) | Target (Production) |
|---|---|---|
| Concurrent users | ~10 (local) | 10,000+ |
| Jobs indexed | ~50 | 100,000+ |
| API response time | <200ms | <100ms (with caching) |
| Services | 7 | Horizontally scalable |
| Databases | 6 (local SQL Server) | Managed cloud SQL + read replicas |

**Scaling path:**
- Each service can be containerized (Docker) and deployed to Kubernetes
- Elasticsearch cluster for search at scale
- Redis cluster for distributed caching
- API Gateway can be load-balanced
- RabbitMQ cluster for message durability

---

## 9. Lessons Learned

### 9.1 Design the API Contract First

Starting with the frontend and backend simultaneously without agreeing on response shapes led to field name mismatches (e.g., `companyName` vs `company.name`). A shared API contract document upfront would have prevented several debugging sessions.

### 9.2 Migrations Need Coordination

Adding a new column (`CreatedByRecruiterId` on Companies) required an EF migration, a service restart, and frontend changes — all in sequence. In a team environment, this coordination overhead is significant and argues for a more formal schema change process.

### 9.3 Role Guards Are Critical UX

The original role guard that redirected to `/403` was a dead end. Users had no recovery path. Designing guards to be helpful (redirect to the right login page, clear the wrong session) dramatically improved the experience. Security and UX are not opposites.

### 9.4 Idempotency Is Non-Negotiable for Payments

Even in a demo payment system, implementing idempotency keys from day one prevented duplicate transaction bugs during development. In production, this is essential.

### 9.5 Inline Templates Become Unmanageable

Large Angular components with inline templates (hundreds of lines of HTML inside a TypeScript string) are hard to edit, prone to corruption during automated edits, and lose IDE support. Separating into `.html` and `.scss` files from the start is the right approach.

---

## 10. Future Enhancements

| Feature | Description | Priority |
|---|---|---|
| Real Payment Gateway | Integrate Razorpay or Stripe for actual INR transactions | High |
| Email Notifications | Complete the RabbitMQ consumer for application status emails | High |
| Docker Compose | Containerize all services for one-command startup | Medium |
| Job Recommendations | ML-based job recommendations based on seeker profile | Medium |
| Interview Scheduling | Calendar integration for scheduling interviews | Medium |
| Mobile App | React Native or Flutter app for job seekers | Low |
| Analytics Dashboard | Recruiter analytics: time-to-hire, funnel metrics | Low |
| Multi-language Support | i18n for Hindi and regional languages | Low |

---

## 11. Conclusion

The Job Portal System successfully demonstrates how a modern microservices architecture can be applied to a real-world recruitment domain. By decomposing the system into seven focused services, each with its own database and clear API boundaries, the platform achieves the independence and scalability that a monolithic approach could not provide.

The project tackled genuine distributed systems challenges — JWT validation across services, cross-database reporting, event-driven notifications, and full-text search — and solved them with pragmatic, production-aligned solutions. The Angular frontend delivers three distinct role-based experiences from a single codebase, with intelligent routing and session management.

Beyond the technical implementation, the project reinforced a key principle: **good architecture is not about using every pattern available, but about choosing the right tool for each problem** — whether that means a simple read-only DbContext for admin reports instead of a full event-sourced CQRS pipeline, or Angular Signals instead of NgRx for state management at this scale.

---

*End of Case Study*
