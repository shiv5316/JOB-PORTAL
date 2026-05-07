# Requirements Document

## Introduction

This document defines the requirements for the Angular 17+ frontend of the Job Portal & Resume Builder platform. The frontend is a single-page application (SPA) that communicates exclusively with the Ocelot API Gateway at `http://localhost:5000`. It serves three user roles — JobSeeker, Recruiter, and Admin — each with a dedicated lazy-loaded feature module and layout. The UI follows a modern SaaS design aesthetic (Linear/Vercel/Notion style) using Angular Material (MDC), Tailwind CSS, and a custom CSS token design system.

---

## Glossary

- **App**: The Angular 17+ SPA frontend application.
- **Gateway**: The Ocelot API Gateway running at `http://localhost:5000/gateway`.
- **AuthService**: The Angular service responsible for authentication state, JWT storage, and token refresh.
- **TokenStore**: The browser `localStorage` mechanism used to persist the JWT access token and refresh token.
- **JobSeeker**: A registered user with the `JobSeeker` role who searches and applies for jobs.
- **Recruiter**: A registered user with the `Recruiter` role who posts jobs and manages applicants.
- **Admin**: A registered user with the `Admin` role who moderates content and manages the platform.
- **Router**: The Angular Router managing lazy-loaded route modules.
- **AuthGuard**: A functional route guard that checks authentication state and role before activating a route.
- **HttpInterceptor**: A functional Angular HTTP interceptor that attaches the JWT Bearer token to outgoing requests.
- **SignalR_Client**: The `@microsoft/signalr` HubConnection instance used for real-time notifications.
- **NotificationDrawer**: The slide-over panel component that displays real-time notifications.
- **ResumeBuilder**: The 5-step stepper component used by JobSeekers to create and edit resumes.
- **KanbanBoard**: The CDK drag-drop pipeline board used by Recruiters to manage application stages.
- **Wallet**: The Recruiter points balance and Razorpay top-up feature.
- **DesignSystem**: The set of CSS custom properties, Tailwind config extensions, and Angular Material theme tokens defining the visual language.


---

## Requirements

### Requirement 1: Application Shell & Design System

**User Story:** As a user, I want a consistent, polished UI shell, so that every page feels cohesive and professional.

#### Acceptance Criteria

1. THE App SHALL load a root `AppComponent` that applies the custom CSS token design system (Sora, DM Sans, JetBrains Mono fonts; surface, border, accent, and text color tokens) globally via `styles.scss`.
2. THE DesignSystem SHALL define CSS custom properties for at least: `--color-surface`, `--color-border`, `--color-accent`, `--color-text-primary`, `--color-text-muted`, `--radius-card`, and `--shadow-card`.
3. THE App SHALL configure an Angular Material MDC theme that maps to the DesignSystem tokens so that all Material components inherit the custom palette.
4. THE App SHALL register three lazy-loaded route groups: `/auth/**`, `/seeker/**`, and `/recruiter/**`, and `/admin/**`, each resolving to a dedicated feature module.
5. THE Router SHALL redirect unauthenticated users who access any protected route to `/auth/login`, preserving the originally requested URL as a `returnUrl` query parameter.
6. THE Router SHALL redirect authenticated users who access `/auth/**` routes to their role-appropriate dashboard (`/seeker/dashboard`, `/recruiter/dashboard`, or `/admin/dashboard`).

---

### Requirement 2: Authentication Pages

**User Story:** As a visitor, I want to register, log in, and recover my password, so that I can access the platform securely.

#### Acceptance Criteria

1. THE App SHALL render all auth pages (`/auth/login`, `/auth/register`, `/auth/forgot-password`, `/auth/reset-password`) using a two-panel layout: a branded illustration panel on the left and a form panel on the right.
2. WHEN a user submits the registration form with a valid email, password (minimum 8 characters, at least one uppercase letter, one digit, and one special character), and selected role (`JobSeeker` or `Recruiter`), THE AuthService SHALL call `POST /gateway/auth/register` and display a success message instructing the user to verify their email.
3. IF the registration API returns a `409 Conflict`, THEN THE App SHALL display an inline error message stating the email is already registered.
4. WHEN a user submits the login form with valid credentials, THE AuthService SHALL call `POST /gateway/auth/login`, store the returned `accessToken` and `refreshToken` in the TokenStore, and navigate to the role-appropriate dashboard.
5. IF the login API returns a `401 Unauthorized`, THEN THE App SHALL display an inline error message stating the credentials are invalid.
6. IF the login API returns a `423 Locked`, THEN THE App SHALL display an inline error message stating the account is locked and showing the remaining lockout duration in minutes.
7. WHEN a user submits the forgot-password form with a registered email, THE App SHALL call `POST /gateway/auth/forgot-password` and display a confirmation message regardless of whether the email exists (to prevent enumeration).
8. WHEN a user navigates to `/auth/reset-password` with a valid `token` query parameter and submits a new password, THE App SHALL call `POST /gateway/auth/reset-password` and on success navigate to `/auth/login` with a success toast.
9. IF the reset-password API returns a `400 Bad Request`, THEN THE App SHALL display an inline error message stating the token is invalid or expired.
10. THE App SHALL disable the submit button and show a loading spinner on all auth forms while an API call is in progress.
11. THE App SHALL implement all auth forms using Angular Reactive Forms with synchronous validators and display field-level validation messages on blur or submit.


---

### Requirement 3: JWT Token Management & HTTP Interceptor

**User Story:** As a logged-in user, I want my session to be maintained transparently, so that I am not interrupted by unexpected logouts.

#### Acceptance Criteria

1. THE HttpInterceptor SHALL attach an `Authorization: Bearer <accessToken>` header to every outgoing HTTP request that targets the Gateway, reading the token from the TokenStore.
2. WHEN the Gateway returns a `401 Unauthorized` response, THE HttpInterceptor SHALL call `POST /gateway/auth/refresh-token` with the stored `refreshToken`, update the TokenStore with the new tokens, and retry the original request exactly once.
3. IF the refresh-token call returns a non-`200` response, THEN THE AuthService SHALL clear the TokenStore, and THE Router SHALL navigate the user to `/auth/login`.
4. THE AuthService SHALL expose an Angular Signal (`currentUser`) that holds the decoded JWT payload (userId, email, role) or `null` when unauthenticated.
5. THE AuthGuard SHALL read the `currentUser` signal and block route activation if the user is unauthenticated or does not have the required role, redirecting to `/auth/login` or `/403` respectively.
6. WHEN a user clicks "Logout", THE AuthService SHALL call `POST /gateway/auth/logout`, clear the TokenStore, set `currentUser` to `null`, and navigate to `/auth/login`.

---

### Requirement 4: JobSeeker Layout & Dashboard

**User Story:** As a JobSeeker, I want a dedicated dashboard, so that I can see my activity summary at a glance.

#### Acceptance Criteria

1. THE App SHALL render a persistent sidebar navigation for all `/seeker/**` routes containing links to: Dashboard, Job Search, My Applications, Resume Builder, and My Resumes.
2. THE App SHALL render a top header bar within the JobSeeker layout containing the user's avatar/initials, a notification bell icon, and a logout button.
3. WHEN a JobSeeker navigates to `/seeker/dashboard`, THE App SHALL call `GET /gateway/applications/my` and display summary cards showing: total applications, applications by status (Submitted, Reviewed, Shortlisted, Rejected, Withdrawn).
4. THE App SHALL display the three most recent applications on the dashboard as a preview list with job title, company name, status badge, and relative time (using the `TimeAgoPipe`).
5. THE App SHALL display a "Quick Actions" section on the dashboard with buttons linking to "Search Jobs" and "Build Resume".


---

### Requirement 5: Job Search & Job Detail

**User Story:** As a JobSeeker, I want to search and filter job listings, so that I can find relevant opportunities quickly.

#### Acceptance Criteria

1. WHEN a JobSeeker navigates to `/seeker/jobs`, THE App SHALL call `GET /gateway/jobs/search` with the current filter state and display results as a list of job cards showing: title, company name, location, job type, salary range, and relative post date.
2. THE App SHALL provide filter controls for: keyword (`q`), location, job type (`FullTime`, `PartTime`, `Contract`, `Remote`), minimum salary, and maximum salary.
3. WHEN a filter value changes, THE App SHALL debounce the search call by 400 milliseconds and update the results without a full page reload.
4. THE App SHALL display a paginator and call `GET /gateway/jobs/search` with the updated `page` parameter when the user navigates to a different page.
5. IF the search API returns an empty results array, THEN THE App SHALL display an empty-state illustration with the message "No jobs found matching your criteria."
6. WHEN a JobSeeker clicks a job card, THE Router SHALL navigate to `/seeker/jobs/:id` and THE App SHALL call `GET /gateway/jobs/:id` to display the full job detail: title, company, location, job type, salary range, full description, and a prominent "Apply Now" button.
7. WHEN a JobSeeker clicks "Apply Now" on a job detail page, THE App SHALL open a confirmation dialog containing a cover letter textarea (optional, max 2000 characters) and a "Submit Application" button.
8. WHEN the JobSeeker confirms the application, THE App SHALL call `POST /gateway/applications` with the `jobId` and `coverLetter`, display a success toast, and disable the "Apply Now" button replacing it with "Applied".
9. IF the application API returns a `409 Conflict`, THEN THE App SHALL display an inline message stating the user has already applied to this job.

---

### Requirement 6: Applications Tracker

**User Story:** As a JobSeeker, I want to track all my job applications in one place, so that I can monitor my progress.

#### Acceptance Criteria

1. WHEN a JobSeeker navigates to `/seeker/applications`, THE App SHALL call `GET /gateway/applications/my` and display all applications in a sortable table with columns: Job Title, Company, Applied Date, Status.
2. THE App SHALL render each application status using a color-coded `StatusBadge` component: Submitted (blue), Reviewed (yellow), Shortlisted (green), Rejected (red), Withdrawn (grey).
3. THE App SHALL provide a status filter dropdown that filters the displayed applications client-side without an additional API call.
4. WHEN a JobSeeker clicks an application row, THE App SHALL navigate to `/seeker/applications/:id` and call `GET /gateway/applications/:id` to display the full application detail including cover letter and status history.
5. WHEN a JobSeeker clicks "Withdraw" on an application in `Submitted` status, THE App SHALL show a confirmation dialog, and on confirmation call `DELETE /gateway/applications/:id` and update the application status in the list to `Withdrawn`.
6. IF the application list is empty, THEN THE App SHALL display an empty-state component with the message "You haven't applied to any jobs yet" and a link to Job Search.


---

### Requirement 7: Resume Builder (5-Step Stepper)

**User Story:** As a JobSeeker, I want a guided multi-step form to build my resume, so that I can create a professional resume without missing any section.

#### Acceptance Criteria

1. WHEN a JobSeeker navigates to `/seeker/resume-builder` or `/seeker/resume-builder/:id`, THE App SHALL render the ResumeBuilder as a 5-step stepper with steps: (1) Basics, (2) Education, (3) Experience, (4) Skills & Projects, (5) Preview & Save.
2. THE ResumeBuilder SHALL use Angular Reactive Forms with `OnPush` change detection throughout all steps.
3. WHEN a JobSeeker is on Step 1 (Basics), THE App SHALL display fields for: Resume Title (required), Professional Summary (ngx-quill rich text editor, required), and Template selection (4 options: Classic, Modern, Minimal, Creative displayed as visual cards).
4. WHEN a JobSeeker is on Step 2 (Education), THE App SHALL allow adding, editing, and removing education entries. Each entry SHALL include: Institution (required), Degree (required), Field of Study, Start Date (required), End Date (or "Present" toggle).
5. WHEN a JobSeeker is on Step 3 (Experience), THE App SHALL allow adding, editing, and removing experience entries. Each entry SHALL include: Company (required), Job Title (required), Description (ngx-quill, optional), Start Date (required), End Date (or "Current Role" toggle).
6. WHEN a JobSeeker is on Step 4 (Skills & Projects), THE App SHALL allow adding skills with a name (required) and level (`Beginner`, `Intermediate`, `Expert`), and adding projects with a name (required), description, and URL.
7. WHEN a JobSeeker is on Step 5 (Preview & Save), THE App SHALL render a read-only preview of the assembled resume using the selected template styling.
8. WHEN a JobSeeker clicks "Save Resume" on Step 5 for a new resume, THE App SHALL call `POST /gateway/resumes` with the full resume payload and on success navigate to `/seeker/resumes` with a success toast.
9. WHEN a JobSeeker edits an existing resume, THE App SHALL call `PUT /gateway/resumes/:id` on save and display a success toast.
10. THE ResumeBuilder SHALL allow navigating back to any previously completed step without losing entered data.
11. IF a required field in the current step is invalid, THEN THE App SHALL prevent advancing to the next step and highlight the invalid fields.

---

### Requirement 8: Resume List & PDF Download

**User Story:** As a JobSeeker, I want to manage my saved resumes and download them as PDFs, so that I can share them with employers.

#### Acceptance Criteria

1. WHEN a JobSeeker navigates to `/seeker/resumes`, THE App SHALL call `GET /gateway/resumes/my` and display all resumes as cards showing: title, template name, last updated date, and action buttons (Edit, Download PDF, Delete).
2. WHEN a JobSeeker clicks "Download PDF", THE App SHALL call `GET /gateway/resumes/:id/pdf` and trigger a browser file download of the returned PDF blob with the filename `<resume-title>.pdf`.
3. WHEN a JobSeeker clicks "Edit", THE Router SHALL navigate to `/seeker/resume-builder/:id` and pre-populate the ResumeBuilder stepper with the existing resume data.
4. IF the resume list is empty, THEN THE App SHALL display an empty-state component with a "Create Your First Resume" button that navigates to `/seeker/resume-builder`.


---

### Requirement 9: Recruiter Layout & Dashboard

**User Story:** As a Recruiter, I want a dedicated dashboard, so that I can see my hiring activity at a glance.

#### Acceptance Criteria

1. THE App SHALL render a persistent sidebar navigation for all `/recruiter/**` routes containing links to: Dashboard, My Jobs, Post a Job, Pipeline, Wallet, and Transactions.
2. WHEN a Recruiter navigates to `/recruiter/dashboard`, THE App SHALL call `GET /gateway/payments/wallet/balance` and display the current points balance prominently using the `PointsFormatPipe`.
3. THE App SHALL display summary cards on the Recruiter dashboard for: total active jobs, total applications received (across all jobs), and current wallet balance.
4. THE App SHALL display the three most recently posted jobs on the dashboard as a preview list with title, status badge, application count, and a link to the job detail.

---

### Requirement 10: Recruiter Job Management

**User Story:** As a Recruiter, I want to post, edit, and manage my job listings, so that I can attract the right candidates.

#### Acceptance Criteria

1. WHEN a Recruiter navigates to `/recruiter/jobs`, THE App SHALL call `GET /gateway/jobs/company/:companyId` and display all jobs in a table with columns: Title, Status, Applications, Posted Date, and Actions (Edit, View Pipeline).
2. WHEN a Recruiter navigates to `/recruiter/jobs/new`, THE App SHALL render a job posting form with fields: Title (required), Description (ngx-quill rich text, required), Location (required), Job Type (required, select), Salary Min (number), Salary Max (number), and Company ID (pre-filled from the authenticated user's company).
3. WHEN a Recruiter submits the job posting form, THE App SHALL call `POST /gateway/jobs` and on success navigate to `/recruiter/jobs` with a success toast.
4. WHEN a Recruiter navigates to `/recruiter/jobs/:id/edit`, THE App SHALL call `GET /gateway/jobs/:id`, pre-populate the form, and on submit call `PUT /gateway/jobs/:id`.
5. THE App SHALL display the job's moderation status (`Pending`, `Approved`, `Flagged`) as a `StatusBadge` on the job list and detail pages.
6. IF the job posting form has invalid fields, THEN THE App SHALL prevent submission and display field-level validation messages.


---

### Requirement 11: Recruiter Kanban Pipeline

**User Story:** As a Recruiter, I want a drag-and-drop Kanban board to manage applicants through hiring stages, so that I can visually track my pipeline.

#### Acceptance Criteria

1. WHEN a Recruiter navigates to `/recruiter/pipeline/:jobId`, THE App SHALL call `GET /gateway/applications/job/:jobId` and render a KanbanBoard with columns for each application status: Submitted, Reviewed, Shortlisted, Rejected.
2. THE KanbanBoard SHALL render each application as a card showing: applicant name (initials avatar via `InitialsPipe`), application date, and a "View Profile" button.
3. WHEN a Recruiter drags an application card from one column to another, THE App SHALL call `PATCH /gateway/applications/:id/status` with the new status corresponding to the target column.
4. IF the status transition is invalid (e.g., moving to a terminal state from an incompatible state), THEN THE App SHALL revert the card to its original column and display an error toast.
5. WHEN a Recruiter clicks "View Profile" on a Kanban card, THE Router SHALL navigate to `/recruiter/candidates/:applicationId` and THE App SHALL call `GET /gateway/applications/:id` to display the candidate's application detail.
6. WHEN a Recruiter clicks "View Resume" on the candidate profile page, THE App SHALL call `GET /gateway/resumes/:resumeId/view` and display the resume data in a modal or dedicated view.
7. IF the resume view API returns `402 Payment Required`, THEN THE App SHALL display a dialog informing the Recruiter they have insufficient points and offering a link to the Wallet top-up page.

---

### Requirement 12: Recruiter Wallet & Payments

**User Story:** As a Recruiter, I want to manage my points wallet and top up via Razorpay, so that I can unlock candidate resumes and contact details.

#### Acceptance Criteria

1. WHEN a Recruiter navigates to `/recruiter/wallet`, THE App SHALL call `GET /gateway/payments/wallet/balance` and display the current points balance using the `PointsFormatPipe`.
2. THE App SHALL display a top-up form with an amount input (in INR, minimum ₹100) and a "Top Up" button.
3. WHEN a Recruiter submits the top-up form, THE App SHALL call `POST /gateway/payments/wallet/purchase` with `amountInPaise` (amount × 100), receive the Razorpay `orderId`, and open the Razorpay checkout widget using the Razorpay JS SDK.
4. WHEN the Razorpay payment is completed successfully, THE App SHALL display a success toast and refresh the wallet balance by calling `GET /gateway/payments/wallet/balance`.
5. IF the Razorpay checkout is dismissed without payment, THEN THE App SHALL display an informational toast stating the payment was cancelled.
6. WHEN a Recruiter navigates to `/recruiter/transactions`, THE App SHALL call `GET /gateway/payments/wallet/transactions` and display all transactions in a table with columns: Date, Type (Credit/Debit), Points, Description, using the `PointsFormatPipe` for the points column.
7. THE App SHALL display credit transactions in green and debit transactions in red in the transaction table.


---

### Requirement 13: Admin Layout & Dashboard

**User Story:** As an Admin, I want a dedicated dashboard with platform-wide metrics and charts, so that I can monitor the health of the platform.

#### Acceptance Criteria

1. THE App SHALL render a persistent sidebar navigation for all `/admin/**` routes containing links to: Dashboard, User Management, Job Moderation, and Revenue Reports.
2. WHEN an Admin navigates to `/admin/dashboard`, THE App SHALL call `GET /gateway/admin/reports/revenue` and render a line chart (ngx-charts) showing revenue grouped by day.
3. THE App SHALL display summary metric cards on the Admin dashboard for: total users, total jobs, total applications, and total revenue.
4. THE App SHALL display the five most recent audit log entries on the dashboard by calling `GET /gateway/admin/audit-logs` with `page=1&limit=5`.

---

### Requirement 14: Admin User Management

**User Story:** As an Admin, I want to manage all platform users, so that I can maintain platform integrity.

#### Acceptance Criteria

1. WHEN an Admin navigates to `/admin/users`, THE App SHALL call `GET /gateway/admin/users` and display all users in a paginated table with columns: Email, Role, Email Verified, Status (Active/Deleted), Registered Date.
2. THE App SHALL provide a search input that filters users by email client-side.
3. WHEN an Admin selects a new role from the role dropdown on a user row, THE App SHALL call `PUT /gateway/admin/users/:id/role` with the new role and display a success toast.
4. WHEN an Admin clicks "Delete" on a user row, THE App SHALL show a confirmation dialog, and on confirmation call `DELETE /gateway/admin/users/:id` and mark the user as deleted in the table.
5. IF the delete API returns an error, THEN THE App SHALL display an error toast with the API error message.

---

### Requirement 15: Admin Job Moderation

**User Story:** As an Admin, I want to review and moderate pending job listings, so that only appropriate content is published on the platform.

#### Acceptance Criteria

1. WHEN an Admin navigates to `/admin/jobs`, THE App SHALL call `GET /gateway/admin/jobs/moderation-queue` and display all pending jobs in a table with columns: Title, Company, Posted By, Posted Date, and Actions (Approve, Flag).
2. WHEN an Admin clicks "Approve", THE App SHALL call `POST /gateway/admin/jobs/:id/approve` and update the job's status badge to `Approved` in the table.
3. WHEN an Admin clicks "Flag", THE App SHALL show a confirmation dialog, and on confirmation call `POST /gateway/admin/jobs/:id/flag` and update the job's status badge to `Flagged` in the table.
4. IF the moderation queue is empty, THEN THE App SHALL display an empty-state component with the message "No jobs pending moderation."

---

### Requirement 16: Admin Revenue Reports

**User Story:** As an Admin, I want to view detailed revenue reports, so that I can track platform financial performance.

#### Acceptance Criteria

1. WHEN an Admin navigates to `/admin/reports`, THE App SHALL call `GET /gateway/admin/reports/revenue` and render a bar chart (ngx-charts) showing revenue grouped by day.
2. THE App SHALL call `GET /gateway/admin/reports/transactions` and display all platform transactions in a paginated table with columns: Date, Recruiter Email, Type, Points, Amount (INR).
3. THE App SHALL display a date range picker that filters the revenue chart and transaction table by the selected date range, passing `from` and `to` query parameters to the API.


---

### Requirement 17: Real-Time Notifications (SignalR)

**User Story:** As a logged-in user, I want to receive real-time notifications, so that I am immediately informed of important events like application status changes.

#### Acceptance Criteria

1. WHEN a user successfully logs in, THE SignalR_Client SHALL establish a connection to the Gateway's SignalR hub at `http://localhost:5000/hubs/notifications`, passing the JWT access token as a query parameter.
2. WHEN the SignalR_Client receives a notification message, THE App SHALL increment the notification bell badge count and add the notification to the NotificationDrawer list.
3. WHEN a user clicks the notification bell icon, THE NotificationDrawer SHALL slide open from the right side of the screen displaying all received notifications with their message, type, and relative timestamp (using the `TimeAgoPipe`).
4. WHEN a user clicks a notification item, THE App SHALL mark it as read (visually) and navigate to the relevant page if a `targetUrl` is provided in the notification payload.
5. WHEN a user clicks "Mark all as read", THE App SHALL mark all notifications as read and reset the badge count to zero.
6. WHEN the user logs out, THE SignalR_Client SHALL stop the hub connection.
7. IF the SignalR connection drops, THE SignalR_Client SHALL attempt to reconnect with exponential backoff (1s, 2s, 4s, max 30s) without user intervention.

---

### Requirement 18: Shared UI Components & Pipes

**User Story:** As a developer, I want a library of reusable UI components and pipes, so that the UI is consistent and development is efficient.

#### Acceptance Criteria

1. THE App SHALL provide a `StatusBadge` component that accepts a `status` input string and renders a pill badge with a color and label appropriate to the status value.
2. THE App SHALL provide a `FileUploader` component that accepts `accept` (MIME types) and `maxSizeMb` inputs, renders a drag-and-drop zone, and emits the selected `File` object via an output event.
3. THE App SHALL provide an `EmptyState` component that accepts `title`, `message`, and optional `actionLabel` and `actionRoute` inputs, and renders a centered illustration with the provided text and optional action button.
4. THE App SHALL provide a `PageHeader` component that accepts `title` and optional `subtitle` and `breadcrumbs` inputs and renders a consistent page header.
5. THE App SHALL provide a `TimeAgoPipe` that transforms an ISO 8601 date string into a human-readable relative time string (e.g., "2 hours ago", "3 days ago").
6. THE App SHALL provide a `PointsFormatPipe` that transforms a numeric points value into a formatted string with a points icon (e.g., "500 pts").
7. THE App SHALL provide an `InitialsPipe` that transforms a full name string into uppercase initials (e.g., "John Doe" → "JD"), limited to two characters.
8. THE App SHALL display a global toast notification service that renders non-blocking success, error, warning, and info toasts in the top-right corner of the screen with a 4-second auto-dismiss.

---

### Requirement 19: Parser and Serializer — API Data Contracts

**User Story:** As a developer, I want all API request and response payloads to be correctly serialized and deserialized, so that data integrity is maintained between the frontend and backend.

#### Acceptance Criteria

1. THE App SHALL define TypeScript interfaces for all API request and response shapes used by the Gateway endpoints.
2. WHEN the App serializes a form value to an API request payload, THE App SHALL produce a JSON object that matches the expected backend contract (e.g., `amountInPaise` is an integer, dates are ISO 8601 strings).
3. WHEN the App deserializes an API response, THE App SHALL map the JSON payload to the corresponding TypeScript interface without data loss.
4. FOR ALL API response objects, deserializing then re-serializing SHALL produce an equivalent JSON object (round-trip property).
5. IF an API response contains an unexpected `null` or missing field, THEN THE App SHALL handle it gracefully without throwing a runtime error, using optional chaining or default values.


---

### Requirement 20: Performance & Accessibility

**User Story:** As a user, I want the application to be fast and accessible, so that I can use it efficiently regardless of my device or ability.

#### Acceptance Criteria

1. THE App SHALL use `OnPush` change detection strategy on all feature components to minimize unnecessary re-renders.
2. THE App SHALL use Angular Signals for all local component state and cross-component state sharing, avoiding `BehaviorSubject` where Signals are sufficient.
3. THE App SHALL lazy-load all feature route modules so that the initial bundle does not include code for routes the user has not visited.
4. THE App SHALL display a skeleton loading state (animated placeholder cards) while API calls are in progress on list and dashboard pages.
5. THE App SHALL ensure all interactive elements (buttons, links, form controls) have accessible labels (`aria-label` or visible text) and are keyboard-navigable.
6. THE App SHALL display a `404 Not Found` page for any unmatched route with a link back to the user's role-appropriate dashboard.
7. THE App SHALL display a `403 Forbidden` page when an authenticated user attempts to access a route outside their role, with a link back to their dashboard.
