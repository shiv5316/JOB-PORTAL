import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CompanyApiService } from '@app/core/api/company-api.service';
import { ToastService } from '@app/core/services/toast.service';
import { PageHeaderComponent } from '@app/shared/components/page-header/page-header.component';

@Component({
  selector: 'app-company-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
    MatProgressSpinnerModule,
    PageHeaderComponent,
  ],
  template: `
    <app-page-header
      title="Step 1 of 2 — Company Details"
      subtitle="Set up your company profile before posting a job"
      [breadcrumbs]="[{ label: 'Dashboard', route: '/recruiter/dashboard' }, { label: 'Create Company' }]"
    />

    <!-- Step indicator -->
    <div class="steps-bar">
      <div class="step active">
        <div class="step-dot">1</div>
        <span>Company Info</span>
      </div>
      <div class="step-line"></div>
      <div class="step" [class.active]="!!newCompanyId()">
        <div class="step-dot">2</div>
        <span>Post a Job</span>
      </div>
    </div>

    <div class="form-container">
      @if (!newCompanyId()) {
        <form [formGroup]="form" (ngSubmit)="onSubmit()" class="company-form">
          <div class="form-section">
            <h3 class="section-label">
              <mat-icon class="section-icon">business</mat-icon>
              Company Details
            </h3>

            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Company Name *</mat-label>
              <mat-icon matPrefix class="field-prefix">badge</mat-icon>
              <input matInput formControlName="name" placeholder="e.g. Acme Corp" id="company-form-name" />
              @if (form.get('name')?.invalid && form.get('name')?.touched) {
                <mat-error>Company name is required.</mat-error>
              }
            </mat-form-field>

            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Description</mat-label>
              <textarea matInput formControlName="description" rows="4"
                placeholder="Describe your company, culture, and mission..."
                id="company-form-description"></textarea>
              <mat-hint>Helps candidates learn about your company.</mat-hint>
            </mat-form-field>

            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Website</mat-label>
              <mat-icon matPrefix class="field-prefix">language</mat-icon>
              <input matInput formControlName="website" placeholder="https://example.com" id="company-form-website" />
            </mat-form-field>

            <div class="form-row">
              <mat-form-field appearance="outline" class="flex-field">
                <mat-label>Industry</mat-label>
                <mat-icon matPrefix class="field-prefix">category</mat-icon>
                <input matInput formControlName="industry" placeholder="e.g. Technology" id="company-form-industry" />
              </mat-form-field>
              <mat-form-field appearance="outline" class="flex-field">
                <mat-label>Location</mat-label>
                <mat-icon matPrefix class="field-prefix">location_on</mat-icon>
                <input matInput formControlName="location" placeholder="e.g. Bangalore, India" id="company-form-location" />
              </mat-form-field>
            </div>
          </div>

          @if (formError()) {
            <div class="form-error-banner" role="alert">
              <mat-icon>error_outline</mat-icon>
              {{ formError() }}
            </div>
          }

          <div class="form-actions">
            <button mat-flat-button type="submit" [disabled]="submitting() || form.invalid" class="submit-btn" id="company-form-submit">
              @if (submitting()) {
                <mat-spinner diameter="20" class="btn-spinner"></mat-spinner>
                <span>Creating...</span>
              } @else {
                <mat-icon>arrow_forward</mat-icon>
                <span>Create & Continue to Job</span>
              }
            </button>
          </div>
        </form>
      } @else {
        <!-- Success — proceed to step 2 -->
        <div class="success-card">
          <div class="success-icon-wrap">
            <mat-icon>check_circle</mat-icon>
          </div>
          <h3>Company created!</h3>
          <p>Your company has been registered. Now post your first job.</p>
          <button mat-flat-button class="next-btn" (click)="goToPostJob()">
            <mat-icon>add_circle</mat-icon>
            Post a Job
          </button>
        </div>
      }
    </div>
  `,
  styles: [`
    :host { display: block; }

    .steps-bar {
      display: flex; align-items: center; gap: 0; margin-bottom: 1.5rem;
      max-width: 400px;
    }
    .step {
      display: flex; align-items: center; gap: 0.5rem;
      font-size: 0.82rem; font-family: 'DM Sans', sans-serif;
      color: var(--color-text-muted); font-weight: 500;
    }
    .step.active { color: #6366f1; }
    .step-dot {
      width: 28px; height: 28px; border-radius: 50%;
      background: var(--color-surface-raised); border: 2px solid var(--color-border);
      display: flex; align-items: center; justify-content: center;
      font-size: 0.78rem; font-weight: 700; flex-shrink: 0;
    }
    .step.active .step-dot { background: #6366f1; border-color: #6366f1; color: white; }
    .step-line { flex: 1; height: 2px; background: var(--color-border); margin: 0 0.5rem; max-width: 60px; }

    .form-container { max-width: 720px; }
    .company-form { display: flex; flex-direction: column; gap: 0.25rem; }

    .form-section {
      background: var(--color-surface); border: 1px solid var(--color-border);
      border-radius: 16px; padding: 1.5rem; margin-bottom: 1rem;
    }
    .section-label {
      display: flex; align-items: center; gap: 0.5rem;
      font-size: 0.95rem; font-weight: 600; color: var(--color-text-primary);
      margin: 0 0 1rem; font-family: 'Sora', sans-serif;
    }
    .section-icon { font-size: 20px; width: 20px; height: 20px; color: #6366f1; }
    .full-width { width: 100%; }
    .field-prefix { color: var(--color-text-muted); font-size: 20px; width: 20px; height: 20px; margin-right: 4px; }
    .form-row { display: flex; gap: 1rem; }
    .flex-field { flex: 1; }
    @media (max-width: 600px) { .form-row { flex-direction: column; gap: 0; } }

    .form-error-banner {
      display: flex; align-items: center; gap: 0.5rem;
      background: #fef2f2; color: #dc2626; border: 1px solid #fecaca;
      border-radius: 10px; padding: 0.75rem 1rem;
      font-size: 0.875rem; margin-bottom: 0.75rem;
    }
    .form-actions { display: flex; justify-content: flex-end; padding-top: 0.5rem; }
    .submit-btn {
      border-radius: 12px !important; font-size: 0.92rem; font-weight: 600;
      font-family: 'DM Sans', sans-serif; padding: 0 24px; height: 44px;
      background: linear-gradient(135deg, #6366f1, #7c3aed) !important;
      color: white !important; display: flex; align-items: center; gap: 0.4rem;
      box-shadow: 0 4px 14px rgba(99, 102, 241, 0.35);
    }
    .submit-btn:disabled { opacity: 0.6; box-shadow: none; }
    .btn-spinner ::ng-deep circle { stroke: white !important; }

    .success-card {
      background: var(--color-surface); border: 1px solid #bbf7d0;
      border-radius: 16px; padding: 2.5rem; text-align: center;
      display: flex; flex-direction: column; align-items: center; gap: 0.75rem;
    }
    .success-icon-wrap mat-icon { font-size: 48px; width: 48px; height: 48px; color: #16a34a; }
    .success-card h3 { font-size: 1.2rem; font-weight: 700; color: var(--color-text-primary); margin: 0; font-family: 'Sora', sans-serif; }
    .success-card p { font-size: 0.875rem; color: var(--color-text-muted); margin: 0; font-family: 'DM Sans', sans-serif; }
    .next-btn {
      border-radius: 12px !important; font-size: 0.92rem; font-weight: 600;
      font-family: 'DM Sans', sans-serif; padding: 0 24px; height: 44px; margin-top: 0.5rem;
      background: linear-gradient(135deg, #6366f1, #7c3aed) !important;
      color: white !important; display: flex; align-items: center; gap: 0.4rem;
    }
  `],
})
export class CompanyFormComponent {
  private readonly fb = inject(FormBuilder);
  private readonly companyApi = inject(CompanyApiService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly submitting = signal(false);
  readonly newCompanyId = signal<string | null>(null);
  readonly formError = signal<string | null>(null);

  readonly form = this.fb.group({
    name: ['', Validators.required],
    description: [''],
    website: [''],
    industry: [''],
    location: [''],
  });

  onSubmit(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.formError.set(null);
    this.submitting.set(true);
    const raw = this.form.getRawValue();
    this.companyApi.create({
      name: raw.name!,
      description: raw.description || undefined,
      website: raw.website || undefined,
      industry: raw.industry || undefined,
      location: raw.location || undefined,
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (company) => {
        this.newCompanyId.set(company.id);
        this.toast.success('Company created!');
        this.submitting.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.formError.set(err.status === 409 ? 'A company with this name already exists.' : 'Failed to create company. Please try again.');
        this.submitting.set(false);
      },
    });
  }

  goToPostJob(): void {
    this.router.navigate(['/recruiter/jobs/new'], { queryParams: { companyId: this.newCompanyId() } });
  }
}
