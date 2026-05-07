import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AuthService } from '@app/core/services/auth.service';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    RouterModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="auth-card">
      @if (submitted()) {
        <!-- Success state -->
        <div class="success-state">
          <div class="success-icon-wrap">
            <mat-icon class="success-icon">forward_to_inbox</mat-icon>
          </div>
          <h2 class="auth-title">Check your inbox</h2>
          <p class="auth-subtitle">
            If an account exists for <strong>{{ form.value.email }}</strong>,
            you'll receive a password reset link shortly.
          </p>
          <p class="success-hint">
            Didn't receive the email? Check your spam folder or try again with a different email.
          </p>
          <div class="success-actions">
            <button mat-stroked-button type="button" class="retry-btn"
                    (click)="submitted.set(false)" id="forgot-try-again">
              <mat-icon>refresh</mat-icon>
              Try again
            </button>
            <a routerLink="/auth/login" class="back-link" id="forgot-back-to-login">
              <mat-icon class="back-icon">arrow_back</mat-icon>
              Back to sign in
            </a>
          </div>
        </div>
      } @else {
        <!-- Forgot password form -->
        <div class="auth-header">
          <div class="auth-icon-wrap">
            <mat-icon class="auth-icon">lock_reset</mat-icon>
          </div>
          <h2 class="auth-title">Forgot password?</h2>
          <p class="auth-subtitle">No worries! Enter your email and we'll send you a reset link.</p>
        </div>

        <form [formGroup]="form" (ngSubmit)="onSubmit()" class="auth-form">
          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Email address</mat-label>
            <mat-icon matPrefix class="field-icon">email</mat-icon>
            <input matInput type="email" formControlName="email" autocomplete="email"
                   id="forgot-email" placeholder="you&#64;example.com" />
            @if (form.get('email')?.invalid && form.get('email')?.touched) {
              <mat-error>Please enter a valid email address</mat-error>
            }
          </mat-form-field>

          <button mat-flat-button type="submit" class="submit-btn"
                  [disabled]="loading() || form.invalid" id="forgot-submit">
            @if (loading()) {
              <mat-spinner diameter="20" class="btn-spinner"></mat-spinner>
              <span>Sending...</span>
            } @else {
              <span>Send reset link</span>
              <mat-icon class="btn-arrow">send</mat-icon>
            }
          </button>
        </form>

        <div class="auth-footer">
          <a routerLink="/auth/login" class="back-link" id="forgot-back-link">
            <mat-icon class="back-icon">arrow_back</mat-icon>
            Back to sign in
          </a>
        </div>
      }
    </div>
  `,
  styles: [`
    :host { display: block; }

    .auth-card {
      animation: slideUp 0.5s cubic-bezier(0.16, 1, 0.3, 1);
    }

    @keyframes slideUp {
      from { opacity: 0; transform: translateY(16px); }
      to { opacity: 1; transform: translateY(0); }
    }

    /* Success state */
    .success-state {
      text-align: center;
      animation: scaleIn 0.4s cubic-bezier(0.16, 1, 0.3, 1);
    }

    @keyframes scaleIn {
      from { opacity: 0; transform: scale(0.95); }
      to { opacity: 1; transform: scale(1); }
    }

    .success-icon-wrap {
      width: 72px;
      height: 72px;
      border-radius: 50%;
      background: linear-gradient(135deg, #3b82f6, #2563eb);
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 1.25rem;
      box-shadow: 0 8px 24px rgba(59, 130, 246, 0.3);
    }

    .success-icon {
      color: white;
      font-size: 32px;
      width: 32px;
      height: 32px;
    }

    .success-hint {
      color: var(--color-text-muted);
      font-size: 0.85rem;
      line-height: 1.5;
      margin: 1rem 0 1.5rem;
      font-family: 'DM Sans', sans-serif;
    }

    .success-actions {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 1rem;
    }

    .retry-btn {
      border-radius: 10px !important;
      font-family: 'DM Sans', sans-serif;
      font-weight: 500;
      display: flex;
      align-items: center;
      gap: 0.4rem;
    }

    /* Auth header */
    .auth-header {
      text-align: center;
      margin-bottom: 2rem;
    }

    .auth-icon-wrap {
      width: 56px;
      height: 56px;
      border-radius: 16px;
      background: linear-gradient(135deg, #f59e0b, #d97706);
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 1rem;
      box-shadow: 0 8px 24px rgba(245, 158, 11, 0.3);
    }

    .auth-icon {
      color: white;
      font-size: 26px;
      width: 26px;
      height: 26px;
    }

    .auth-title {
      font-family: 'Sora', sans-serif;
      font-size: 1.65rem;
      font-weight: 700;
      color: var(--color-text-primary);
      margin: 0 0 0.4rem;
      letter-spacing: -0.01em;
    }

    .auth-subtitle {
      color: var(--color-text-muted);
      font-size: 0.92rem;
      margin: 0;
      font-family: 'DM Sans', sans-serif;
      line-height: 1.5;
    }

    /* Form */
    .auth-form {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }

    .full-width { width: 100%; }

    .field-icon {
      color: var(--color-text-muted);
      font-size: 20px;
      width: 20px;
      height: 20px;
      margin-right: 6px;
    }

    /* Submit button */
    .submit-btn {
      width: 100%;
      height: 48px;
      border-radius: 12px !important;
      font-size: 0.95rem;
      font-weight: 600;
      font-family: 'DM Sans', sans-serif;
      letter-spacing: 0.01em;
      background: linear-gradient(135deg, #f59e0b, #d97706) !important;
      color: white !important;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      transition: transform 0.15s, box-shadow 0.15s;
      box-shadow: 0 4px 14px rgba(245, 158, 11, 0.35);
    }

    .submit-btn:hover:not(:disabled) {
      transform: translateY(-1px);
      box-shadow: 0 6px 20px rgba(245, 158, 11, 0.45);
    }

    .submit-btn:active:not(:disabled) { transform: translateY(0); }

    .submit-btn:disabled {
      opacity: 0.6;
      box-shadow: none;
    }

    .btn-spinner { display: inline-block; }
    .btn-spinner ::ng-deep circle { stroke: white !important; }

    .btn-arrow {
      font-size: 18px;
      width: 18px;
      height: 18px;
    }

    /* Footer & Back link */
    .auth-footer {
      display: flex;
      justify-content: center;
      margin-top: 1.75rem;
      padding-top: 1.25rem;
      border-top: 1px solid var(--color-border);
    }

    .back-link {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      color: #6366f1;
      text-decoration: none;
      font-size: 0.9rem;
      font-weight: 500;
      transition: color 0.2s;
      font-family: 'DM Sans', sans-serif;
    }

    .back-link:hover { color: #4f46e5; }

    .back-icon {
      font-size: 18px;
      width: 18px;
      height: 18px;
    }
  `],
})
export class ForgotPasswordComponent {
  private readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder);

  form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
  });

  loading = signal(false);
  submitted = signal(false);

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);

    this.auth.forgotPassword(this.form.value.email!).subscribe({
      next: () => {
        this.loading.set(false);
        this.submitted.set(true);
      },
      error: () => {
        // Always show success to prevent email enumeration
        this.loading.set(false);
        this.submitted.set(true);
      },
    });
  }
}
