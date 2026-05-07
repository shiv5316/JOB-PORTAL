import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterOutlet, RouterModule, Router, NavigationEnd } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map, startWith } from 'rxjs/operators';

type RoleTheme = {
  gradient: string;
  title: string;
  subtitle: string;
  stats: { num: string; lbl: string }[];
  features: string[];
};

const THEMES: Record<string, RoleTheme> = {
  seeker: {
    gradient: 'linear-gradient(135deg,#2563eb 0%,#1d4ed8 40%,#1e40af 100%)',
    title: 'Find Your Dream Job',
    subtitle: 'Browse thousands of opportunities, build your resume, and land the role you deserve.',
    stats: [{ num:'10K+', lbl:'Active Jobs' }, { num:'500+', lbl:'Companies' }, { num:'50K+', lbl:'Seekers' }],
    features: ['Smart job search & filters','Resume builder','Application tracking','Real-time notifications'],
  },
  recruiter: {
    gradient: 'linear-gradient(135deg,#6366f1 0%,#4f46e5 40%,#7c3aed 100%)',
    title: 'Hire Top Talent',
    subtitle: 'Post jobs, manage your pipeline, and find the perfect candidate faster than ever.',
    stats: [{ num:'5K+', lbl:'Companies' }, { num:'10K+', lbl:'Jobs Posted' }, { num:'200K+', lbl:'Applicants' }],
    features: ['Job posting & management','Kanban hiring pipeline','Candidate profiles','Wallet & transactions'],
  },
  admin: {
    gradient: 'linear-gradient(135deg,#db2777 0%,#be185d 40%,#9d174d 100%)',
    title: 'Platform Control',
    subtitle: 'Manage users, moderate listings, and keep the platform running smoothly.',
    stats: [{ num:'99.9%', lbl:'Uptime' }, { num:'100K+', lbl:'Users' }, { num:'15K+', lbl:'Jobs' }],
    features: ['User management','Job moderation','Revenue reports','Audit logs'],
  },
  default: {
    gradient: 'linear-gradient(135deg,#6366f1 0%,#4f46e5 40%,#7c3aed 100%)',
    title: 'Job Portal',
    subtitle: 'Your gateway to career opportunities. Find your dream job or hire the best talent.',
    stats: [{ num:'10K+', lbl:'Active Jobs' }, { num:'5K+', lbl:'Companies' }, { num:'50K+', lbl:'Job Seekers' }],
    features: [],
  },
};

@Component({
  selector: 'app-auth-layout',
  standalone: true,
  imports: [RouterOutlet, RouterModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="auth-layout">
      <!-- Left: Branding panel -->
      <div class="auth-brand-panel" [style.background]="theme().gradient">
        <div class="brand-bg-shapes">
          <div class="shape shape-1"></div>
          <div class="shape shape-2"></div>
          <div class="shape shape-3"></div>
        </div>
        <div class="brand-content">
          <div class="brand-logo">
            <a routerLink="/" class="brand-logo-link" title="Go to home page">
              <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
                <rect width="48" height="48" rx="14" fill="rgba(255,255,255,0.15)"/>
                <path d="M14 34V18l10-7 10 7v16H28V26h-8v8H14z" fill="white" stroke="white" stroke-width="1.5" stroke-linejoin="round"/>
                <circle cx="24" cy="22" r="3" fill="rgba(255,255,255,0.4)" stroke="white" stroke-width="1.5"/>
              </svg>
            </a>
          </div>
          <h1 class="brand-title">{{ theme().title }}</h1>
          <p class="brand-subtitle">{{ theme().subtitle }}</p>

          @if (theme().features.length > 0) {
            <ul class="brand-features">
              @for (f of theme().features; track f) {
                <li class="brand-feature">
                  <span class="feat-check">✓</span>
                  {{ f }}
                </li>
              }
            </ul>
          }

          <div class="brand-stats">
            @for (s of theme().stats; track s.lbl) {
              <div class="stat-item">
                <span class="stat-number">{{ s.num }}</span>
                <span class="stat-label">{{ s.lbl }}</span>
              </div>
              @if (!$last) {
                <div class="stat-divider"></div>
              }
            }
          </div>

          <a routerLink="/" class="back-to-home-link">
            ← Back to home
          </a>
        </div>
      </div>
      <!-- Right: Form panel -->
      <div class="auth-form-panel">
        <div class="form-container">
          <router-outlet />
        </div>
      </div>
    </div>
  `,
  styles: [`
    .auth-layout {
      display: flex;
      min-height: 100vh;
      min-height: 100dvh;
      background: var(--color-surface);
    }

    .auth-brand-panel {
      display: none;
      flex: 1;
      position: relative;
      overflow: hidden;
      align-items: center;
      justify-content: center;
      transition: background 0.4s ease;
    }

    @media (min-width: 1024px) {
      .auth-brand-panel { display: flex; }
    }

    .brand-bg-shapes {
      position: absolute; inset: 0; pointer-events: none;
    }

    .shape {
      position: absolute; border-radius: 50%; opacity: 0.08; background: white;
    }

    .shape-1 {
      width: 400px; height: 400px; top: -100px; right: -100px;
      animation: float 20s ease-in-out infinite;
    }

    .shape-2 {
      width: 300px; height: 300px; bottom: -80px; left: -60px;
      animation: float 25s ease-in-out infinite reverse;
    }

    .shape-3 {
      width: 200px; height: 200px; top: 50%; left: 50%;
      transform: translate(-50%, -50%);
      animation: float 15s ease-in-out infinite;
    }

    @keyframes float {
      0%, 100% { transform: translateY(0px) scale(1); }
      33% { transform: translateY(-20px) scale(1.05); }
      66% { transform: translateY(10px) scale(0.95); }
    }

    .brand-content {
      position: relative; z-index: 1; text-align: center;
      padding: 3rem; max-width: 420px;
    }

    .brand-logo {
      margin-bottom: 1.5rem; display: flex; justify-content: center;
    }

    .brand-logo-link {
      display: inline-flex; border-radius: 14px;
      transition: opacity 0.2s, transform 0.2s;
    }

    .brand-logo-link:hover {
      opacity: 0.85; transform: scale(1.05);
    }

    .back-to-home-link {
      display: inline-block; margin-top: 1.25rem;
      color: rgba(255,255,255,0.75); text-decoration: none;
      font-size: 0.82rem; font-family: 'DM Sans', sans-serif;
      font-weight: 500; transition: color 0.2s;
    }
    .back-to-home-link:hover { color: white; }

    .brand-title {
      font-family: 'Sora', sans-serif; font-size: 2rem; font-weight: 700;
      color: white; margin: 0 0 0.75rem; letter-spacing: -0.02em;
    }

    .brand-subtitle {
      color: rgba(255,255,255,0.8); font-size: 1rem; line-height: 1.6;
      margin: 0 0 1.75rem; font-family: 'DM Sans', sans-serif;
    }

    .brand-features {
      list-style: none; padding: 0; margin: 0 0 1.75rem;
      text-align: left; display: flex; flex-direction: column; gap: 0.6rem;
    }

    .brand-feature {
      display: flex; align-items: center; gap: 0.6rem;
      color: rgba(255,255,255,0.9); font-size: 0.875rem;
      font-family: 'DM Sans', sans-serif;
    }

    .feat-check {
      width: 20px; height: 20px; border-radius: 50%;
      background: rgba(255,255,255,0.2); display: flex; align-items: center;
      justify-content: center; font-size: 0.7rem; font-weight: 700;
      color: white; flex-shrink: 0;
    }

    .brand-stats {
      display: flex; align-items: center; justify-content: center; gap: 1.25rem;
      padding: 1.1rem 1.5rem; background: rgba(255,255,255,0.1);
      backdrop-filter: blur(10px); border-radius: 16px;
      border: 1px solid rgba(255,255,255,0.15);
    }

    .stat-item {
      display: flex; flex-direction: column; align-items: center; gap: 0.2rem;
    }

    .stat-number {
      font-family: 'Sora', sans-serif; font-size: 1.2rem; font-weight: 700; color: white;
    }

    .stat-label {
      font-size: 0.7rem; color: rgba(255,255,255,0.7); font-family: 'DM Sans', sans-serif;
    }

    .stat-divider {
      width: 1px; height: 28px; background: rgba(255,255,255,0.2);
    }

    .auth-form-panel {
      width: 100%; display: flex; flex-direction: column;
      justify-content: center; align-items: center;
      padding: 2rem 1.5rem; overflow-y: auto;
    }

    @media (min-width: 1024px) {
      .auth-form-panel {
        width: 520px; flex-shrink: 0; padding: 3rem 2.5rem;
      }
    }

    .form-container {
      width: 100%; max-width: 400px;
    }
  `],
})
export class AuthLayoutComponent {
  private readonly router = inject(Router);

  private readonly url = toSignal(
    this.router.events.pipe(
      filter(e => e instanceof NavigationEnd),
      map(e => (e as NavigationEnd).urlAfterRedirects),
      startWith(this.router.url),
    ),
    { initialValue: this.router.url },
  );

  readonly theme = computed<RoleTheme>(() => {
    const url = this.url();
    if (url.includes('/login/seeker')) return THEMES['seeker'];
    if (url.includes('/login/recruiter')) return THEMES['recruiter'];
    if (url.includes('/login/admin')) return THEMES['admin'];
    return THEMES['default'];
  });
}
