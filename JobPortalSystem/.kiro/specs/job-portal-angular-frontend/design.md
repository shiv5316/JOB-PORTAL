# Design Document: Job Portal Angular Frontend

## Overview

The Job Portal Angular Frontend is a single-page application (SPA) built with Angular 17+ standalone components. It communicates exclusively with the Ocelot API Gateway at `http://localhost:5000` and serves three user roles — JobSeeker, Recruiter, and Admin — each with a dedicated lazy-loaded feature area and layout shell.

The application follows a modern SaaS design aesthetic (Linear/Vercel/Notion style) using Angular Material (MDC), Tailwind CSS, and a custom CSS token design system. State is managed via Angular Signals with OnPush change detection throughout. Real-time notifications are delivered via `@microsoft/signalr`.

### Key Design Goals

- Role-based lazy-loaded routing with functional guards
- Signal-first state management (no BehaviorSubject for local/shared state)
- Strict OnPush change detection on all feature components
- CSS custom property token system bridging Tailwind and Angular Material
- Functional HTTP interceptors for auth and error handling
- Property-based correctness for serialization, validation, and pipe transforms

---

## Architecture

### High-Level Architecture

```mermaid
graph TD
    Browser["Browser (Angular SPA)"]
    Gateway["Ocelot API Gateway\nhttp://localhost:5000"]
    SignalR["SignalR Hub\n/hubs/notifications"]
    Razorpay["Razorpay JS SDK"]

    Browser -->|HTTP + JWT Bearer| Gateway
    Browser -->|WebSocket + JWT| SignalR
    Browser -->|Checkout Widget| Razorpay
    Gateway -->|Microservices| MS["Auth / Job / Application\nResume / Payment / Admin"]
```

### Angular Application Architecture

```mermaid
graph TD
    AppComponent["AppComponent (root)"]
    AppConfig["app.config.ts\n(provideRouter, provideHttpClient,\nprovideAnimations, Material theme)"]
    AppRoutes["app.routes.ts\n(lazy-loaded route groups)"]

    AppComponent --> AuthLayout["AuthLayout\n(/auth/**)"]
    AppComponent --> SeekerShell["AppShell (Seeker)\n(/seeker/**)"]
    AppComponent --> RecruiterShell["AppShell (Recruiter)\n(/recruiter/**)"]
    AppComponent --> AdminShell["AppShell (Admin)\n(/admin/**)"]

    SeekerShell --> Sidebar
    SeekerShell --> Topbar
    SeekerShell --> RouterOutlet["<router-outlet>"]
```

### Module / Feature Boundaries

```
src/app/
├── app.component.ts          # Root component (minimal, just router-outlet)
├── app.config.ts             # Application providers
├── app.routes.ts             # Top-level lazy routes
│
├── core/                     # Singleton services, interceptors, guards
│   ├── services/
│   │   ├── auth.service.ts
│   │   ├── signalr.service.ts
│   │   ├── toast.service.ts
│   │   └── storage.service.ts
│   ├── interceptors/
│   │   ├── auth.interceptor.ts
│   │   └── error.interceptor.ts
│   └── guards/
│       └── role.guard.ts
│
├── shared/                   # Reusable components, pipes, directives
│   ├── components/
│   │   ├── status-badge/
│   │   ├── file-uploader/
│   │   ├── empty-state/
│   │   └── page-header/
│   └── pipes/
│       ├── time-ago.pipe.ts
│       ├── points-format.pipe.ts
│       └── initials.pipe.ts
│
├── layout/                   # Shell components
│   ├── app-shell/
│   ├── sidebar/
│   ├── topbar/
│   ├── notification-drawer/
│   └── auth-layout/
│
└── features/
    ├── auth/                 # /auth/**
    ├── seeker/               # /seeker/**
    ├── recruiter/            # /recruiter/**
    └── admin/                # /admin/**
```

---

## Components and Interfaces

### Bootstrap: `app.config.ts`

```typescript
export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(appRoutes, withComponentInputBinding()),
    provideHttpClient(
      withInterceptors([authInterceptor, errorInterceptor])
    ),
    provideAnimationsAsync(),
    importProvidersFrom(MatSnackBarModule),
    // Angular Material MDC theme via custom palette
  ]
};
```

### Top-Level Routes: `app.routes.ts`

```typescript
export const appRoutes: Routes = [
  { path: '', redirectTo: '/auth/login', pathMatch: 'full' },
  {
    path: 'auth',
    loadChildren: () => import('./features/auth/auth.routes').then(m => m.authRoutes)
  },
  {
    path: 'seeker',
    canActivate: [roleGuard('JobSeeker')],
    loadChildren: () => import('./features/seeker/seeker.routes').then(m => m.seekerRoutes)
  },
  {
    path: 'recruiter',
    canActivate: [roleGuard('Recruiter')],
    loadChildren: () => import('./features/recruiter/recruiter.routes').then(m => m.recruiterRoutes)
  },
  {
    path: 'admin',
    canActivate: [roleGuard('Admin')],
    loadChildren: () => import('./features/admin/admin.routes').then(m => m.adminRoutes)
  },
  { path: '403', loadComponent: () => import('./features/errors/forbidden.component') },
  { path: '**', loadComponent: () => import('./features/errors/not-found.component') }
];
```

### Core Services

#### `AuthService`

```typescript
@Injectable({ providedIn: 'root' })
export class AuthService {
  // Signals
  currentUser = signal<DecodedToken | null>(null);

  login(credentials: LoginRequest): Observable<void>
  register(payload: RegisterRequest): Observable<void>
  logout(): Observable<void>
  refreshToken(): Observable<TokenResponse>
  forgotPassword(email: string): Observable<void>
  resetPassword(payload: ResetPasswordRequest): Observable<void>
  private decodeToken(token: string): DecodedToken
  private loadFromStorage(): void  // called on init
}
```

#### `SignalRService`

```typescript
@Injectable({ providedIn: 'root' })
export class SignalRService {
  notifications = signal<Notification[]>([]);
  unreadCount = signal<number>(0);

  connect(token: string): Promise<void>
  disconnect(): Promise<void>
  markAllRead(): void
  private buildConnection(token: string): HubConnection
  private scheduleReconnect(attempt: number): void  // exponential backoff
}
```

#### `ToastService`

```typescript
@Injectable({ providedIn: 'root' })
export class ToastService {
  success(message: string): void
  error(message: string): void
  warning(message: string): void
  info(message: string): void
}
```

#### `StorageService`

```typescript
@Injectable({ providedIn: 'root' })
export class StorageService {
  getAccessToken(): string | null
  getRefreshToken(): string | null
  setTokens(access: string, refresh: string): void
  clearTokens(): void
}
```

### HTTP Interceptors

#### `authInterceptor` (functional)

Attaches `Authorization: Bearer <token>` to all requests targeting the gateway. On `401`, calls refresh endpoint, updates storage, and retries the original request once. On refresh failure, clears storage and redirects to `/auth/login`.

```typescript
export const authInterceptor: HttpInterceptorFn = (req, next) => { ... };
```

#### `errorInterceptor` (functional)

Catches non-401 HTTP errors and emits a toast notification with the error message extracted from the response body or a generic fallback.

```typescript
export const errorInterceptor: HttpInterceptorFn = (req, next) => { ... };
```

### Route Guard

#### `roleGuard` (functional factory)

```typescript
export function roleGuard(requiredRole: UserRole): CanActivateFn {
  return () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    const user = auth.currentUser();
    if (!user) {
      router.navigate(['/auth/login'], { queryParams: { returnUrl: ... } });
      return false;
    }
    if (user.role !== requiredRole) {
      router.navigate(['/403']);
      return false;
    }
    return true;
  };
}
```

### Layout Components

#### `AppShellComponent`

Wraps all authenticated feature routes. Contains `SidebarComponent`, `TopbarComponent`, `NotificationDrawerComponent`, and a `<router-outlet>`. Accepts a `role` input to configure sidebar links.

#### `SidebarComponent`

Renders role-specific navigation links. Uses `routerLinkActive` for active state. Collapsible on mobile.

#### `TopbarComponent`

Renders user avatar/initials, notification bell with unread badge (from `SignalRService.unreadCount` signal), and logout button.

#### `NotificationDrawerComponent`

Slide-over panel (Angular CDK Overlay or Material Sidenav). Displays `SignalRService.notifications` signal list. Each item shows message, type icon, `TimeAgoPipe` timestamp, and read/unread state.

#### `AuthLayoutComponent`

Two-panel layout: branded illustration left panel, form slot right panel. Used for all `/auth/**` routes.

### Feature Components Summary

#### Auth Feature (`/auth/**`)
- `LoginComponent` — reactive form, inline error display
- `RegisterComponent` — reactive form with role selection
- `ForgotPasswordComponent` — email form
- `ResetPasswordComponent` — new password form with token from query param

#### Seeker Feature (`/seeker/**`)
- `SeekerDashboardComponent` — summary cards, recent applications, quick actions
- `JobSearchComponent` — filter controls, debounced search, paginated results
- `JobDetailComponent` — full job info, apply dialog
- `ApplicationsListComponent` — sortable table, status filter
- `ApplicationDetailComponent` — cover letter, status history
- `ResumeBuilderComponent` — 5-step `MatStepper` with ngx-quill
- `ResumeListComponent` — resume cards with PDF download

#### Recruiter Feature (`/recruiter/**`)
- `RecruiterDashboardComponent` — wallet balance, job/application summary
- `JobListComponent` — jobs table with moderation status
- `JobFormComponent` — post/edit job with ngx-quill description
- `KanbanPipelineComponent` — CDK drag-drop board per job
- `CandidateProfileComponent` — application detail + resume view
- `WalletComponent` — balance display, top-up form, Razorpay integration
- `TransactionsComponent` — paginated transaction table

#### Admin Feature (`/admin/**`)
- `AdminDashboardComponent` — revenue line chart (ngx-charts), metric cards, audit log
- `UserManagementComponent` — paginated user table, role change, delete
- `JobModerationComponent` — moderation queue table, approve/flag actions
- `RevenueReportsComponent` — bar chart, date range picker, transaction table

### Shared Components

#### `StatusBadgeComponent`
```typescript
@Input() status: string;
// Maps status → { label, colorClass }
// Submitted→blue, Reviewed→yellow, Shortlisted→green,
// Rejected→red, Withdrawn→grey, Pending→orange,
// Approved→green, Flagged→red
```

#### `FileUploaderComponent`
```typescript
@Input() accept: string;
@Input() maxSizeMb: number;
@Output() fileSelected = new EventEmitter<File>();
// Drag-and-drop zone + click-to-browse
```

#### `EmptyStateComponent`
```typescript
@Input() title: string;
@Input() message: string;
@Input() actionLabel?: string;
@Input() actionRoute?: string;
```

#### `PageHeaderComponent`
```typescript
@Input() title: string;
@Input() subtitle?: string;
@Input() breadcrumbs?: Breadcrumb[];
```

### Shared Pipes

| Pipe | Input | Output | Example |
|------|-------|--------|---------|
| `TimeAgoPipe` | ISO 8601 string | relative string | `"2 hours ago"` |
| `PointsFormatPipe` | number | formatted string | `"500 pts"` |
| `InitialsPipe` | full name string | 2-char uppercase | `"JD"` |

---

## Data Models

### Auth Models

```typescript
interface LoginRequest {
  email: string;
  password: string;
}

interface RegisterRequest {
  email: string;
  password: string;
  role: 'JobSeeker' | 'Recruiter';
}

interface TokenResponse {
  accessToken: string;
  refreshToken: string;
}

interface DecodedToken {
  userId: string;
  email: string;
  role: UserRole;
  exp: number;
}

type UserRole = 'JobSeeker' | 'Recruiter' | 'Admin';
```

### Job Models

```typescript
interface Job {
  id: string;
  title: string;
  companyId: string;
  companyName: string;
  location: string;
  jobType: JobType;
  salaryMin?: number;
  salaryMax?: number;
  description: string;
  status: ModerationStatus;
  postedAt: string; // ISO 8601
  applicationCount?: number;
}

type JobType = 'FullTime' | 'PartTime' | 'Contract' | 'Remote';
type ModerationStatus = 'Pending' | 'Approved' | 'Flagged';

interface JobSearchRequest {
  q?: string;
  location?: string;
  jobType?: JobType;
  salaryMin?: number;
  salaryMax?: number;
  page?: number;
  pageSize?: number;
}

interface PagedResult<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
}
```

### Application Models

```typescript
interface Application {
  id: string;
  jobId: string;
  jobTitle: string;
  companyName: string;
  applicantId: string;
  applicantName: string;
  coverLetter?: string;
  status: ApplicationStatus;
  appliedAt: string; // ISO 8601
  statusHistory?: StatusHistoryEntry[];
}

type ApplicationStatus = 'Submitted' | 'Reviewed' | 'Shortlisted' | 'Rejected' | 'Withdrawn';

interface StatusHistoryEntry {
  status: ApplicationStatus;
  changedAt: string; // ISO 8601
  note?: string;
}

interface CreateApplicationRequest {
  jobId: string;
  coverLetter?: string;
}
```

### Resume Models

```typescript
interface Resume {
  id: string;
  ownerId: string;
  title: string;
  template: ResumeTemplate;
  summary: string; // HTML from ngx-quill
  education: EducationEntry[];
  experience: ExperienceEntry[];
  skills: SkillEntry[];
  projects: ProjectEntry[];
  updatedAt: string; // ISO 8601
}

type ResumeTemplate = 'Classic' | 'Modern' | 'Minimal' | 'Creative';

interface EducationEntry {
  institution: string;
  degree: string;
  fieldOfStudy?: string;
  startDate: string;
  endDate?: string; // null = "Present"
}

interface ExperienceEntry {
  company: string;
  jobTitle: string;
  description?: string; // HTML from ngx-quill
  startDate: string;
  endDate?: string; // null = "Current Role"
}

interface SkillEntry {
  name: string;
  level: SkillLevel;
}

type SkillLevel = 'Beginner' | 'Intermediate' | 'Expert';

interface ProjectEntry {
  name: string;
  description?: string;
  url?: string;
}
```

### Payment Models

```typescript
interface WalletBalance {
  points: number;
  updatedAt: string;
}

interface PurchaseRequest {
  amountInPaise: number; // integer, amount × 100
}

interface PurchaseResponse {
  orderId: string;
  amountInPaise: number;
  currency: string;
}

interface Transaction {
  id: string;
  type: 'Credit' | 'Debit';
  points: number;
  description: string;
  createdAt: string; // ISO 8601
  recruiterEmail?: string;
}
```

### Notification Models

```typescript
interface Notification {
  id: string;
  message: string;
  type: NotificationType;
  targetUrl?: string;
  isRead: boolean;
  receivedAt: string; // ISO 8601
}

type NotificationType = 'ApplicationUpdate' | 'JobApproved' | 'JobFlagged' | 'PaymentConfirmed' | 'General';
```

### Admin Models

```typescript
interface AdminUser {
  id: string;
  email: string;
  role: UserRole;
  emailVerified: boolean;
  isDeleted: boolean;
  registeredAt: string;
}

interface AuditLog {
  id: string;
  action: string;
  performedBy: string;
  targetId?: string;
  createdAt: string;
}

interface RevenueReportItem {
  date: string; // ISO 8601 date
  revenue: number;
}
```

### Design System Token Model

```typescript
// CSS custom properties defined in styles.scss :root
// --color-surface, --color-border, --color-accent
// --color-text-primary, --color-text-muted
// --radius-card, --shadow-card
// Font families: Sora (headings), DM Sans (body), JetBrains Mono (code)
```

---

## Design System

### CSS Token Architecture

The design system uses CSS custom properties as the single source of truth, consumed by both Tailwind (via `theme.extend`) and Angular Material (via `mat.define-theme`).

```scss
// styles.scss
:root {
  --color-surface: #ffffff;
  --color-surface-raised: #f8f9fa;
  --color-border: #e5e7eb;
  --color-accent: #6366f1;       // Indigo-500
  --color-accent-hover: #4f46e5;
  --color-text-primary: #111827;
  --color-text-muted: #6b7280;
  --radius-card: 12px;
  --shadow-card: 0 1px 3px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.04);
}

[data-theme="dark"] {
  --color-surface: #0f172a;
  --color-surface-raised: #1e293b;
  --color-border: #334155;
  --color-text-primary: #f1f5f9;
  --color-text-muted: #94a3b8;
}
```

### Angular Material MDC Theme

```scss
// _theme.scss
@use '@angular/material' as mat;

$portal-theme: mat.define-theme((
  color: (
    theme-type: light,
    primary: mat.$indigo-palette,
    tertiary: mat.$blue-palette,
  ),
  typography: (
    brand-family: 'Sora',
    plain-family: 'DM Sans',
  ),
  density: (scale: 0)
));
```

---

## Error Handling

### HTTP Error Strategy

| HTTP Status | Handling |
|-------------|----------|
| 400 | Display field-level or inline error from response body |
| 401 | Interceptor attempts token refresh; on failure → `/auth/login` |
| 402 | Show "Insufficient Points" dialog with wallet link |
| 403 | Navigate to `/403` page |
| 404 | Display inline "not found" message or navigate to `/404` |
| 409 | Display inline conflict message (e.g., "already applied", "email taken") |
| 423 | Display lockout message with remaining duration |
| 5xx | Error interceptor shows generic error toast |

### Form Validation Error Display

All reactive forms use `updateOn: 'blur'` for field-level validators. Error messages are displayed below each field using a shared `FieldErrorComponent` that reads `AbstractControl.errors`. The submit button is disabled while the form is invalid or while an API call is in progress (tracked via a `loading` signal).

### SignalR Reconnection

The `SignalRService` implements exponential backoff reconnection:
- Attempt 1: 1s delay
- Attempt 2: 2s delay
- Attempt 3: 4s delay
- Subsequent: capped at 30s

```typescript
private scheduleReconnect(attempt: number): void {
  const delay = Math.min(1000 * Math.pow(2, attempt), 30_000);
  setTimeout(() => this.connect(this.currentToken), delay);
}
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: AuthGuard blocks unauthenticated and wrong-role users

*For any* protected route with a required role and any user state (unauthenticated, or authenticated with a different role), the `roleGuard` should deny route activation and redirect appropriately — to `/auth/login` when unauthenticated, or to `/403` when the role does not match.

**Validates: Requirements 1.5, 3.5**

---

### Property 2: Authenticated users are redirected away from auth routes

*For any* authenticated user with any valid role (`JobSeeker`, `Recruiter`, `Admin`), attempting to navigate to any `/auth/**` route should redirect to that user's role-appropriate dashboard, never rendering the auth page.

**Validates: Requirements 1.6**

---

### Property 3: Password validator rejects non-compliant passwords

*For any* string that does not satisfy all of the following — minimum 8 characters, at least one uppercase letter, at least one digit, at least one special character — the password validator should return a non-null validation error object.

**Validates: Requirements 2.11**

---

### Property 4: Forgot-password response is identical regardless of email existence

*For any* email string (registered or unregistered), the forgot-password form submission should display the same confirmation message, never revealing whether the email exists in the system.

**Validates: Requirements 2.7**

---

### Property 5: Loading state disables the submit button

*For any* auth form component, when the `loading` signal is `true`, the submit button's `disabled` attribute should be `true` and a spinner should be visible.

**Validates: Requirements 2.10**

---

### Property 6: Auth interceptor attaches Bearer token to all gateway requests

*For any* outgoing HTTP request whose URL starts with the gateway base URL (`http://localhost:5000`), when a valid access token is present in storage, the interceptor should attach an `Authorization: Bearer <token>` header to the cloned request.

**Validates: Requirements 3.1**

---

### Property 7: currentUser signal reflects authentication state

*For any* sequence of login and logout operations, the `currentUser` signal should hold the decoded JWT payload immediately after a successful login and be `null` immediately after logout or token-store clearance.

**Validates: Requirements 3.4**

---

### Property 8: Cover letter length validation

*For any* string with length greater than 2000 characters, the cover letter form control validator should return a non-null validation error. *For any* string with length ≤ 2000 characters (including empty), the validator should return `null`.

**Validates: Requirements 5.7**

---

### Property 9: Client-side status filter shows only matching applications

*For any* list of applications and any selected status filter value, the filtered result should contain only applications whose `status` field exactly equals the selected filter value. When the filter is set to "All", all applications should be returned unchanged.

**Validates: Requirements 6.3**

---

### Property 10: Resume stepper prevents advancing with invalid required fields

*For any* stepper step that has required fields, when any required field is empty or invalid, the "Next" button should be disabled and the step should not advance. When all required fields are valid, the button should be enabled.

**Validates: Requirements 7.11**

---

### Property 11: amountInPaise equals INR amount multiplied by 100

*For any* positive integer INR amount entered in the top-up form, the serialized `amountInPaise` value sent to `POST /gateway/payments/wallet/purchase` should equal exactly `amount × 100` as an integer (no floating-point rounding errors).

**Validates: Requirements 12.3**

---

### Property 12: Receiving a notification increments the unread count

*For any* initial unread count N and any incoming notification message from the SignalR hub, after the notification is received the `unreadCount` signal should equal N + 1 and the notification should appear in the `notifications` signal array.

**Validates: Requirements 17.2**

---

### Property 13: SignalR reconnection delay follows exponential backoff capped at 30 seconds

*For any* reconnection attempt number N ≥ 0, the computed delay should equal `min(1000 × 2^N, 30000)` milliseconds. Specifically: attempt 0 → 1000ms, attempt 1 → 2000ms, attempt 2 → 4000ms, attempt 5 → 30000ms (capped).

**Validates: Requirements 17.7**

---

### Property 14: StatusBadge renders a non-empty label for all known status values

*For any* known status string (`Submitted`, `Reviewed`, `Shortlisted`, `Rejected`, `Withdrawn`, `Pending`, `Approved`, `Flagged`), the `StatusBadge` component should render a non-empty label string and a non-empty CSS color class.

**Validates: Requirements 18.1**

---

### Property 15: TimeAgoPipe returns a non-empty relative string for any past date

*For any* valid ISO 8601 date-time string that represents a moment in the past, the `TimeAgoPipe` should return a non-empty string (e.g., "just now", "5 minutes ago", "3 days ago"). The output should never be an empty string or the raw input.

**Validates: Requirements 18.5**

---

### Property 16: PointsFormatPipe output contains the numeric value and "pts"

*For any* non-negative integer points value, the `PointsFormatPipe` should return a string that contains both the numeric value (as a substring) and the text "pts".

**Validates: Requirements 18.6**

---

### Property 17: InitialsPipe returns at most two uppercase characters

*For any* non-empty full name string, the `InitialsPipe` should return a string of length 1 or 2 where every character is an uppercase letter (A–Z).

**Validates: Requirements 18.7**

---

### Property 18: API data round-trip serialization

*For any* valid API response object (Job, Application, Resume, Transaction, Notification, AdminUser), serializing it to JSON and then deserializing back to the TypeScript interface should produce an object that is deeply equal to the original, with no field loss or type coercion.

**Validates: Requirements 19.4**

---

### Property 19: Null and missing fields are handled gracefully (edge case)

*For any* API response object where optional fields are `null` or absent, accessing those fields via optional chaining (`?.`) or default values should not throw a runtime error, and the component should render a defined fallback value.

**Validates: Requirements 19.5**

---

## Testing Strategy

### Dual Testing Approach

The project uses both unit tests and property-based tests as complementary strategies:

- **Unit tests** (Jasmine + Angular TestBed): Verify specific examples, component rendering, integration points, and error conditions.
- **Property-based tests** (fast-check): Verify universal properties across many generated inputs, particularly for pipes, serialization, validation logic, and state transitions.

### Unit Testing Focus Areas

- Auth form validators (specific valid/invalid examples)
- Route guard behavior for each role combination
- HTTP interceptor token attachment and refresh flow
- Component rendering with mock data (status badges, empty states)
- SignalR service connection lifecycle

### Property-Based Testing Configuration

Library: **fast-check** (`npm install --save-dev fast-check`)

Each property test runs a minimum of **100 iterations** (fast-check default is 100).

Tag format for each test:
```
// Feature: job-portal-angular-frontend, Property N: <property_text>
```

Each correctness property defined in the Correctness Properties section MUST be implemented by a single property-based test using fast-check arbitraries.

### Test File Conventions

```
src/app/
├── shared/pipes/
│   ├── time-ago.pipe.spec.ts        # unit + property tests
│   ├── points-format.pipe.spec.ts   # unit + property tests
│   └── initials.pipe.spec.ts        # unit + property tests
├── core/services/
│   ├── auth.service.spec.ts
│   └── signalr.service.spec.ts
└── features/
    └── **/**.component.spec.ts
```

