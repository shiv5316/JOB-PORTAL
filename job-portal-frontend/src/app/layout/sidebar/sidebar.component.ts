import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { CommonModule } from '@angular/common';
import type { UserRole } from '@app/core/models';
import { AuthService } from '@app/core/services/auth.service';

interface NavItem {
  label: string;
  icon: string;
  route: string;
  exact?: boolean;
}

const NAV_ITEMS: Record<UserRole, NavItem[]> = {
  JobSeeker: [
    { label: 'Dashboard', icon: 'home', route: '/seeker/dashboard', exact: true },
    { label: 'Find Jobs', icon: 'search', route: '/seeker/jobs', exact: true },
    { label: 'My Applications', icon: 'assignment', route: '/seeker/applications', exact: true },
    { label: 'My Resumes', icon: 'description', route: '/seeker/resumes', exact: true },
    { label: 'Profile', icon: 'person', route: '/seeker/profile', exact: true },
  ],
  Recruiter: [
    { label: 'Dashboard', icon: 'home', route: '/recruiter/dashboard', exact: true },
    { label: 'My Jobs', icon: 'work', route: '/recruiter/jobs', exact: true },
    { label: 'Post a Job', icon: 'add_circle', route: '/recruiter/jobs/new', exact: true },
    { label: 'Pipeline', icon: 'view_kanban', route: '/recruiter/pipeline', exact: false },
    { label: 'Wallet', icon: 'account_balance_wallet', route: '/recruiter/wallet', exact: true },
    { label: 'Transactions', icon: 'receipt_long', route: '/recruiter/transactions', exact: true },
  ],
  Admin: [
    { label: 'Dashboard', icon: 'home', route: '/admin/dashboard', exact: true },
    { label: 'Users', icon: 'people', route: '/admin/users', exact: true },
    { label: 'Job Moderation', icon: 'shield', route: '/admin/moderation', exact: true },
    { label: 'Revenue', icon: 'bar_chart', route: '/admin/revenue', exact: true },
  ],
};

const ROLE_LABELS: Record<UserRole, string> = {
  JobSeeker: 'Job Seeker',
  Recruiter: 'Recruiter',
  Admin: 'Admin',
};

const ROLE_COLORS: Record<UserRole, string> = {
  JobSeeker: '#2563eb',
  Recruiter: '#6366f1',
  Admin: '#db2777',
};

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [RouterModule, MatIconModule, CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <aside class="sidebar">
      <!-- Logo + Role -->
      <div class="sidebar-header">
        <a routerLink="/" class="sidebar-logo">
          <svg width="28" height="28" viewBox="0 0 48 48" fill="none" class="logo-svg">
            <rect width="48" height="48" rx="12" [attr.fill]="roleColor()"/>
            <path d="M14 34V18l10-7 10 7v16H28V26h-8v8H14z" fill="white" stroke="white" stroke-width="1.5" stroke-linejoin="round"/>
            <circle cx="24" cy="22" r="3" fill="rgba(255,255,255,0.4)" stroke="white" stroke-width="1.5"/>
          </svg>
          <div class="logo-text-wrap">
            <span class="logo-title">Job Portal</span>
            <span class="role-badge" [style.background]="roleColor() + '20'" [style.color]="roleColor()">
              {{ roleLabel() }}
            </span>
          </div>
        </a>
      </div>

      <!-- Nav -->
      <nav class="sidebar-nav">
        @for (item of navItems(); track item.route) {
          <a [routerLink]="item.route"
             routerLinkActive="nav-active"
             [routerLinkActiveOptions]="{ exact: item.exact ?? false }"
             class="nav-item">
            <mat-icon class="nav-icon">{{ item.icon }}</mat-icon>
            <span>{{ item.label }}</span>
          </a>
        }
      </nav>

      <!-- Bottom: user info + logout -->
      <div class="sidebar-footer">
        <div class="user-info">
          <div class="user-avatar" [style.background]="roleColor()">
            {{ userInitial() }}
          </div>
          <div class="user-details">
            <span class="user-email">{{ userEmail() }}</span>
            <span class="user-role" [style.color]="roleColor()">{{ roleLabel() }}</span>
          </div>
        </div>
        <button class="logout-btn" (click)="logout()" title="Sign out">
          <mat-icon>logout</mat-icon>
          <span>Sign out</span>
        </button>
      </div>
    </aside>
  `,
  styles: [`
    .sidebar {
      display: flex; flex-direction: column;
      width: 240px; min-height: 100vh;
      background: var(--color-surface);
      border-right: 1px solid var(--color-border);
    }

    .sidebar-header {
      padding: 1.25rem 1rem 1rem;
      border-bottom: 1px solid var(--color-border);
    }

    .sidebar-logo {
      display: flex; align-items: center; gap: 0.65rem;
      text-decoration: none;
    }

    .logo-svg { flex-shrink: 0; border-radius: 10px; }

    .logo-text-wrap {
      display: flex; flex-direction: column; gap: 0.15rem;
    }

    .logo-title {
      font-family: 'Sora', sans-serif; font-size: 0.95rem;
      font-weight: 700; color: var(--color-text-primary);
      line-height: 1;
    }

    .role-badge {
      font-size: 0.65rem; font-weight: 600; font-family: 'DM Sans', sans-serif;
      padding: 0.1rem 0.45rem; border-radius: 20px; line-height: 1.4;
      letter-spacing: 0.02em;
    }

    .sidebar-nav {
      flex: 1; padding: 0.75rem 0.5rem; display: flex; flex-direction: column; gap: 0.15rem;
    }

    .nav-item {
      display: flex; align-items: center; gap: 0.65rem;
      padding: 0.6rem 0.75rem; border-radius: 10px;
      font-size: 0.875rem; font-weight: 500; font-family: 'DM Sans', sans-serif;
      color: var(--color-text-primary); text-decoration: none;
      transition: background 0.15s, color 0.15s;
    }

    .nav-item:hover { background: var(--color-surface-raised); }

    .nav-active {
      background: var(--color-accent) !important;
      color: white !important;
    }

    .nav-icon { font-size: 20px; width: 20px; height: 20px; flex-shrink: 0; }

    .sidebar-footer {
      padding: 0.75rem 0.75rem 1rem;
      border-top: 1px solid var(--color-border);
      display: flex; flex-direction: column; gap: 0.5rem;
    }

    .user-info {
      display: flex; align-items: center; gap: 0.6rem;
      padding: 0.5rem 0.25rem;
    }

    .user-avatar {
      width: 34px; height: 34px; border-radius: 50%;
      display: flex; align-items: center; justify-content: center;
      color: white; font-size: 0.85rem; font-weight: 700;
      flex-shrink: 0; font-family: 'Sora', sans-serif;
    }

    .user-details {
      display: flex; flex-direction: column; gap: 0.05rem; min-width: 0;
    }

    .user-email {
      font-size: 0.75rem; color: var(--color-text-primary);
      font-family: 'DM Sans', sans-serif; font-weight: 500;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }

    .user-role {
      font-size: 0.65rem; font-weight: 600; font-family: 'DM Sans', sans-serif;
    }

    .logout-btn {
      display: flex; align-items: center; gap: 0.5rem;
      padding: 0.5rem 0.75rem; border-radius: 10px;
      border: 1px solid var(--color-border); background: transparent;
      color: var(--color-text-muted); font-size: 0.82rem;
      font-family: 'DM Sans', sans-serif; font-weight: 500;
      cursor: pointer; transition: all 0.15s; width: 100%;
    }

    .logout-btn mat-icon { font-size: 18px; width: 18px; height: 18px; }

    .logout-btn:hover {
      background: #fef2f2; color: #dc2626; border-color: #fecaca;
    }
  `],
})
export class SidebarComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  role = input<UserRole>('JobSeeker');
  navItems = computed(() => NAV_ITEMS[this.role()] ?? []);
  roleLabel = computed(() => ROLE_LABELS[this.role()] ?? this.role());
  roleColor = computed(() => ROLE_COLORS[this.role()] ?? '#6366f1');
  userEmail = computed(() => this.auth.currentUser()?.email ?? '');
  userInitial = computed(() => {
    const email = this.auth.currentUser()?.email ?? '';
    return email.charAt(0).toUpperCase();
  });

  logout(): void {
    this.auth.logout();
  }
}
