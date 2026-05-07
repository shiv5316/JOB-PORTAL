import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, RouterModule, Router } from '@angular/router';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AuthService } from '@app/core/services/auth.service';
import { ToastService } from '@app/core/services/toast.service';

function strongPasswordValidator(control: AbstractControl): ValidationErrors | null {
  const v = control.value as string;
  if (!v) return null;
  const hasUpper = /[A-Z]/.test(v);
  const hasDigit = /\d/.test(v);
  const hasSpecial = /[!@#$%^&*(),.?":{}|<>]/.test(v);
  const hasLength = v.length >= 8;
  return hasUpper && hasDigit && hasSpecial && hasLength ? null : { weakPassword: true };
}

function passwordsMatchValidator(group: AbstractControl): ValidationErrors | null {
  const newPassword = group.get('newPassword')?.value;
  const confirmPassword = group.get('confirmPassword')?.value;
  return newPassword === confirmPassword ? null : { passwordsMismatch: true };
}

@Component({
  selector: 'app-reset-password',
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
      <div class="auth-header">
        <div class="auth-icon-wrap">
          <mat-icon class="auth-icon">vpn_key</mat-icon>
        </div>
        <h2 class="auth-title">Reset password</h2>
        <p class="auth-subtitle">Create a strong new password for your account</p>
      </div>

      @if (errorMessage()) {
        <div class="alert alert-error" role="alert">
          <mat-icon class="alert-icon">error_outline</mat-icon>
          <span>{{ errorMessage() }}</span>
        </div>
      }

      <form [formGroup]="form" (ngSubmit)="onSubmit()" class="auth-form">
        <mat-form-field appearance="outline" class="full-width">
          <mat-label>New Password</mat-label>
          <mat-icon matPrefix class="field-icon">lock</mat-icon>
          <input matInput [type]="showNewPassword() ? 'text' : 'password'"
                 formControlName="newPassword" autocomplete="new-password"
                 id="reset-new-password" placeholder="Enter your new password" />
          <button mat-icon-button matSuffix type="button"
                  (click)="showNewPassword.set(!showNewPassword())"
                  [attr.aria-label]="showNewPassword() ? 'Hide password' : 'Show password'"
                  id="reset-toggle-new-password">
            <mat-icon>{{ showNewPassword() ? 'visibility_off' : 'visibility' }}</mat-icon>
          </button>
          @if (form.get('newPassword')?.invalid && form.get('newPassword')?.touched) {
            <mat-error>
              @if (form.get('newPassword')?.errors?.['required']) {
                Password is required
              } @else {
                Must have 8+ chars, 1 uppercase, 1 digit, 1 special char
              }
            </mat-error>
          }
        </mat-form-field>

        <!-- Password strength indicators -->
        @if (form.get('newPassword')?.value) {
          <div class="password-strength">
            <div class="strength-bars">
              <div class="strength-bar" [class.active]="passwordHasLength()"></div>
              <div class="strength-bar" [class.active]="passwordHasUpper()"></div>
              <div class="strength-bar" [class.active]="passwordHasDigit()"></div>
              <div class="strength-bar" [class.active]="passwordHasSpecial()"></div>
            </div>
            <div class="strength-checks">
              <span class="check-item" [class.met]="passwordHasLength()">
                <mat-icon class="check-icon">{{ passwordHasLength() ? 'check_circle' : 'radio_button_unchecked' }}</mat-icon>
                8+ characters
              </span>
              <span class="check-item" [class.met]="passwordHasUpper()">
                <mat-icon class="check-icon">{{ passwordHasUpper() ? 'check_circle' : 'radio_button_unchecked' }}</mat-icon>
                Uppercase letter
              </span>
              <span class="check-item" [class.met]="passwordHasDigit()">
                <mat-icon class="check-icon">{{ passwordHasDigit() ? 'check_circle' : 'radio_button_unchecked' }}</mat-icon>
                Number
              </span>
              <span class="check-item" [class.met]="passwordHasSpecial()">
                <mat-icon class="check-icon">{{ passwordHasSpecial() ? 'check_circle' : 'radio_button_unchecked' }}</mat-icon>
                Special character
              </span>
            </div>
          </div>
        }

        <mat-form-field appearance="outline" class="full-width">
          <mat-label>Confirm Password</mat-label>
          <mat-icon matPrefix class="field-icon">lock_outline</mat-icon>
          <input matInput [type]="showConfirmPassword() ? 'text' : 'password'"
                 formControlName="confirmPassword" autocomplete="new-password"
                 id="reset-confirm-password" placeholder="Re-enter your password" />
          <button mat-icon-button matSuffix type="button"
                  (click)="showConfirmPassword.set(!showConfirmPassword())"
                  [attr.aria-label]="showConfirmPassword() ? 'Hide password' : 'Show password'"
                  id="reset-toggle-confirm-password">
            <mat-icon>{{ showConfirmPassword() ? 'visibility_off' : 'visibility' }}</mat-icon>
          </button>
          @if (form.get('confirmPassword')?.invalid && form.get('confirmPassword')?.touched) {
            <mat-error>Please confirm your password</mat-error>
          }
          @if (form.errors?.['passwordsMismatch'] && form.get('confirmPassword')?.touched) {
            <mat-error>Passwords do not match</mat-error>
          }
        </mat-form-field>

        <button mat-flat-button type="submit" class="submit-btn"
                [disabled]="loading() || form.invalid" id="reset-submit">
          @if (loading()) {
            <mat-spinner diameter="20" class="btn-spinner"></mat-spinner>
            <span>Resetting...</span>
          } @else {
            <span>Reset password</span>
            <mat-icon class="btn-arrow">check</mat-icon>
          }
        </button>
      </form>

      <div class="auth-footer">
        <a routerLink="/auth/login" class="back-link" id="reset-back-link">
          <mat-icon class="back-icon">arrow_back</mat-icon>
          Back to sign in
        </a>
      </div>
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

    /* Auth header */
    .auth-header {
      text-align: center;
      margin-bottom: 2rem;
    }

    .auth-icon-wrap {
      width: 56px;
      height: 56px;
      border-radius: 16px;
      background: linear-gradient(135deg, #10b981, #059669);
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 1rem;
      box-shadow: 0 8px 24px rgba(16, 185, 129, 0.3);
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

    /* Alert */
    .alert {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.75rem 1rem;
      border-radius: 10px;
      font-size: 0.85rem;
      margin-bottom: 1.25rem;
      animation: fadeIn 0.3s ease;
    }

    @keyframes fadeIn {
      from { opacity: 0; transform: translateY(-4px); }
      to { opacity: 1; transform: translateY(0); }
    }

    .alert-error {
      background: #fef2f2;
      color: #dc2626;
      border: 1px solid #fecaca;
    }

    .alert-icon {
      font-size: 18px;
      width: 18px;
      height: 18px;
      flex-shrink: 0;
    }

    /* Form */
    .auth-form {
      display: flex;
      flex-direction: column;
      gap: 0.15rem;
    }

    .full-width { width: 100%; }

    .field-icon {
      color: var(--color-text-muted);
      font-size: 20px;
      width: 20px;
      height: 20px;
      margin-right: 6px;
    }

    /* Password strength */
    .password-strength {
      margin-bottom: 0.75rem;
    }

    .strength-bars {
      display: flex;
      gap: 4px;
      margin-bottom: 0.6rem;
    }

    .strength-bar {
      flex: 1;
      height: 4px;
      border-radius: 2px;
      background: var(--color-border);
      transition: background 0.3s;
    }

    .strength-bar.active {
      background: linear-gradient(90deg, #22c55e, #16a34a);
    }

    .strength-checks {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.3rem 1rem;
    }

    .check-item {
      display: flex;
      align-items: center;
      gap: 0.3rem;
      font-size: 0.75rem;
      color: var(--color-text-muted);
      transition: color 0.2s;
      font-family: 'DM Sans', sans-serif;
    }

    .check-item.met { color: #16a34a; }

    .check-icon {
      font-size: 14px;
      width: 14px;
      height: 14px;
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
      background: linear-gradient(135deg, #10b981, #059669) !important;
      color: white !important;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      transition: transform 0.15s, box-shadow 0.15s;
      box-shadow: 0 4px 14px rgba(16, 185, 129, 0.35);
    }

    .submit-btn:hover:not(:disabled) {
      transform: translateY(-1px);
      box-shadow: 0 6px 20px rgba(16, 185, 129, 0.45);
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

    /* Footer */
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
export class ResetPasswordComponent {
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);

  form = this.fb.group(
    {
      newPassword: ['', [Validators.required, strongPasswordValidator]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: passwordsMatchValidator },
  );

  loading = signal(false);
  errorMessage = signal<string | null>(null);
  showNewPassword = signal(false);
  showConfirmPassword = signal(false);

  get passwordValue(): string {
    return (this.form.get('newPassword')?.value as string) ?? '';
  }

  passwordHasLength(): boolean { return this.passwordValue.length >= 8; }
  passwordHasUpper(): boolean { return /[A-Z]/.test(this.passwordValue); }
  passwordHasDigit(): boolean { return /\d/.test(this.passwordValue); }
  passwordHasSpecial(): boolean { return /[!@#$%^&*(),.?":{}|<>]/.test(this.passwordValue); }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const token = this.route.snapshot.queryParamMap.get('token') ?? '';
    if (!token) {
      this.errorMessage.set('Invalid or missing reset token. Please request a new reset link.');
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);

    this.auth.resetPassword({ token, newPassword: this.form.value.newPassword! }).subscribe({
      next: () => {
        this.loading.set(false);
        this.toast.success('Password reset successfully! You can now sign in.');
        this.router.navigate(['/auth/login']);
      },
      error: (err) => {
        this.loading.set(false);
        if (err.status === 400) {
          this.errorMessage.set('This reset link is invalid or has expired. Please request a new one.');
        } else {
          this.errorMessage.set('Something went wrong. Please try again later.');
        }
      },
    });
  }
}
