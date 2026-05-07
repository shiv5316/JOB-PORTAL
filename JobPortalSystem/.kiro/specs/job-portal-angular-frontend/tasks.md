# Implementation Plan: Job Portal Angular Frontend

## Overview

Incremental implementation of the Angular 17+ SPA for the Job Portal system. Tasks are ordered by dependency: project scaffolding → core infrastructure → shared components → layout → auth → feature modules → API services → property-based tests. Each task builds on the previous and ends with all code wired together.

## Tasks

- [x] 1. Scaffold Angular project and configure tooling
  - Run `ng new job-portal-frontend --standalone --routing --style=scss --strict` inside `JobPortalSystem/`
  - Install dependencies: `@angular/material @angular/cdk @microsoft/signalr ngx-quill ngx-charts razorpay fast-check`
  - Install dev dependencies: `tailwindcss postcss autoprefixer`
  - Run `npx tailwindcss init` and configure `tailwind.config.js` with `content` paths and `theme.extend` referencing CSS custom properties
  - Create `src/proxy.conf.json` forwarding `/gateway/**` to `http://localhost:5000`
  - Add `"proxyConfig": "src/proxy.conf.json"` to `angular.json` serve options
  - Create `src/environments/environment.ts` and `environment.production.ts` with `apiBaseUrl` and `signalrHubUrl`
  - _Requirements: 1.1, 1.3, 1.4_

- [x] 2. Implement CSS token design system and Angular Material theme
  - Write `src/styles.scss` with `:root` block defining all CSS custom properties: `--color-surface`, `--color-surface-raised`, `--color-border`, `--color-accent`, `--color-accent-hover`, `--color-text-primary`, `--color-text-muted`, `--radius-card`, `--shadow-card`
  - Add `[data-theme="dark"]` overrides block
  - Import Google Fonts: Sora, DM Sans, JetBrains Mono
  - Create `src/app/_theme.scss` using `mat.define-theme` with indigo primary palette, Sora brand-family, DM Sans plain-family
  - Include theme in `styles.scss` via `@include mat.all-component-themes($portal-theme)`
  - _Requirements: 1.1, 1.2, 1.3_

- [x] 3. Configure `app.config.ts` and `app.routes.ts`
  - Write `app.config.ts` with `provideRouter(appRoutes, withComponentInputBinding())`, `provideHttpClient(withInterceptors([authInterceptor, errorInterceptor]))`, `provideAnimationsAsync()`, `importProvidersFrom(MatSnackBarModule)`
  - Write `app.routes.ts` with lazy routes for `/auth/**`, `/seeker/**`, `/recruiter/**`, `/admin/**`, `/403`, and `**` (404)
  - Write minimal `AppComponent` with only `<router-outlet>`
  - _Requirements: 1.4, 20.3_


- [x] 4. Define all TypeScript data model interfaces
  - Create `src/app/core/models/auth.models.ts` — `LoginRequest`, `RegisterRequest`, `TokenResponse`, `DecodedToken`, `UserRole`
  - Create `src/app/core/models/job.models.ts` — `Job`, `JobType`, `ModerationStatus`, `JobSearchRequest`, `PagedResult<T>`
  - Create `src/app/core/models/application.models.ts` — `Application`, `ApplicationStatus`, `StatusHistoryEntry`, `CreateApplicationRequest`
  - Create `src/app/core/models/resume.models.ts` — `Resume`, `ResumeTemplate`, `EducationEntry`, `ExperienceEntry`, `SkillEntry`, `SkillLevel`, `ProjectEntry`
  - Create `src/app/core/models/payment.models.ts` — `WalletBalance`, `PurchaseRequest`, `PurchaseResponse`, `Transaction`
  - Create `src/app/core/models/notification.models.ts` — `Notification`, `NotificationType`
  - Create `src/app/core/models/admin.models.ts` — `AdminUser`, `AuditLog`, `RevenueReportItem`
  - Export all from `src/app/core/models/index.ts`
  - _Requirements: 19.1, 19.2, 19.3_

- [x] 5. Implement core services
  - [x] 5.1 Implement `StorageService`
    - Create `src/app/core/services/storage.service.ts`
    - Implement `getAccessToken()`, `getRefreshToken()`, `setTokens(access, refresh)`, `clearTokens()` using `localStorage`
    - _Requirements: 3.1, 3.3_

  - [x] 5.2 Implement `AuthService`
    - Create `src/app/core/services/auth.service.ts`
    - Declare `currentUser = signal<DecodedToken | null>(null)`
    - Implement `login()`, `register()`, `logout()`, `refreshToken()`, `forgotPassword()`, `resetPassword()`
    - Implement `private decodeToken(token: string): DecodedToken` using `atob` on the JWT payload segment
    - Call `loadFromStorage()` in constructor to rehydrate signal from stored token
    - _Requirements: 2.2, 2.4, 2.7, 2.8, 3.4, 3.6_

  - [ ]* 5.3 Write unit tests for `AuthService`
    - Test `currentUser` signal is null on init when no token in storage
    - Test `currentUser` signal is populated after `login()` resolves
    - Test `currentUser` signal is null after `logout()` resolves
    - _Requirements: 3.4_

  - [x] 5.4 Implement `ToastService`
    - Create `src/app/core/services/toast.service.ts`
    - Inject `MatSnackBar` and implement `success()`, `error()`, `warning()`, `info()` with 4-second duration and top-right position
    - _Requirements: 18.8_

  - [x] 5.5 Implement `SignalRService`
    - Create `src/app/core/services/signalr.service.ts`
    - Declare `notifications = signal<Notification[]>([])` and `unreadCount = signal<number>(0)`
    - Implement `connect(token)`, `disconnect()`, `markAllRead()`
    - Implement `private buildConnection(token)` using `HubConnectionBuilder` with JWT query param
    - Implement `private scheduleReconnect(attempt)` with `Math.min(1000 * Math.pow(2, attempt), 30_000)` delay
    - _Requirements: 17.1, 17.2, 17.5, 17.6, 17.7_

  - [ ]* 5.6 Write property test for SignalR reconnection backoff (Property 13)
    - **Property 13: SignalR reconnection delay follows exponential backoff capped at 30 seconds**
    - **Validates: Requirements 17.7**


- [x] 6. Implement HTTP interceptors and route guard
  - [x] 6.1 Implement `authInterceptor`
    - Create `src/app/core/interceptors/auth.interceptor.ts` as a functional `HttpInterceptorFn`
    - Attach `Authorization: Bearer <token>` header to all requests targeting the gateway base URL
    - On `401` response: call `AuthService.refreshToken()`, update `StorageService`, retry original request once
    - On refresh failure: call `StorageService.clearTokens()`, navigate to `/auth/login`
    - _Requirements: 3.1, 3.2, 3.3_

  - [ ]* 6.2 Write property test for auth interceptor token attachment (Property 6)
    - **Property 6: Auth interceptor attaches Bearer token to all gateway requests**
    - **Validates: Requirements 3.1**

  - [x] 6.3 Implement `errorInterceptor`
    - Create `src/app/core/interceptors/error.interceptor.ts` as a functional `HttpInterceptorFn`
    - Catch non-401 HTTP errors and call `ToastService.error()` with message from response body or generic fallback
    - Handle 402 by emitting a specific "Insufficient Points" event/toast
    - Handle 403 by navigating to `/403`
    - _Requirements: 3.2_

  - [x] 6.4 Implement `roleGuard`
    - Create `src/app/core/guards/role.guard.ts` as a functional factory `roleGuard(requiredRole: UserRole): CanActivateFn`
    - Read `AuthService.currentUser()` signal; if null → navigate to `/auth/login` with `returnUrl`; if wrong role → navigate to `/403`
    - _Requirements: 1.5, 1.6, 3.5_

  - [ ]* 6.5 Write property test for roleGuard (Property 1)
    - **Property 1: AuthGuard blocks unauthenticated and wrong-role users**
    - **Validates: Requirements 1.5, 3.5**


- [x] 7. Implement shared pipes
  - [x] 7.1 Implement `TimeAgoPipe`
    - Create `src/app/shared/pipes/time-ago.pipe.ts` as a standalone pipe
    - Transform ISO 8601 string to relative string: "just now", "X minutes ago", "X hours ago", "X days ago"
    - _Requirements: 18.5_

  - [ ]* 7.2 Write property test for `TimeAgoPipe` (Property 15)
    - **Property 15: TimeAgoPipe returns a non-empty relative string for any past date**
    - **Validates: Requirements 18.5**

  - [x] 7.3 Implement `PointsFormatPipe`
    - Create `src/app/shared/pipes/points-format.pipe.ts` as a standalone pipe
    - Transform numeric value to `"<N> pts"` string
    - _Requirements: 18.6_

  - [ ]* 7.4 Write property test for `PointsFormatPipe` (Property 16)
    - **Property 16: PointsFormatPipe output contains the numeric value and "pts"**
    - **Validates: Requirements 18.6**

  - [x] 7.5 Implement `InitialsPipe`
    - Create `src/app/shared/pipes/initials.pipe.ts` as a standalone pipe
    - Split name on whitespace, take first char of first and last word, uppercase, max 2 chars
    - _Requirements: 18.7_

  - [ ]* 7.6 Write property test for `InitialsPipe` (Property 17)
    - **Property 17: InitialsPipe returns at most two uppercase characters**
    - **Validates: Requirements 18.7**

- [x] 8. Implement shared components
  - [x] 8.1 Implement `StatusBadgeComponent`
    - Create `src/app/shared/components/status-badge/status-badge.component.ts` as standalone
    - Accept `@Input() status: string`; map to `{ label, colorClass }` for all known statuses
    - _Requirements: 6.2, 18.1_

  - [ ]* 8.2 Write property test for `StatusBadgeComponent` (Property 14)
    - **Property 14: StatusBadge renders a non-empty label for all known status values**
    - **Validates: Requirements 18.1**

  - [x] 8.3 Implement `FileUploaderComponent`
    - Create `src/app/shared/components/file-uploader/file-uploader.component.ts` as standalone
    - Accept `@Input() accept: string` and `@Input() maxSizeMb: number`
    - Emit `@Output() fileSelected = new EventEmitter<File>()`
    - Implement drag-and-drop zone with `dragover`/`drop` event handlers and click-to-browse fallback
    - _Requirements: 18.2_

  - [x] 8.4 Implement `EmptyStateComponent`
    - Create `src/app/shared/components/empty-state/empty-state.component.ts` as standalone
    - Accept `@Input() title`, `message`, optional `actionLabel`, `actionRoute`
    - _Requirements: 18.3_

  - [x] 8.5 Implement `PageHeaderComponent`
    - Create `src/app/shared/components/page-header/page-header.component.ts` as standalone
    - Accept `@Input() title`, optional `subtitle`, optional `breadcrumbs: Breadcrumb[]`
    - _Requirements: 18.4_

- [x] 9. Checkpoint — Ensure all core infrastructure and shared components compile
  - Ensure all tests pass, ask the user if questions arise.


- [x] 10. Implement layout components
  - [x] 10.1 Implement `AuthLayoutComponent`
    - Create `src/app/layout/auth-layout/auth-layout.component.ts` as standalone
    - Two-panel layout: branded illustration left panel, `<router-outlet>` right panel
    - _Requirements: 2.1_

  - [x] 10.2 Implement `SidebarComponent`
    - Create `src/app/layout/sidebar/sidebar.component.ts` as standalone
    - Accept `@Input() role: UserRole` to render role-specific nav links
    - Use `routerLinkActive` for active state; collapsible on mobile via toggle signal
    - _Requirements: 4.1, 9.1, 13.1_

  - [x] 10.3 Implement `TopbarComponent`
    - Create `src/app/layout/topbar/topbar.component.ts` as standalone
    - Render user avatar/initials (via `InitialsPipe`), notification bell with `SignalRService.unreadCount` badge, logout button
    - _Requirements: 4.2, 17.3_

  - [x] 10.4 Implement `NotificationDrawerComponent`
    - Create `src/app/layout/notification-drawer/notification-drawer.component.ts` as standalone
    - Slide-over panel using Angular CDK Overlay or `MatSidenav`
    - Render `SignalRService.notifications` signal list with message, type icon, `TimeAgoPipe` timestamp, read/unread state
    - Implement "Mark all as read" button calling `SignalRService.markAllRead()`
    - _Requirements: 17.3, 17.4, 17.5_

  - [x] 10.5 Implement `AppShellComponent`
    - Create `src/app/layout/app-shell/app-shell.component.ts` as standalone
    - Compose `SidebarComponent`, `TopbarComponent`, `NotificationDrawerComponent`, and `<router-outlet>`
    - Accept `@Input() role: UserRole` and pass to sidebar
    - Connect `TopbarComponent` notification bell click to open `NotificationDrawerComponent`
    - _Requirements: 4.1, 4.2, 9.1, 13.1_

- [x] 11. Implement API service layer
  - [x] 11.1 Implement `AuthApiService`
    - Create `src/app/core/api/auth-api.service.ts`
    - Methods: `login()`, `register()`, `logout()`, `refreshToken()`, `forgotPassword()`, `resetPassword()`
    - All methods call the corresponding `POST /gateway/auth/*` endpoints via `HttpClient`
    - _Requirements: 2.2, 2.4, 2.7, 2.8, 3.2, 3.6_

  - [x] 11.2 Implement `JobApiService`
    - Create `src/app/core/api/job-api.service.ts`
    - Methods: `search(params: JobSearchRequest)`, `getById(id)`, `getByCompany(companyId)`, `create(payload)`, `update(id, payload)`
    - _Requirements: 5.1, 5.4, 5.6, 10.1, 10.2, 10.3, 10.4_

  - [x] 11.3 Implement `ApplicationApiService`
    - Create `src/app/core/api/application-api.service.ts`
    - Methods: `getMy()`, `getById(id)`, `getByJob(jobId)`, `create(payload)`, `updateStatus(id, status)`, `withdraw(id)`
    - _Requirements: 4.3, 6.1, 6.4, 6.5, 11.1, 11.3_

  - [x] 11.4 Implement `ResumeApiService`
    - Create `src/app/core/api/resume-api.service.ts`
    - Methods: `getMy()`, `getById(id)`, `create(payload)`, `update(id, payload)`, `downloadPdf(id)`, `view(id)`
    - _Requirements: 7.8, 7.9, 8.1, 8.2, 8.3, 11.6_

  - [x] 11.5 Implement `PaymentApiService`
    - Create `src/app/core/api/payment-api.service.ts`
    - Methods: `getBalance()`, `purchase(payload)`, `getTransactions()`
    - _Requirements: 9.2, 12.1, 12.3, 12.6_

  - [x] 11.6 Implement `AdminApiService`
    - Create `src/app/core/api/admin-api.service.ts`
    - Methods: `getUsers()`, `updateUserRole(id, role)`, `deleteUser(id)`, `getModerationQueue()`, `approveJob(id)`, `flagJob(id)`, `getRevenue()`, `getTransactions()`, `getAuditLogs(page, limit)`
    - _Requirements: 13.2, 13.4, 14.1, 14.3, 14.4, 15.1, 15.2, 15.3, 16.1, 16.2_


- [x] 12. Implement auth feature pages
  - [x] 12.1 Implement `LoginComponent`
    - Create `src/app/features/auth/login/login.component.ts` as standalone with `OnPush`
    - Reactive form with `email` and `password` controls, `updateOn: 'blur'`
    - `loading = signal(false)`; disable submit button when `loading()` is true
    - On success: store tokens, navigate to role dashboard; handle 401 and 423 inline errors
    - _Requirements: 2.4, 2.5, 2.6, 2.10, 2.11_

  - [ ]* 12.2 Write property test for loading state disables submit (Property 5)
    - **Property 5: Loading state disables the submit button**
    - **Validates: Requirements 2.10**

  - [x] 12.3 Implement `RegisterComponent`
    - Create `src/app/features/auth/register/register.component.ts` as standalone with `OnPush`
    - Reactive form with `email`, `password` (custom validator), `role` (radio/select)
    - Handle 409 inline error; on success show verification message
    - _Requirements: 2.2, 2.3, 2.10, 2.11_

  - [ ]* 12.4 Write property test for password validator (Property 3)
    - **Property 3: Password validator rejects non-compliant passwords**
    - **Validates: Requirements 2.11**

  - [x] 12.5 Implement `ForgotPasswordComponent`
    - Create `src/app/features/auth/forgot-password/forgot-password.component.ts` as standalone with `OnPush`
    - Single email field form; always show same confirmation message regardless of API result
    - _Requirements: 2.7, 2.10_

  - [ ]* 12.6 Write property test for forgot-password response uniformity (Property 4)
    - **Property 4: Forgot-password response is identical regardless of email existence**
    - **Validates: Requirements 2.7**

  - [x] 12.7 Implement `ResetPasswordComponent`
    - Create `src/app/features/auth/reset-password/reset-password.component.ts` as standalone with `OnPush`
    - Read `token` from query param; new password form; on success navigate to `/auth/login` with toast; handle 400 inline
    - _Requirements: 2.8, 2.9, 2.10_

  - [x] 12.8 Create `auth.routes.ts` and wire `AuthLayoutComponent`
    - Define routes for `login`, `register`, `forgot-password`, `reset-password` under `AuthLayoutComponent`
    - Add auth redirect guard: if `currentUser()` is not null, redirect to role dashboard
    - _Requirements: 1.6_

  - [ ]* 12.9 Write property test for authenticated redirect from auth routes (Property 2)
    - **Property 2: Authenticated users are redirected away from auth routes**
    - **Validates: Requirements 1.6**

- [x] 13. Checkpoint — Ensure auth feature compiles and all auth tests pass
  - Ensure all tests pass, ask the user if questions arise.


- [x] 14. Implement JobSeeker feature
  - [x] 14.1 Implement `SeekerDashboardComponent`
    - Create `src/app/features/seeker/dashboard/seeker-dashboard.component.ts` as standalone with `OnPush`
    - Call `ApplicationApiService.getMy()` on init; display summary cards (total, by status), 3 most recent applications with `StatusBadge` and `TimeAgoPipe`, Quick Actions buttons
    - Show skeleton loading state while API call is in progress
    - _Requirements: 4.3, 4.4, 4.5, 20.4_

  - [x] 14.2 Implement `JobSearchComponent`
    - Create `src/app/features/seeker/job-search/job-search.component.ts` as standalone with `OnPush`
    - Filter controls for `q`, `location`, `jobType`, `salaryMin`, `salaryMax`; debounce 400ms using `rxjs/operators`
    - Paginator calling `JobApiService.search()` with updated `page`
    - Show `EmptyStateComponent` when results are empty
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5_

  - [x] 14.3 Implement `JobDetailComponent`
    - Create `src/app/features/seeker/job-detail/job-detail.component.ts` as standalone with `OnPush`
    - Call `JobApiService.getById(id)` on init; display full job info
    - "Apply Now" button opens `MatDialog` with cover letter textarea (max 2000 chars) and submit button
    - On apply: call `ApplicationApiService.create()`; handle 409 inline; replace button with "Applied"
    - _Requirements: 5.6, 5.7, 5.8, 5.9_

  - [ ]* 14.4 Write property test for cover letter length validation (Property 8)
    - **Property 8: Cover letter length validation**
    - **Validates: Requirements 5.7**

  - [x] 14.5 Implement `ApplicationsListComponent`
    - Create `src/app/features/seeker/applications-list/applications-list.component.ts` as standalone with `OnPush`
    - Call `ApplicationApiService.getMy()` on init; sortable table with `StatusBadge`
    - Client-side status filter dropdown; show `EmptyStateComponent` when empty
    - _Requirements: 6.1, 6.2, 6.3, 6.6_

  - [ ]* 14.6 Write property test for client-side status filter (Property 9)
    - **Property 9: Client-side status filter shows only matching applications**
    - **Validates: Requirements 6.3**

  - [x] 14.7 Implement `ApplicationDetailComponent`
    - Create `src/app/features/seeker/application-detail/application-detail.component.ts` as standalone with `OnPush`
    - Call `ApplicationApiService.getById(id)`; display cover letter and status history timeline
    - "Withdraw" button (only for `Submitted` status): show confirm dialog, call `ApplicationApiService.withdraw(id)`
    - _Requirements: 6.4, 6.5_

  - [x] 14.8 Implement `ResumeBuilderComponent` (5-step stepper)
    - Create `src/app/features/seeker/resume-builder/resume-builder.component.ts` as standalone with `OnPush`
    - Use `MatStepper` with 5 steps: Basics, Education, Experience, Skills & Projects, Preview & Save
    - Step 1: Title (required), Summary (ngx-quill, required), Template selection (4 visual cards)
    - Step 2: Dynamic `FormArray` for education entries with add/edit/remove; required fields enforced
    - Step 3: Dynamic `FormArray` for experience entries with ngx-quill description; required fields enforced
    - Step 4: Dynamic `FormArray` for skills (name + level) and projects (name, description, URL)
    - Step 5: Read-only preview rendered with selected template styling; "Save Resume" button
    - On save: call `ResumeApiService.create()` or `update(id)` depending on route param; navigate to `/seeker/resumes`
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9, 7.10_

  - [ ]* 14.9 Write property test for stepper validation (Property 10)
    - **Property 10: Resume stepper prevents advancing with invalid required fields**
    - **Validates: Requirements 7.11**

  - [x] 14.10 Implement `ResumeListComponent`
    - Create `src/app/features/seeker/resume-list/resume-list.component.ts` as standalone with `OnPush`
    - Call `ResumeApiService.getMy()`; display resume cards with title, template, last updated, Edit/Download PDF/Delete actions
    - Download PDF: call `ResumeApiService.downloadPdf(id)`, trigger blob download as `<title>.pdf`
    - Show `EmptyStateComponent` with "Create Your First Resume" button when empty
    - _Requirements: 8.1, 8.2, 8.3, 8.4_

  - [x] 14.11 Create `seeker.routes.ts` and wire `AppShellComponent`
    - Define all seeker routes under `AppShellComponent` with `role: 'JobSeeker'`
    - _Requirements: 4.1_

- [x] 15. Checkpoint — Ensure JobSeeker feature compiles and all seeker tests pass
  - Ensure all tests pass, ask the user if questions arise.


- [x] 16. Implement Recruiter feature
  - [x] 16.1 Implement `RecruiterDashboardComponent`
    - Create `src/app/features/recruiter/dashboard/recruiter-dashboard.component.ts` as standalone with `OnPush`
    - Call `PaymentApiService.getBalance()` and `JobApiService.getByCompany()`; display wallet balance with `PointsFormatPipe`, summary cards, 3 most recent jobs
    - Show skeleton loading state while API calls are in progress
    - _Requirements: 9.2, 9.3, 9.4, 20.4_

  - [x] 16.2 Implement `JobListComponent` (Recruiter)
    - Create `src/app/features/recruiter/job-list/job-list.component.ts` as standalone with `OnPush`
    - Call `JobApiService.getByCompany()`; table with Title, `StatusBadge`, Applications, Posted Date, Edit/View Pipeline actions
    - _Requirements: 10.1, 10.5_

  - [x] 16.3 Implement `JobFormComponent`
    - Create `src/app/features/recruiter/job-form/job-form.component.ts` as standalone with `OnPush`
    - Reactive form: Title (required), Description (ngx-quill, required), Location (required), Job Type (required), Salary Min/Max, Company ID (pre-filled)
    - On new: call `JobApiService.create()`; on edit: pre-populate from `JobApiService.getById()` then call `update()`
    - Display field-level validation; prevent submission when invalid
    - _Requirements: 10.2, 10.3, 10.4, 10.6_

  - [x] 16.4 Implement `KanbanPipelineComponent`
    - Create `src/app/features/recruiter/kanban-pipeline/kanban-pipeline.component.ts` as standalone with `OnPush`
    - Call `ApplicationApiService.getByJob(jobId)`; render CDK `cdkDropList` columns for Submitted, Reviewed, Shortlisted, Rejected
    - Each card: applicant initials avatar (`InitialsPipe`), application date, "View Profile" button
    - On drag-drop: call `ApplicationApiService.updateStatus(id, newStatus)`; on error revert card and show error toast
    - _Requirements: 11.1, 11.2, 11.3, 11.4_

  - [x] 16.5 Implement `CandidateProfileComponent`
    - Create `src/app/features/recruiter/candidate-profile/candidate-profile.component.ts` as standalone with `OnPush`
    - Call `ApplicationApiService.getById(id)`; display application detail
    - "View Resume" button: call `ResumeApiService.view(resumeId)`; handle 402 with insufficient-points dialog linking to wallet
    - _Requirements: 11.5, 11.6, 11.7_

  - [x] 16.6 Implement `WalletComponent`
    - Create `src/app/features/recruiter/wallet/wallet.component.ts` as standalone with `OnPush`
    - Call `PaymentApiService.getBalance()`; display balance with `PointsFormatPipe`
    - Top-up form: INR amount input (min 100); on submit call `PaymentApiService.purchase({ amountInPaise: amount * 100 })`
    - Open Razorpay checkout widget with returned `orderId`; on success refresh balance; on dismiss show info toast
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5_

  - [ ]* 16.7 Write property test for amountInPaise calculation (Property 11)
    - **Property 11: amountInPaise equals INR amount multiplied by 100**
    - **Validates: Requirements 12.3**

  - [x] 16.8 Implement `TransactionsComponent`
    - Create `src/app/features/recruiter/transactions/transactions.component.ts` as standalone with `OnPush`
    - Call `PaymentApiService.getTransactions()`; paginated table with Date, Type (Credit green / Debit red), Points (`PointsFormatPipe`), Description
    - _Requirements: 12.6, 12.7_

  - [x] 16.9 Create `recruiter.routes.ts` and wire `AppShellComponent`
    - Define all recruiter routes under `AppShellComponent` with `role: 'Recruiter'`
    - _Requirements: 9.1_

- [x] 17. Checkpoint — Ensure Recruiter feature compiles and all recruiter tests pass
  - Ensure all tests pass, ask the user if questions arise.


- [x] 18. Implement Admin feature
  - [x] 18.1 Implement `AdminDashboardComponent`
    - Create `src/app/features/admin/dashboard/admin-dashboard.component.ts` as standalone with `OnPush`
    - Call `AdminApiService.getRevenue()` and `AdminApiService.getAuditLogs(1, 5)`
    - Render ngx-charts `<ngx-charts-line-chart>` for revenue by day; display metric cards (total users, jobs, applications, revenue); display 5 most recent audit log entries
    - _Requirements: 13.2, 13.3, 13.4_

  - [x] 18.2 Implement `UserManagementComponent`
    - Create `src/app/features/admin/user-management/user-management.component.ts` as standalone with `OnPush`
    - Call `AdminApiService.getUsers()`; paginated table with Email, Role, Email Verified, Status, Registered Date
    - Client-side email search filter; role dropdown calling `AdminApiService.updateUserRole()`; Delete button with confirm dialog calling `AdminApiService.deleteUser()`
    - _Requirements: 14.1, 14.2, 14.3, 14.4, 14.5_

  - [x] 18.3 Implement `JobModerationComponent`
    - Create `src/app/features/admin/job-moderation/job-moderation.component.ts` as standalone with `OnPush`
    - Call `AdminApiService.getModerationQueue()`; table with Title, Company, Posted By, Posted Date, Approve/Flag actions
    - Approve: call `AdminApiService.approveJob(id)`, update `StatusBadge` in table; Flag: confirm dialog then `AdminApiService.flagJob(id)`
    - Show `EmptyStateComponent` when queue is empty
    - _Requirements: 15.1, 15.2, 15.3, 15.4_

  - [x] 18.4 Implement `RevenueReportsComponent`
    - Create `src/app/features/admin/revenue-reports/revenue-reports.component.ts` as standalone with `OnPush`
    - Call `AdminApiService.getRevenue()` and `AdminApiService.getTransactions()`
    - Render ngx-charts `<ngx-charts-bar-vertical>` for revenue by day; paginated transactions table with Date, Recruiter Email, Type, Points, Amount (INR)
    - Date range picker (`MatDatepicker`) passing `from`/`to` query params to API calls
    - _Requirements: 16.1, 16.2, 16.3_

  - [x] 18.5 Create `admin.routes.ts` and wire `AppShellComponent`
    - Define all admin routes under `AppShellComponent` with `role: 'Admin'`
    - _Requirements: 13.1_

- [x] 19. Implement error pages
  - [x] 19.1 Implement `ForbiddenComponent`
    - Create `src/app/features/errors/forbidden.component.ts` as standalone
    - Display 403 message with link to role-appropriate dashboard (read from `AuthService.currentUser()`)
    - _Requirements: 20.7_

  - [x] 19.2 Implement `NotFoundComponent`
    - Create `src/app/features/errors/not-found.component.ts` as standalone
    - Display 404 message with link to role-appropriate dashboard
    - _Requirements: 20.6_

- [x] 20. Checkpoint — Ensure Admin feature and error pages compile and all admin tests pass
  - Ensure all tests pass, ask the user if questions arise.


- [x] 21. Implement property-based tests for remaining correctness properties
  - [x] 21.1 Write property test for `currentUser` signal state (Property 7)
    - Create `src/app/core/services/auth.service.spec.ts`
    - **Property 7: currentUser signal reflects authentication state**
    - Use fast-check to generate sequences of login/logout operations and verify signal state
    - **Validates: Requirements 3.4**

  - [x] 21.2 Write property test for SignalR notification count (Property 12)
    - Create `src/app/core/services/signalr.service.spec.ts`
    - **Property 12: Receiving a notification increments the unread count**
    - Use fast-check to generate arbitrary initial counts and notification payloads
    - **Validates: Requirements 17.2**

  - [x] 21.3 Write property test for API round-trip serialization (Property 18)
    - Create `src/app/core/models/serialization.spec.ts`
    - **Property 18: API data round-trip serialization**
    - Use fast-check arbitraries to generate valid `Job`, `Application`, `Resume`, `Transaction`, `Notification`, `AdminUser` objects
    - Verify `JSON.parse(JSON.stringify(obj))` deep-equals original
    - **Validates: Requirements 19.4**

  - [x] 21.4 Write property test for null/missing field handling (Property 19)
    - Create `src/app/core/models/null-safety.spec.ts`
    - **Property 19: Null and missing fields are handled gracefully**
    - Use fast-check to generate API response objects with randomly nulled optional fields
    - Verify accessing optional fields via `?.` does not throw
    - **Validates: Requirements 19.5**

- [x] 22. Wire SignalR into login/logout flow
  - In `AuthService.login()`: after storing tokens, call `SignalRService.connect(accessToken)`
  - In `AuthService.logout()`: before clearing tokens, call `SignalRService.disconnect()`
  - Ensure `TopbarComponent` reads `SignalRService.unreadCount` signal for badge display
  - _Requirements: 17.1, 17.6_

- [x] 23. Final checkpoint — Full integration and all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation at each major phase boundary
- Property tests use fast-check with minimum 100 iterations per property
- All feature components use `OnPush` change detection and Angular Signals
- Tag format for property tests: `// Feature: job-portal-angular-frontend, Property N: <property_text>`
