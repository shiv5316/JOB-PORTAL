import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AuthService } from '@app/core/services/auth.service';
import { LoginRequest } from '@app/core/models';

@Component({
  selector: 'app-seeker-login',
  standalone: true,
  imports: [
    ReactiveFormsModule, MatFormFieldModule, MatInputModule,
    MatButtonModule, MatIconModule, MatProgressSpinnerModule, RouterModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="auth-card">
      <div class="role-banner seeker-banner">
        <div class="role-banner-icon">
          <mat-icon>work_outline</mat-icon>
        </div>
        <div class="role-banner-text">
          <span class="role-label">Job Seeker</span>
          <span class="role-tagline">Find your next opportunity</span>
        </div>
      </div>

      <div class="auth-header">
        <h2 class="auth-title">Welcome back</h2>
        <p class="auth-subtitle">Sign in to browse jobs and track your applications</p>
      </div>

      @if (errorMessage()) {
        <div class="alert alert-error" role="alert">
          <mat-icon class="alert-icon">error_outline</mat-icon>
          <span>{{ errorMessage() }}</span>
        </div>
      }

      <form [formGroup]="form" (ngSubmit)="onSubmit()" class="auth-form">
        <mat-form-field appearance="outline" class="full-width">
          <mat-label>Email address</mat-label>
          <mat-icon matPrefix class="field-icon">email</mat-icon>
          <input matInput type="email" formControlName="email" autocomplete="email"
                 placeholder="you&#64;example.com" />
          @if (form.get('email')?.invalid && form.get('email')?.touched) {
            <mat-error>Please enter a valid email address</mat-error>
          }
        </mat-form-field>

        <mat-form-field appearance="outline" class="full-width">
          <mat-label>Password</mat-label>
          <mat-icon matPrefix class="field-icon">lock</mat-icon>
          <input matInput [type]="showPassword() ? 'text' : 'password'"
                 formControlName="password" autocomplete="current-password"
                 placeholder="Enter your password" />
          <button mat-icon-button matSuffix type="button"
                  (click)="showPassword.set(!showPassword())"
                  [attr.aria-label]="showPassword() ? 'Hide password' : 'Show password'">
            <mat-icon>{{ showPassword() ? 'visibility_off' : 'visibility' }}</mat-icon>
          </button>
          @if (form.get('password')?.invalid && form.get('password')?.touched) {
            <mat-error>Password is required (min. 8 characters)</mat-error>
          }
        </mat-form-field>

        <div class="form-options">
          <a routerLink="/auth/forgot-password" class="link-accent">Forgot password?</a>
        </div>

        <button mat-flat-button type="submit" class="submit-btn seeker-btn"
                [disabled]="loading() || form.invalid">
          @if (loading()) {
            <mat-spinner diameter="20" class="btn-spinner"></mat-spinner>
            <span>Signing in...</span>
          } @else {
            <span>Sign in as Job Seeker</span>
            <mat-icon class="btn-arrow">arrow_forward</mat-icon>
          }
        </button>
      </form>

      <div class="auth-footer">
        <span class="footer-text">Don't have an account?</span>
        <a routerLink="/auth/register" class="link-accent font-medium">Create account</a>
      </div>
      <div class="role-switch">
        <span class="footer-text">Not a job seeker?</span>
        <a routerLink="/auth/login/recruiter" class="link-muted">Recruiter login</a>
        <span class="dot">·</span>
        <a routerLink="/auth/login/admin" class="link-muted">Admin login</a>
      </div>
      <div class="back-home-wrap">
        <a routerLink="/" class="back-home-link">
          <mat-icon class="back-icon">arrow_back</mat-icon>
          Back to home
        </a>
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; }
    .auth-card { animation: slideUp 0.5s cubic-bezier(0.16,1,0.3,1); }
    @keyframes slideUp {
      from { opacity:0; transform:translateY(16px); }
      to { opacity:1; transform:translateY(0); }
    }
    .role-banner {
      display: flex; align-items: center; gap: 0.75rem;
      padding: 0.85rem 1rem; border-radius: 12px; margin-bottom: 1.5rem;
    }
    .seeker-banner { background: linear-gradient(135deg,#dbeafe,#bfdbfe); }
    .role-banner-icon {
      width: 40px; height: 40px; border-radius: 10px;
      background: #2563eb; display: flex; align-items: center;
      justify-content: center; flex-shrink: 0;
    }
    .role-banner-icon mat-icon { color: white; font-size: 22px; width:22px; height:22px; }
    .role-banner-text { display: flex; flex-direction: column; gap: 0.1rem; }
    .role-label { font-family:'Sora',sans-serif; font-size:0.9rem; font-weight:700; color:#1e40af; }
    .role-tagline { font-size:0.75rem; color:#3b82f6; font-family:'DM Sans',sans-serif; }
    .auth-header { text-align:center; margin-bottom:1.5rem; }
    .auth-title {
      font-family:'Sora',sans-serif; font-size:1.5rem; font-weight:700;
      color:var(--color-text-primary); margin:0 0 0.35rem; letter-spacing:-0.01em;
    }
    .auth-subtitle { color:var(--color-text-muted); font-size:0.875rem; margin:0; font-family:'DM Sans',sans-serif; }
    .alert {
      display:flex; align-items:center; gap:0.5rem; padding:0.75rem 1rem;
      border-radius:10px; font-size:0.85rem; margin-bottom:1.25rem; animation:fadeIn 0.3s ease;
    }
    @keyframes fadeIn { from{opacity:0;transform:translateY(-4px);} to{opacity:1;transform:translateY(0);} }
    .alert-error { background:#fef2f2; color:#dc2626; border:1px solid #fecaca; }
    .alert-icon { font-size:18px; width:18px; height:18px; flex-shrink:0; }
    .auth-form { display:flex; flex-direction:column; gap:0.25rem; }
    .full-width { width:100%; }
    .field-icon { color:var(--color-text-muted); font-size:20px; width:20px; height:20px; margin-right:6px; }
    .form-options { display:flex; justify-content:flex-end; margin-bottom:0.5rem; }
    .link-accent { color:#2563eb; text-decoration:none; font-size:0.85rem; font-weight:500; transition:color 0.2s; font-family:'DM Sans',sans-serif; }
    .link-accent:hover { color:#1d4ed8; text-decoration:underline; }
    .submit-btn {
      width:100%; height:48px; border-radius:12px !important; font-size:0.95rem; font-weight:600;
      font-family:'DM Sans',sans-serif; color:white !important; display:flex; align-items:center;
      justify-content:center; gap:0.5rem; transition:transform 0.15s,box-shadow 0.15s;
    }
    .seeker-btn {
      background:linear-gradient(135deg,#2563eb,#1d4ed8) !important;
      box-shadow:0 4px 14px rgba(37,99,235,0.35);
    }
    .seeker-btn:hover:not(:disabled) { transform:translateY(-1px); box-shadow:0 6px 20px rgba(37,99,235,0.45); }
    .seeker-btn:disabled { opacity:0.6; box-shadow:none; }
    .btn-spinner { display:inline-block; }
    .btn-spinner ::ng-deep circle { stroke:white !important; }
    .btn-arrow { font-size:18px; width:18px; height:18px; transition:transform 0.2s; }
    .submit-btn:hover .btn-arrow { transform:translateX(3px); }
    .auth-footer {
      display:flex; justify-content:center; align-items:center; gap:0.4rem;
      margin-top:1.5rem; padding-top:1.25rem; border-top:1px solid var(--color-border);
    }
    .role-switch {
      display:flex; justify-content:center; align-items:center; gap:0.4rem;
      margin-top:0.75rem; flex-wrap:wrap;
    }
    .footer-text { color:var(--color-text-muted); font-size:0.8rem; font-family:'DM Sans',sans-serif; }
    .link-muted { color:var(--color-text-muted); text-decoration:none; font-size:0.8rem; transition:color 0.2s; font-family:'DM Sans',sans-serif; }
    .link-muted:hover { color:var(--color-text-primary); }
    .dot { color:var(--color-text-muted); font-size:0.8rem; }
    .font-medium { font-weight:600; }
    .back-home-wrap { display:flex; justify-content:center; margin-top:0.75rem; }
    .back-home-link {
      display:inline-flex; align-items:center; gap:0.35rem;
      color:var(--color-text-muted); text-decoration:none; font-size:0.85rem;
      font-weight:500; transition:color 0.2s; font-family:'DM Sans',sans-serif;
    }
    .back-home-link:hover { color:#2563eb; }
    .back-icon { font-size:16px; width:16px; height:16px; }
  `],
})
export class SeekerLoginComponent {
  private readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder);

  form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
  });

  loading = signal(false);
  errorMessage = signal<string | null>(null);
  showPassword = signal(false);

  onSubmit(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.loading.set(true);
    this.errorMessage.set(null);
    this.auth.loginAsRole(this.form.value as LoginRequest, 'JobSeeker').subscribe({
      next: () => this.loading.set(false),
      error: (err) => {
        this.loading.set(false);
        if (err.status === 401 || err.message === 'WRONG_ROLE') this.errorMessage.set('Invalid email or password. Please try again.');
        else if (err.status === 423) this.errorMessage.set(`Account locked. Try again in ${err.error?.lockoutMinutes ?? 'a few'} minutes.`);
        else if (err.status === 403 || err.message === 'WRONG_ROLE') this.errorMessage.set('This account is not a Job Seeker account.');
        else this.errorMessage.set('Something went wrong. Please try again later.');
      },
    });
  }
}
