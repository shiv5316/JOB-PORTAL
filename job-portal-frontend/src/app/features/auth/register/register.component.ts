import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { RouterModule } from '@angular/router';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AuthService } from '@app/core/services/auth.service';
import { RegisterRequest } from '@app/core/models';

function strongPasswordValidator(control: AbstractControl): ValidationErrors | null {
  const v = control.value as string;
  if (!v) return null;
  const hasUpper = /[A-Z]/.test(v);
  const hasDigit = /\d/.test(v);
  const hasSpecial = /[!@#$%^&*(),.?":{}|<>]/.test(v);
  const hasLength = v.length >= 8;
  return hasUpper && hasDigit && hasSpecial && hasLength ? null : { weakPassword: true };
}

@Component({
  selector: 'app-register',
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
            <mat-icon class="success-icon">mark_email_read</mat-icon>
          </div>
          <h2 class="auth-title">Check your email</h2>
          <p class="auth-subtitle">
            We've sent a verification link to<br/>
            <strong>{{ form.value.email }}</strong>
          </p>
          <p class="success-hint">Click the link in the email to verify your account and start using Job Portal.</p>
          <a routerLink="/auth/login" class="back-link" id="register-back-to-login">
            <mat-icon class="back-icon">arrow_back</mat-icon>
            Back to sign in
          </a>
        </div>
      } @else {
        <!-- Register form -->
        <div class="auth-header">
          <div class="auth-icon-wrap">
            <mat-icon class="auth-icon">person_add</mat-icon>
          </div>
          <h2 class="auth-title">Create account</h2>
          <p class="auth-subtitle">Join the platform and get started today</p>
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
                   id="register-email" placeholder="you&#64;example.com" />
            @if (form.get('email')?.invalid && form.get('email')?.touched) {
              <mat-error>Please enter a valid email address</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Password</mat-label>
            <mat-icon matPrefix class="field-icon">lock</mat-icon>
            <input matInput [type]="showPassword() ? 'text' : 'password'"
                   formControlName="password" autocomplete="new-password"
                   id="register-password" placeholder="Minimum 8 characters" />
            <button mat-icon-button matSuffix type="button"
                    (click)="showPassword.set(!showPassword())"
                    [attr.aria-label]="showPassword() ? 'Hide password' : 'Show password'"
                    id="register-toggle-password">
              <mat-icon>{{ showPassword() ? 'visibility_off' : 'visibility' }}</mat-icon>
            </button>
            @if (form.get('password')?.invalid && form.get('password')?.touched) {
              <mat-error>
                @if (form.get('password')?.errors?.['required']) {
                  Password is required
                } @else {
                  Must have 8+ chars, 1 uppercase, 1 digit, 1 special char
                }
              </mat-error>
            }
          </mat-form-field>

          <!-- Password strength indicators -->
          @if (form.get('password')?.value) {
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

          <!-- Role selector -->
          <div class="role-selector">
            <p class="role-label">I am a...</p>
            <div class="role-cards">
              <button type="button" class="role-card"
                      [class.selected]="form.get('role')?.value === 'JobSeeker'"
                      (click)="form.get('role')?.setValue('JobSeeker')"
                      id="register-role-seeker">
                <div class="role-icon-wrap seeker">
                  <mat-icon>work_outline</mat-icon>
                </div>
                <div class="role-info">
                  <span class="role-name">Job Seeker</span>
                  <span class="role-desc">Looking for opportunities</span>
                </div>
                @if (form.get('role')?.value === 'JobSeeker') {
                  <mat-icon class="role-check">check_circle</mat-icon>
                }
              </button>
              <button type="button" class="role-card"
                      [class.selected]="form.get('role')?.value === 'Recruiter'"
                      (click)="form.get('role')?.setValue('Recruiter')"
                      id="register-role-recruiter">
                <div class="role-icon-wrap recruiter">
                  <mat-icon>business</mat-icon>
                </div>
                <div class="role-info">
                  <span class="role-name">Recruiter</span>
                  <span class="role-desc">Hiring top talent</span>
                </div>
                @if (form.get('role')?.value === 'Recruiter') {
                  <mat-icon class="role-check">check_circle</mat-icon>
                }
              </button>
            </div>
          </div>

          <button mat-flat-button type="submit" class="submit-btn"
                  [disabled]="loading() || form.invalid" id="register-submit">
            @if (loading()) {
              <mat-spinner diameter="20" class="btn-spinner"></mat-spinner>
              <span>Creating account...</span>
            } @else {
              <span>Create account</span>
              <mat-icon class="btn-arrow">arrow_forward</mat-icon>
            }
          </button>
        </form>

        <div class="auth-footer">
          <span class="footer-text">Already have an account?</span>
          <a routerLink="/auth/login" class="link-accent font-medium" id="register-login-link">
            Sign in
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
      background: linear-gradient(135deg, #22c55e, #16a34a);
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 1.25rem;
      box-shadow: 0 8px 24px rgba(34, 197, 94, 0.3);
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

    .back-link {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      color: #6366f1;
      text-decoration: none;
      font-size: 0.9rem;
      font-weight: 500;
      transition: color 0.2s;
    }

    .back-link:hover { color: #4f46e5; }

    .back-icon {
      font-size: 18px;
      width: 18px;
      height: 18px;
    }

    /* Auth header */
    .auth-header {
      text-align: center;
      margin-bottom: 1.75rem;
    }

    .auth-icon-wrap {
      width: 56px;
      height: 56px;
      border-radius: 16px;
      background: linear-gradient(135deg, #6366f1, #8b5cf6);
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 1rem;
      box-shadow: 0 8px 24px rgba(99, 102, 241, 0.3);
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

    .check-item.met {
      color: #16a34a;
    }

    .check-icon {
      font-size: 14px;
      width: 14px;
      height: 14px;
    }

    /* Role selector */
    .role-selector {
      margin-bottom: 0.75rem;
    }

    .role-label {
      font-size: 0.85rem;
      color: var(--color-text-muted);
      margin: 0 0 0.5rem;
      font-family: 'DM Sans', sans-serif;
    }

    .role-cards {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.75rem;
    }

    .role-card {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.5rem;
      padding: 1rem 0.75rem;
      border-radius: 12px;
      border: 2px solid var(--color-border);
      background: var(--color-surface);
      cursor: pointer;
      transition: all 0.2s;
      text-align: center;
    }

    .role-card:hover {
      border-color: #a5b4fc;
      background: #f5f3ff;
    }

    .role-card.selected {
      border-color: #6366f1;
      background: #eef2ff;
      box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.1);
    }

    .role-icon-wrap {
      width: 40px;
      height: 40px;
      border-radius: 10px;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .role-icon-wrap.seeker {
      background: linear-gradient(135deg, #dbeafe, #bfdbfe);
      color: #2563eb;
    }

    .role-icon-wrap.recruiter {
      background: linear-gradient(135deg, #fce7f3, #fbcfe8);
      color: #db2777;
    }

    .role-icon-wrap mat-icon {
      font-size: 22px;
      width: 22px;
      height: 22px;
    }

    .role-info {
      display: flex;
      flex-direction: column;
      gap: 0.1rem;
    }

    .role-name {
      font-size: 0.85rem;
      font-weight: 600;
      color: var(--color-text-primary);
      font-family: 'DM Sans', sans-serif;
    }

    .role-desc {
      font-size: 0.7rem;
      color: var(--color-text-muted);
      font-family: 'DM Sans', sans-serif;
    }

    .role-check {
      position: absolute;
      top: 8px;
      right: 8px;
      font-size: 18px;
      width: 18px;
      height: 18px;
      color: #6366f1;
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
      background: linear-gradient(135deg, #6366f1, #7c3aed) !important;
      color: white !important;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      transition: transform 0.15s, box-shadow 0.15s;
      box-shadow: 0 4px 14px rgba(99, 102, 241, 0.35);
    }

    .submit-btn:hover:not(:disabled) {
      transform: translateY(-1px);
      box-shadow: 0 6px 20px rgba(99, 102, 241, 0.45);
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
      transition: transform 0.2s;
    }

    .submit-btn:hover .btn-arrow { transform: translateX(3px); }

    /* Footer */
    .auth-footer {
      display: flex;
      justify-content: center;
      align-items: center;
      gap: 0.4rem;
      margin-top: 1.75rem;
      padding-top: 1.25rem;
      border-top: 1px solid var(--color-border);
    }

    .footer-text {
      color: var(--color-text-muted);
      font-size: 0.875rem;
      font-family: 'DM Sans', sans-serif;
    }

    .link-accent {
      color: #6366f1;
      text-decoration: none;
      font-size: 0.85rem;
      font-weight: 500;
      transition: color 0.2s;
    }

    .link-accent:hover {
      color: #4f46e5;
      text-decoration: underline;
    }

    .font-medium { font-weight: 600; }
  `],
})
export class RegisterComponent {
  private readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder);

  form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, strongPasswordValidator]],
    role: ['JobSeeker', [Validators.required]],
  });

  loading = signal(false);
  errorMessage = signal<string | null>(null);
  submitted = signal(false);
  showPassword = signal(false);

  get passwordValue(): string {
    return (this.form.get('password')?.value as string) ?? '';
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
    this.loading.set(true);
    this.errorMessage.set(null);

    this.auth.register(this.form.value as RegisterRequest).subscribe({
      next: () => {
        this.loading.set(false);
        this.submitted.set(true);
      },
      error: (err) => {
        this.loading.set(false);
        if (err.status === 409) {
          this.errorMessage.set('This email is already registered. Try signing in instead.');
        } else if (err.status === 400) {
          this.errorMessage.set(err.error?.message ?? 'Invalid input. Please check your details.');
        } else {
          this.errorMessage.set('Something went wrong. Please try again later.');
        }
      },
    });
  }
}
