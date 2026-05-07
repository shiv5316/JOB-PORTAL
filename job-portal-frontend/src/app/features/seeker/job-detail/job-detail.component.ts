import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DecimalPipe, Location, SlicePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatDividerModule } from '@angular/material/divider';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { HttpErrorResponse } from '@angular/common/http';
import { JobApiService } from '@app/core/api/job-api.service';
import { CompanyApiService } from '@app/core/api/company-api.service';
import { ApplicationApiService } from '@app/core/api/application-api.service';
import { ResumeApiService } from '@app/core/api/resume-api.service';
import { ToastService } from '@app/core/services/toast.service';
import { AuthService } from '@app/core/services/auth.service';
import { Job, Company, CompanyReview, Resume } from '@app/core/models';
import { StatusBadgeComponent } from '@app/shared/components/status-badge/status-badge.component';
import { TimeAgoPipe } from '@app/shared/pipes/time-ago.pipe';

// ── Apply Dialog ──────────────────────────────────────────────────────────────
@Component({
  selector: 'app-apply-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatButtonModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatIconModule, MatSelectModule],
  template: `
    <h2 mat-dialog-title class="dialog-title">
      <mat-icon class="dialog-icon">send</mat-icon>
      Apply for this Job
    </h2>
    <mat-dialog-content>
      <form [formGroup]="form" class="dialog-form">
        <mat-form-field appearance="outline" class="full-width">
          <mat-label>Select Resume</mat-label>
          <mat-select formControlName="resumeId">
            <mat-option value="">No resume (cover letter only)</mat-option>
            @for (r of resumes(); track r.id) {
              <mat-option [value]="r.id">{{ r.title || 'Resume ' + r.id.substring(0,8) }}</mat-option>
            }
          </mat-select>
          <mat-hint>Attach a resume to strengthen your application</mat-hint>
        </mat-form-field>
        <mat-form-field appearance="outline" class="full-width">
          <mat-label>Cover Letter (optional)</mat-label>
          <textarea matInput formControlName="coverLetter" rows="6"
            placeholder="Tell the employer why you're a great fit for this role..."
            maxlength="2000"></textarea>
          <mat-hint align="end">{{ form.value.coverLetter?.length ?? 0 }}/2000</mat-hint>
          @if (form.controls.coverLetter.errors?.['maxlength']) {
            <mat-error>Cover letter cannot exceed 2000 characters.</mat-error>
          }
        </mat-form-field>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-stroked-button mat-dialog-close class="cancel-btn">Cancel</button>
      <button mat-flat-button (click)="submit()" [disabled]="form.invalid" class="submit-btn">
        <mat-icon>send</mat-icon>
        Submit Application
      </button>
    </mat-dialog-actions>
  `,
  styles: [`
    .dialog-title { display: flex; align-items: center; gap: 0.5rem; font-family: 'Sora', sans-serif; font-weight: 600; }
    .dialog-icon { color: #6366f1; }
    .dialog-form { padding-top: 0.5rem; display: flex; flex-direction: column; gap: 0.5rem; }
    .full-width { width: 100%; }
    .cancel-btn { border-radius: 10px !important; }
    .submit-btn {
      border-radius: 10px !important;
      background: linear-gradient(135deg, #6366f1, #7c3aed) !important;
      color: white !important; display: flex; align-items: center; gap: 0.35rem;
    }
  `],
})
export class ApplyDialogComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly resumeApi = inject(ResumeApiService);
  readonly dialogRef = inject(MatDialogRef<ApplyDialogComponent>);

  readonly resumes = signal<Resume[]>([]);

  readonly form = this.fb.group({
    resumeId: [''],
    coverLetter: ['', [Validators.maxLength(2000)]],
  });

  ngOnInit(): void {
    this.resumeApi.getMy().subscribe({
      next: (r) => this.resumes.set(r),
      error: () => {},
    });
  }

  submit(): void {
    if (this.form.valid) {
      this.dialogRef.close({ coverLetter: this.form.value.coverLetter ?? '', resumeId: this.form.value.resumeId || undefined });
    }
  }
}

// ── Review Dialog ─────────────────────────────────────────────────────────────
@Component({
  selector: 'app-review-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatButtonModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatIconModule],
  template: `
    <h2 mat-dialog-title class="dialog-title">
      <mat-icon class="dialog-icon">star</mat-icon>
      Write a Review
    </h2>
    <mat-dialog-content>
      <form [formGroup]="form" class="dialog-form">
        <mat-form-field appearance="outline" class="full-width">
          <mat-label>Rating (1–5)</mat-label>
          <input matInput type="number" formControlName="rating" min="1" max="5" placeholder="Enter a rating from 1 to 5" />
          @if (form.controls.rating.errors?.['required']) {
            <mat-error>Rating is required.</mat-error>
          }
          @if (form.controls.rating.errors?.['min'] || form.controls.rating.errors?.['max']) {
            <mat-error>Rating must be between 1 and 5.</mat-error>
          }
        </mat-form-field>
        <mat-form-field appearance="outline" class="full-width">
          <mat-label>Comment</mat-label>
          <textarea matInput formControlName="comment" rows="6"
            placeholder="Share your experience working at this company..."
            maxlength="1000"></textarea>
          <mat-hint align="end">{{ form.value.comment?.length ?? 0 }}/1000</mat-hint>
          @if (form.controls.comment.errors?.['required']) {
            <mat-error>Comment is required.</mat-error>
          }
          @if (form.controls.comment.errors?.['maxlength']) {
            <mat-error>Comment cannot exceed 1000 characters.</mat-error>
          }
        </mat-form-field>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-stroked-button mat-dialog-close class="cancel-btn">Cancel</button>
      <button mat-flat-button (click)="submit()" [disabled]="form.invalid" class="submit-btn">
        <mat-icon>star</mat-icon>
        Submit Review
      </button>
    </mat-dialog-actions>
  `,
  styles: [`
    .dialog-title {
      display: flex; align-items: center; gap: 0.5rem;
      font-family: 'Sora', sans-serif; font-weight: 600;
    }
    .dialog-icon { color: #f59e0b; }
    .dialog-form { padding-top: 0.5rem; display: flex; flex-direction: column; gap: 0.5rem; }
    .full-width { width: 100%; }
    .cancel-btn { border-radius: 10px !important; }
    .submit-btn {
      border-radius: 10px !important;
      background: linear-gradient(135deg, #6366f1, #7c3aed) !important;
      color: white !important;
      display: flex; align-items: center; gap: 0.35rem;
    }
  `],
})
export class ReviewDialogComponent {
  private readonly fb = inject(FormBuilder);
  readonly dialogRef = inject(MatDialogRef<ReviewDialogComponent>);

  readonly form = this.fb.group({
    rating: [null as number | null, [Validators.required, Validators.min(1), Validators.max(5)]],
    comment: ['', [Validators.required, Validators.maxLength(1000)]],
  });

  submit(): void {
    if (this.form.valid) {
      this.dialogRef.close({ rating: this.form.value.rating, comment: this.form.value.comment });
    }
  }
}

// ── Job Detail Component ──────────────────────────────────────────────────────
@Component({
  selector: 'app-job-detail',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DecimalPipe, SlicePipe, RouterLink,
    MatButtonModule, MatDialogModule, MatIconModule, MatDividerModule, MatProgressSpinnerModule,
    StatusBadgeComponent, TimeAgoPipe,
  ],
  template: `
    <!-- Back button -->
    <button mat-stroked-button (click)="goBack()" class="back-btn" id="job-detail-back">
      <mat-icon>arrow_back</mat-icon>
      Back to Jobs
    </button>

    @if (!job()) {
      <!-- Skeleton loading -->
      <div class="skeleton-wrap">
        <div class="skeleton skeleton-title"></div>
        <div class="skeleton skeleton-meta"></div>
        <div class="skeleton skeleton-body"></div>
        <div class="skeleton skeleton-body-sm"></div>
      </div>
    } @else {
      <div class="detail-layout">
        <!-- Main content -->
        <div class="detail-main">
          <!-- Job header card -->
          <div class="detail-card header-card">
            <div class="job-header">
              <div class="company-avatar-lg">
                {{ job()!.companyName?.charAt(0) ?? 'C' }}
              </div>
              <div class="header-info">
                <h1 class="detail-title">{{ job()!.title }}</h1>
                <p class="detail-company">{{ job()!.companyName }}</p>
              </div>
            </div>

            <div class="job-meta-row">
              <div class="meta-chip">
                <mat-icon>location_on</mat-icon>
                {{ job()!.location }}
              </div>
              <div class="meta-chip">
                <mat-icon>work</mat-icon>
                <app-status-badge [status]="job()!.jobType" />
              </div>
              @if (job()!.salaryMin || job()!.salaryMax) {
                <div class="meta-chip">
                  <mat-icon>payments</mat-icon>
                  ₹{{ job()!.salaryMin | number:'1.0-0' }} – ₹{{ job()!.salaryMax | number:'1.0-0' }}
                </div>
              }
              <div class="meta-chip">
                <mat-icon>schedule</mat-icon>
                Posted {{ job()!.postedAt | timeAgo }}
              </div>
            </div>
          </div>

          <!-- Description card -->
          <div class="detail-card">
            <h2 class="section-title">
              <mat-icon class="section-icon">description</mat-icon>
              Job Description
            </h2>
            <div class="description-content" [innerHTML]="job()!.description"></div>
          </div>

          <!-- Company info card -->
          @if (company()) {
            <div class="detail-card">
              <h2 class="section-title">
                <mat-icon class="section-icon">business</mat-icon>
                About {{ company()!.name }}
              </h2>
              @if (company()!.description) {
                <p class="company-desc">{{ company()!.description }}</p>
              }
              <div class="company-meta">
                @if (company()!.industry) {
                  <span class="company-meta-item">
                    <mat-icon>category</mat-icon> {{ company()!.industry }}
                  </span>
                }
                @if (company()!.location) {
                  <span class="company-meta-item">
                    <mat-icon>pin_drop</mat-icon> {{ company()!.location }}
                  </span>
                }
                @if (company()!.website) {
                  <a [href]="company()!.website" target="_blank" class="company-meta-item link">
                    <mat-icon>language</mat-icon> Website
                  </a>
                }
              </div>
              @if (isJobSeeker()) {
                <div class="review-action">
                  <button mat-stroked-button class="review-btn" (click)="openReviewDialog()" id="job-detail-write-review">
                    <mat-icon>rate_review</mat-icon>
                    Write a Review
                  </button>
                  @if (reviewError()) {
                    <div class="error-msg">
                      <mat-icon>info</mat-icon>
                      {{ reviewError() }}
                    </div>
                  }
                </div>
              }
            </div>
          }

          <!-- Company reviews -->
          @if (reviews().length > 0) {
            <div class="detail-card">
              <h2 class="section-title">
                <mat-icon class="section-icon">star</mat-icon>
                Employee Reviews ({{ reviews().length }})
              </h2>
              <div class="reviews-list">
                @for (review of reviews() | slice:0:3; track review.id) {
                  <div class="review-item">
                    <div class="review-header">
                      <div class="review-stars">
                        @for (s of [1,2,3,4,5]; track s) {
                          <mat-icon class="star-icon" [class.filled]="s <= review.rating">star</mat-icon>
                        }
                      </div>
                      <span class="review-date">{{ review.createdAt | timeAgo }}</span>
                    </div>
                    <p class="review-comment">{{ review.comment }}</p>
                  </div>
                }
              </div>
            </div>
          }
        </div>

        <!-- Sidebar -->
        <div class="detail-sidebar">
          <div class="apply-card">
            @if (alreadyApplied()) {
              <div class="applied-badge">
                <mat-icon>check_circle</mat-icon>
                Application Submitted
              </div>
              <p class="applied-hint">You've already applied to this position. Check your applications for status updates.</p>
              <a routerLink="/seeker/applications" mat-stroked-button class="sidebar-btn" id="job-detail-view-apps">
                View My Applications
              </a>
            } @else {
              <h3 class="apply-title">Interested in this role?</h3>
              <p class="apply-subtitle">Apply now and take the next step in your career.</p>
              @if (alreadyAppliedError()) {
                <div class="error-msg">
                  <mat-icon>info</mat-icon>
                  You've already applied to this job.
                </div>
              }
              <button mat-flat-button class="apply-main-btn" (click)="openApplyDialog()"
                      [disabled]="!isJobSeeker()" id="job-detail-apply">
                <mat-icon>send</mat-icon>
                Apply Now
              </button>
              @if (!isJobSeeker()) {
                <p class="role-hint">Sign in as a Job Seeker to apply.</p>
              }
            }
          </div>

          <!-- Quick info card -->
          <div class="info-card">
            <h4 class="info-title">Quick Info</h4>
            <div class="info-list">
              <div class="info-row">
                <span class="info-label">Job Type</span>
                <span class="info-value">{{ job()!.jobType }}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Location</span>
                <span class="info-value">{{ job()!.location }}</span>
              </div>
              @if (job()!.salaryMin || job()!.salaryMax) {
                <div class="info-row">
                  <span class="info-label">Salary Range</span>
                  <span class="info-value">₹{{ job()!.salaryMin | number:'1.0-0' }} – ₹{{ job()!.salaryMax | number:'1.0-0' }}</span>
                </div>
              }
              <div class="info-row">
                <span class="info-label">Posted</span>
                <span class="info-value">{{ job()!.postedAt | timeAgo }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    :host { display: block; }

    .back-btn {
      border-radius: 10px !important; margin-bottom: 1.25rem;
      font-family: 'DM Sans', sans-serif; font-size: 0.85rem;
      display: inline-flex; align-items: center; gap: 0.35rem;
    }

    /* Skeleton */
    .skeleton-wrap { display: flex; flex-direction: column; gap: 1rem; }
    .skeleton { border-radius: 12px; background: var(--color-surface-raised); animation: pulse 1.5s infinite; }
    .skeleton-title { height: 80px; }
    .skeleton-meta { height: 48px; width: 60%; }
    .skeleton-body { height: 200px; }
    .skeleton-body-sm { height: 120px; }
    @keyframes pulse { 0%,100% { opacity: 1; } 50% { opacity: 0.5; } }

    /* Layout */
    .detail-layout { display: grid; grid-template-columns: 1fr 320px; gap: 1.25rem; }
    @media (max-width: 900px) { .detail-layout { grid-template-columns: 1fr; } }

    .detail-card {
      background: var(--color-surface); border: 1px solid var(--color-border);
      border-radius: 16px; padding: 1.5rem; margin-bottom: 1rem;
    }

    /* Header card */
    .header-card { }
    .job-header { display: flex; align-items: center; gap: 1rem; margin-bottom: 1.25rem; }
    .company-avatar-lg {
      width: 56px; height: 56px; border-radius: 14px;
      background: linear-gradient(135deg, #eef2ff, #e0e7ff);
      color: #6366f1; font-weight: 700; font-size: 1.4rem;
      display: flex; align-items: center; justify-content: center;
      flex-shrink: 0; font-family: 'Sora', sans-serif;
    }
    .header-info { flex: 1; min-width: 0; }
    .detail-title {
      font-size: 1.4rem; font-weight: 700; color: var(--color-text-primary);
      margin: 0; font-family: 'Sora', sans-serif; letter-spacing: -0.01em;
    }
    .detail-company {
      font-size: 0.92rem; color: var(--color-text-muted);
      margin: 0.2rem 0 0; font-family: 'DM Sans', sans-serif;
    }

    .job-meta-row { display: flex; flex-wrap: wrap; gap: 0.5rem; }
    .meta-chip {
      display: inline-flex; align-items: center; gap: 0.3rem;
      padding: 0.35rem 0.75rem; border-radius: 8px;
      background: var(--color-surface-raised); font-size: 0.8rem;
      color: var(--color-text-muted); font-family: 'DM Sans', sans-serif;
    }
    .meta-chip mat-icon { font-size: 16px; width: 16px; height: 16px; }

    /* Section titles */
    .section-title {
      display: flex; align-items: center; gap: 0.5rem;
      font-size: 1.05rem; font-weight: 600; color: var(--color-text-primary);
      margin: 0 0 1rem; font-family: 'Sora', sans-serif;
    }
    .section-icon { font-size: 20px; width: 20px; height: 20px; color: #6366f1; }

    .description-content {
      font-size: 0.9rem; line-height: 1.7; color: var(--color-text-primary);
      font-family: 'DM Sans', sans-serif;
    }
    .description-content ::ng-deep p { margin-bottom: 0.75rem; }

    /* Company info */
    .company-desc {
      font-size: 0.88rem; line-height: 1.6; color: var(--color-text-muted);
      margin: 0 0 1rem; font-family: 'DM Sans', sans-serif;
    }
    .company-meta { display: flex; flex-wrap: wrap; gap: 1rem; }
    .company-meta-item {
      display: inline-flex; align-items: center; gap: 0.3rem;
      font-size: 0.82rem; color: var(--color-text-muted);
      font-family: 'DM Sans', sans-serif;
    }
    .company-meta-item mat-icon { font-size: 16px; width: 16px; height: 16px; }
    .company-meta-item.link { color: #6366f1; text-decoration: none; }
    .company-meta-item.link:hover { text-decoration: underline; }

    /* Reviews */
    .reviews-list { display: flex; flex-direction: column; gap: 1rem; }
    .review-item {
      padding: 0.75rem; border-radius: 10px;
      background: var(--color-surface-raised);
    }
    .review-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 0.4rem; }
    .review-stars { display: flex; gap: 1px; }
    .star-icon { font-size: 16px; width: 16px; height: 16px; color: #d1d5db; }
    .star-icon.filled { color: #f59e0b; }
    .review-date { font-size: 0.72rem; color: var(--color-text-muted); }
    .review-comment { font-size: 0.82rem; color: var(--color-text-primary); margin: 0; line-height: 1.5; }

    /* Sidebar */
    .detail-sidebar { position: sticky; top: 1.5rem; align-self: start; }
    .apply-card {
      background: var(--color-surface); border: 1px solid var(--color-border);
      border-radius: 16px; padding: 1.5rem; margin-bottom: 1rem;
    }
    .apply-title { font-size: 1rem; font-weight: 600; color: var(--color-text-primary); margin: 0 0 0.3rem; font-family: 'Sora', sans-serif; }
    .apply-subtitle { font-size: 0.82rem; color: var(--color-text-muted); margin: 0 0 1rem; font-family: 'DM Sans', sans-serif; }
    .apply-main-btn {
      width: 100%; height: 44px; border-radius: 12px !important;
      font-size: 0.95rem; font-weight: 600; font-family: 'DM Sans', sans-serif;
      background: linear-gradient(135deg, #6366f1, #7c3aed) !important;
      color: white !important; display: flex; align-items: center; justify-content: center; gap: 0.4rem;
      box-shadow: 0 4px 14px rgba(99, 102, 241, 0.35);
      transition: transform 0.15s, box-shadow 0.15s;
    }
    .apply-main-btn:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 6px 20px rgba(99, 102, 241, 0.45); }
    .apply-main-btn:disabled { opacity: 0.5; box-shadow: none; }
    .role-hint { font-size: 0.75rem; color: var(--color-text-muted); text-align: center; margin: 0.5rem 0 0; }

    .applied-badge {
      display: flex; align-items: center; gap: 0.5rem;
      padding: 0.75rem 1rem; border-radius: 10px;
      background: #f0fdf4; color: #16a34a;
      font-weight: 600; font-size: 0.9rem; font-family: 'DM Sans', sans-serif;
      margin-bottom: 0.75rem;
    }
    .applied-hint { font-size: 0.8rem; color: var(--color-text-muted); margin: 0 0 0.75rem; line-height: 1.4; }
    .sidebar-btn { width: 100%; border-radius: 10px !important; font-size: 0.85rem; }

    .error-msg {
      display: flex; align-items: center; gap: 0.4rem;
      padding: 0.6rem 0.75rem; border-radius: 8px;
      background: #fef2f2; color: #dc2626;
      font-size: 0.8rem; margin-bottom: 0.75rem;
    }
    .error-msg mat-icon { font-size: 16px; width: 16px; height: 16px; }

    .info-card {
      background: var(--color-surface); border: 1px solid var(--color-border);
      border-radius: 16px; padding: 1.25rem;
    }
    .info-title { font-size: 0.88rem; font-weight: 600; color: var(--color-text-primary); margin: 0 0 0.75rem; font-family: 'Sora', sans-serif; }
    .info-list { display: flex; flex-direction: column; gap: 0.5rem; }
    .info-row { display: flex; justify-content: space-between; align-items: center; }
    .info-label { font-size: 0.8rem; color: var(--color-text-muted); font-family: 'DM Sans', sans-serif; }
    .info-value { font-size: 0.8rem; color: var(--color-text-primary); font-weight: 500; font-family: 'DM Sans', sans-serif; }

    .review-action { margin-top: 1rem; display: flex; flex-direction: column; gap: 0.5rem; }
    .review-btn { border-radius: 10px !important; font-size: 0.85rem; display: inline-flex; align-items: center; gap: 0.35rem; }
  `],
})
export class JobDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly jobApi = inject(JobApiService);
  private readonly companyApi = inject(CompanyApiService);
  private readonly appApi = inject(ApplicationApiService);
  private readonly dialog = inject(MatDialog);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  readonly job = signal<Job | null>(null);
  readonly company = signal<Company | null>(null);
  readonly reviews = signal<CompanyReview[]>([]);
  readonly alreadyApplied = signal(false);
  readonly alreadyAppliedError = signal(false);
  readonly reviewError = signal<string | null>(null);

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id')!;
    this.jobApi.getById(id).subscribe(job => {
      this.job.set(job);
      if (job.companyId) {
        this.companyApi.getById(job.companyId).subscribe({
          next: (company) => this.company.set(company),
          error: () => {}
        });
        this.companyApi.getReviews(job.companyId).subscribe({
          next: (reviews) => this.reviews.set(reviews),
          error: () => {}
        });
      }
    });
    // Check if already applied
    if (this.isJobSeeker()) {
      this.appApi.getMy().subscribe({
        next: (apps) => {
          if (apps.some(a => a.jobId === id)) {
            this.alreadyApplied.set(true);
          }
        },
        error: () => {},
      });
    }
  }

  isJobSeeker(): boolean {
    return this.auth.currentUser()?.role === 'JobSeeker';
  }

  goBack(): void {
    this.location.back();
  }

  openApplyDialog(): void {
    const ref = this.dialog.open(ApplyDialogComponent, { width: '560px' });
    ref.afterClosed().subscribe((result: { coverLetter: string; resumeId?: string } | undefined) => {
      if (result === undefined) return;
      const jobId = this.job()!.id;
      this.appApi.create({ jobId, coverLetter: result.coverLetter, resumeId: result.resumeId }).subscribe({
        next: () => {
          this.alreadyApplied.set(true);
          this.toast.success('Application submitted successfully!');
        },
        error: (err: HttpErrorResponse) => {
          if (err.status === 409) {
            this.alreadyApplied.set(true);
            this.alreadyAppliedError.set(true);
          } else {
            this.toast.error('Failed to submit application. Please try again.');
          }
        },
      });
    });
  }

  openReviewDialog(): void {
    const ref = this.dialog.open(ReviewDialogComponent, { width: '480px' });
    ref.afterClosed().subscribe((payload: { rating: number; comment: string } | undefined) => {
      if (!payload || payload.rating == null || !payload.comment) return;
      this.companyApi.submitReview(this.job()!.companyId, payload).subscribe({
        next: (newReview) => {
          this.reviews.update(r => [...r, newReview]);
          this.reviewError.set(null);
          this.toast.success('Review submitted!');
        },
        error: (err: HttpErrorResponse) => {
          if (err.status === 409) {
            this.reviewError.set('You have already reviewed this company');
          } else {
            this.toast.error('Failed to submit review. Please try again.');
          }
        },
      });
    });
  }
}
