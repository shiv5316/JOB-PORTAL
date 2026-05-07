import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DatePipe, Location } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { ApplicationApiService } from '@app/core/api/application-api.service';
import { ResumeApiService } from '@app/core/api/resume-api.service';
import { PaymentApiService } from '@app/core/api/payment-api.service';
import { AuthApiService } from '@app/core/api/auth-api.service';
import { ToastService } from '@app/core/services/toast.service';
import { PageHeaderComponent } from '@app/shared/components/page-header/page-header.component';
import { StatusBadgeComponent } from '@app/shared/components/status-badge/status-badge.component';
import { InitialsPipe } from '@app/shared/pipes/initials.pipe';
import { Application, Resume, UnlockContactResponse } from '@app/core/models';

@Component({
  selector: 'app-candidate-profile',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, DatePipe, MatButtonModule, MatIconModule, PageHeaderComponent, StatusBadgeComponent, InitialsPipe],
  template: `
    <app-page-header title="Candidate Profile">
      <div actions>
        <button mat-stroked-button (click)="goBack()">← Back</button>
      </div>
    </app-page-header>

    @if (errorStatus() === 403) {
      <div class="err-card red">
        <p class="err-title">Access Denied</p>
        <p class="err-sub">You do not have permission to view this candidate profile.</p>
        <button mat-stroked-button (click)="goBack()">← Go Back</button>
      </div>
    } @else if (errorStatus() === 404) {
      <div class="err-card yellow">
        <p class="err-title">Not Found</p>
        <p class="err-sub">This candidate profile could not be found.</p>
        <button mat-stroked-button (click)="goBack()">← Go Back</button>
      </div>
    } @else if (loading()) {
      <div class="skeleton-wrap">
        <div class="skeleton h-24"></div>
        <div class="skeleton h-40"></div>
      </div>
    } @else if (application()) {
      <div class="profile-layout">

        <!-- Header Card -->
        <div class="card">
          <div class="candidate-header">
            <div class="avatar">
              {{ (application()!.applicantName || application()!.jobSeekerId || 'A') | initials }}
            </div>
            <div class="candidate-info">
              <h2 class="candidate-name">
                {{ application()!.applicantName || 'Applicant #' + application()!.jobSeekerId.substring(0, 8) }}
              </h2>
              <p class="candidate-meta">Applied {{ application()!.appliedAt | date:'mediumDate' }}</p>
            </div>
            <div class="ml-auto">
              <app-status-badge [status]="application()!.status" />
            </div>
          </div>

          <!-- Action buttons -->
          <div class="action-row">
            <button class="action-btn primary-btn" (click)="viewResume()" [disabled]="loadingResume() || !!unlockedResume()">
              <mat-icon>description</mat-icon>
              @if (loadingResume()) { Loading... }
              @else if (unlockedResume()) { Resume Loaded ✓ }
              @else if (!application()!.resumeId) { No Resume Attached }
              @else { View Resume }
            </button>
            <button class="action-btn accent-btn" [disabled]="shortlisted()" (click)="shortlistCandidate()">
              <mat-icon>{{ shortlisted() ? 'check_circle' : 'star' }}</mat-icon>
              {{ shortlisted() ? 'Shortlisted' : 'Shortlist' }}
            </button>
            <button class="action-btn" [disabled]="!!unlockedContact()" (click)="unlockContact()">
              <mat-icon>contact_phone</mat-icon>
              {{ unlockedContact() ? 'Contact Unlocked ✓' : 'Unlock Contact' }}
            </button>
          </div>

          @if (showInsufficientPoints()) {
            <div class="alert-banner red-banner">
              Insufficient points. <a routerLink="/recruiter/wallet" class="alert-link">Top up wallet →</a>
            </div>
          }
          @if (resumeError()) {
            <div class="alert-banner red-banner">{{ resumeError() }}</div>
          }
        </div>

        <!-- Unlocked Contact -->
        @if (unlockedContact()) {
          <div class="card contact-card">
            <h3 class="section-title">
              <mat-icon class="section-icon green-icon">contact_phone</mat-icon>
              Contact Information
            </h3>
            @if (unlockedContact()!.name) {
              <div class="contact-row">
                <mat-icon class="contact-icon">person</mat-icon>
                <span class="contact-name">{{ unlockedContact()!.name }}</span>
              </div>
            }
            @if (unlockedContact()!.contactInfo?.email) {
              <div class="contact-row">
                <mat-icon class="contact-icon">email</mat-icon>
                <span>{{ unlockedContact()!.contactInfo!.email }}</span>
              </div>
            }
            @if (unlockedContact()!.contactInfo?.phone) {
              <div class="contact-row">
                <mat-icon class="contact-icon">phone</mat-icon>
                <span>{{ unlockedContact()!.contactInfo!.phone }}</span>
              </div>
            }
            @if (unlockedContact()!.contactInfo?.linkedIn) {
              <div class="contact-row">
                <mat-icon class="contact-icon">link</mat-icon>
                <a [href]="unlockedContact()!.contactInfo!.linkedIn" target="_blank" class="contact-link">
                  {{ unlockedContact()!.contactInfo!.linkedIn }}
                </a>
              </div>
            }
            @if (!unlockedContact()!.name && !unlockedContact()!.contactInfo?.email && !unlockedContact()!.contactInfo?.phone && !unlockedContact()!.contactInfo?.linkedIn) {
              <p class="no-data">No contact details available for this candidate.</p>
            }
          </div>
        }

        <!-- Cover Letter -->
        @if (application()!.coverLetter) {
          <div class="card">
            <h3 class="section-title">
              <mat-icon class="section-icon">mail</mat-icon>
              Cover Letter
            </h3>
            <p class="cover-letter-text">{{ application()!.coverLetter }}</p>
          </div>
        }

        <!-- Resume -->
        @if (unlockedResume()) {
          <div class="card">
            <h3 class="section-title">
              <mat-icon class="section-icon">description</mat-icon>
              Resume — {{ unlockedResume()!.title }}
            </h3>

            @if (unlockedResume()!.isUploaded) {
              <!-- Uploaded PDF resume — offer download -->
              <div class="uploaded-resume-wrap">
                <div class="uploaded-resume-info">
                  <mat-icon class="pdf-icon">picture_as_pdf</mat-icon>
                  <div>
                    <p class="uploaded-resume-name">{{ unlockedResume()!.title }}</p>
                    <p class="uploaded-resume-hint">This resume was uploaded as a PDF file.</p>
                  </div>
                </div>
                <button class="action-btn primary-btn" (click)="downloadResumePdf()" [disabled]="downloadingPdf()">
                  <mat-icon>download</mat-icon>
                  {{ downloadingPdf() ? 'Downloading...' : 'Download PDF' }}
                </button>
              </div>
            } @else {
              <!-- Builder resume — show structured content -->
              @if (unlockedResume()!.summary) {
                <div class="resume-section">
                  <h4 class="resume-section-title">Summary</h4>
                  <div class="resume-text" [innerHTML]="unlockedResume()!.summary"></div>
                </div>
              }

              @if ((unlockedResume()!.experiences?.length ?? 0) > 0) {
                <div class="resume-section">
                  <h4 class="resume-section-title">Experience</h4>
                  @for (exp of unlockedResume()!.experiences; track exp.company) {
                    <div class="resume-entry">
                      <div class="resume-entry-header">
                        <span class="resume-entry-title">{{ exp.jobTitle }}</span>
                        <span class="resume-entry-sub">{{ exp.company }}</span>
                      </div>
                      <span class="resume-entry-date">{{ exp.startDate }} – {{ exp.endDate ?? 'Present' }}</span>
                      @if (exp.description) {
                        <div class="resume-text mt-1" [innerHTML]="exp.description"></div>
                      }
                    </div>
                  }
                </div>
              }

              @if ((unlockedResume()!.educations?.length ?? 0) > 0) {
                <div class="resume-section">
                  <h4 class="resume-section-title">Education</h4>
                  @for (edu of unlockedResume()!.educations; track edu.institution) {
                    <div class="resume-entry">
                      <div class="resume-entry-header">
                        <span class="resume-entry-title">{{ edu.degree }}@if (edu.fieldOfStudy) { in {{ edu.fieldOfStudy }} }</span>
                        <span class="resume-entry-sub">{{ edu.institution }}</span>
                      </div>
                      <span class="resume-entry-date">{{ edu.startDate }} – {{ edu.endDate ?? 'Present' }}</span>
                    </div>
                  }
                </div>
              }

              @if ((unlockedResume()!.skills?.length ?? 0) > 0) {
                <div class="resume-section">
                  <h4 class="resume-section-title">Skills</h4>
                  <div class="skills-wrap">
                    @for (skill of unlockedResume()!.skills; track skill.name) {
                      <span class="skill-chip">{{ skill.name }} <span class="skill-level">{{ skill.level }}</span></span>
                    }
                  </div>
                </div>
              }

              @if ((unlockedResume()!.projects?.length ?? 0) > 0) {
                <div class="resume-section">
                  <h4 class="resume-section-title">Projects</h4>
                  @for (proj of unlockedResume()!.projects; track proj.name) {
                    <div class="resume-entry">
                      <div class="resume-entry-header">
                        <span class="resume-entry-title">{{ proj.name }}</span>
                        @if (proj.url) {
                          <a [href]="proj.url" target="_blank" class="contact-link text-xs">View →</a>
                        }
                      </div>
                      @if (proj.description) {
                        <p class="resume-text">{{ proj.description }}</p>
                      }
                    </div>
                  }
                </div>
              }

              @if (!unlockedResume()!.summary && (unlockedResume()!.experiences?.length ?? 0) === 0 && (unlockedResume()!.skills?.length ?? 0) === 0) {
                <p class="no-data">No resume content available.</p>
              }
            }
          </div>
        }

        <!-- Status History -->
        @if (application()!.statusHistory?.length) {
          <div class="card">
            <h3 class="section-title">
              <mat-icon class="section-icon">history</mat-icon>
              Status History
            </h3>
            <div class="history-list">
              @for (entry of application()!.statusHistory; track entry.changedAt) {
                <div class="history-row">
                  <app-status-badge [status]="entry.status" />
                  <span class="history-date">{{ entry.changedAt | date:'medium' }}</span>
                  @if (entry.note) { <span class="history-note">— {{ entry.note }}</span> }
                </div>
              }
            </div>
          </div>
        }

      </div>
    }
  `,
  styles: [`
    :host { display: block; }

    .profile-layout { display: flex; flex-direction: column; gap: 1rem; max-width: 760px; }

    .card {
      background: var(--color-surface); border: 1px solid var(--color-border);
      border-radius: 16px; padding: 1.5rem;
    }

    /* Error states */
    .err-card { border-radius: 16px; padding: 2rem; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 0.5rem; }
    .red { background: #fef2f2; border: 1px solid #fecaca; }
    .yellow { background: #fffbeb; border: 1px solid #fde68a; }
    .err-title { font-weight: 600; font-size: 1rem; color: var(--color-text-primary); margin: 0; }
    .err-sub { font-size: 0.85rem; color: var(--color-text-muted); margin: 0; }

    /* Skeleton */
    .skeleton-wrap { display: flex; flex-direction: column; gap: 1rem; max-width: 760px; }
    .skeleton { border-radius: 12px; background: var(--color-surface-raised); animation: pulse 1.5s infinite; }
    @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.5} }

    /* Candidate header */
    .candidate-header { display: flex; align-items: center; gap: 1rem; margin-bottom: 1.25rem; }
    .avatar {
      width: 52px; height: 52px; border-radius: 50%; flex-shrink: 0;
      background: var(--color-accent); color: white;
      display: flex; align-items: center; justify-content: center;
      font-size: 1.2rem; font-weight: 700; font-family: 'Sora', sans-serif;
    }
    .candidate-info { flex: 1; min-width: 0; }
    .candidate-name { font-size: 1.05rem; font-weight: 600; color: var(--color-text-primary); margin: 0; font-family: 'Sora', sans-serif; }
    .candidate-meta { font-size: 0.8rem; color: var(--color-text-muted); margin: 0.2rem 0 0; font-family: 'DM Sans', sans-serif; }

    /* Action buttons */
    .action-row { display: flex; gap: 0.6rem; flex-wrap: wrap; }
    .action-btn {
      display: inline-flex; align-items: center; gap: 0.35rem;
      padding: 0 1rem; height: 36px; border-radius: 10px;
      font-size: 0.82rem; font-weight: 600; font-family: 'DM Sans', sans-serif;
      border: 1px solid var(--color-border); background: var(--color-surface);
      color: var(--color-text-primary); cursor: pointer; transition: all 0.15s;
    }
    .action-btn mat-icon { font-size: 17px; width: 17px; height: 17px; }
    .action-btn:hover:not(:disabled) { background: var(--color-surface-raised); border-color: #a5b4fc; }
    .action-btn:disabled { opacity: 0.5; cursor: not-allowed; }
    .primary-btn { background: linear-gradient(135deg,#6366f1,#7c3aed); color: white; border-color: transparent; }
    .primary-btn:hover:not(:disabled) { opacity: 0.9; background: linear-gradient(135deg,#6366f1,#7c3aed); }
    .accent-btn { border-color: #a5b4fc; color: #6366f1; }
    .accent-btn:hover:not(:disabled) { background: #eef2ff; }

    /* Alert banners */
    .alert-banner {
      margin-top: 0.75rem; padding: 0.6rem 0.85rem; border-radius: 8px;
      font-size: 0.82rem; font-family: 'DM Sans', sans-serif;
    }
    .red-banner { background: #fef2f2; color: #dc2626; border: 1px solid #fecaca; }
    .alert-link { font-weight: 600; text-decoration: underline; color: inherit; }

    /* Section titles */
    .section-title {
      display: flex; align-items: center; gap: 0.5rem;
      font-size: 0.95rem; font-weight: 600; color: var(--color-text-primary);
      margin: 0 0 1rem; font-family: 'Sora', sans-serif;
    }
    .section-icon { font-size: 20px; width: 20px; height: 20px; color: #6366f1; }
    .green-icon { color: #16a34a; }

    /* Contact card */
    .contact-card { border-color: #bbf7d0; background: #f0fdf4; }
    .contact-row { display: flex; align-items: center; gap: 0.6rem; margin-bottom: 0.5rem; font-size: 0.875rem; color: #166534; }
    .contact-icon { font-size: 18px; width: 18px; height: 18px; color: #16a34a; flex-shrink: 0; }
    .contact-link { color: #6366f1; text-decoration: underline; font-size: 0.875rem; }
    .contact-name { font-weight: 600; font-size: 0.95rem; color: #14532d; font-family: 'Sora', sans-serif; }
    .no-data { font-size: 0.82rem; color: var(--color-text-muted); margin: 0; }

    /* Cover letter */
    .cover-letter-text { font-size: 0.875rem; color: var(--color-text-primary); line-height: 1.7; white-space: pre-wrap; margin: 0; font-family: 'DM Sans', sans-serif; }

    /* Resume sections */
    .resume-section { margin-bottom: 1.25rem; }
    .resume-section:last-child { margin-bottom: 0; }
    .resume-section-title {
      font-size: 0.72rem; font-weight: 700; letter-spacing: 0.08em;
      text-transform: uppercase; color: var(--color-text-muted);
      margin: 0 0 0.6rem; font-family: 'DM Sans', sans-serif;
      padding-bottom: 0.4rem; border-bottom: 1px solid var(--color-border);
    }
    .resume-entry { margin-bottom: 0.75rem; }
    .resume-entry:last-child { margin-bottom: 0; }
    .resume-entry-header { display: flex; align-items: baseline; gap: 0.5rem; flex-wrap: wrap; }
    .resume-entry-title { font-size: 0.875rem; font-weight: 600; color: var(--color-text-primary); font-family: 'DM Sans', sans-serif; }
    .resume-entry-sub { font-size: 0.82rem; color: var(--color-text-muted); font-family: 'DM Sans', sans-serif; }
    .resume-entry-date { font-size: 0.75rem; color: var(--color-text-muted); display: block; margin-top: 0.1rem; }
    .resume-text { font-size: 0.82rem; color: var(--color-text-primary); line-height: 1.6; margin: 0; font-family: 'DM Sans', sans-serif; }
    .mt-1 { margin-top: 0.25rem; }

    /* Uploaded PDF resume */
    .uploaded-resume-wrap {
      display: flex; align-items: center; justify-content: space-between;
      gap: 1rem; flex-wrap: wrap;
      padding: 1rem; border-radius: 10px;
      background: var(--color-surface-raised); border: 1px solid var(--color-border);
    }
    .uploaded-resume-info { display: flex; align-items: center; gap: 0.75rem; }
    .pdf-icon { font-size: 32px; width: 32px; height: 32px; color: #dc2626; }
    .uploaded-resume-name { font-size: 0.9rem; font-weight: 600; color: var(--color-text-primary); margin: 0; font-family: 'DM Sans', sans-serif; }
    .uploaded-resume-hint { font-size: 0.75rem; color: var(--color-text-muted); margin: 0.15rem 0 0; font-family: 'DM Sans', sans-serif; }

    /* Skills */
    .skills-wrap { display: flex; flex-wrap: wrap; gap: 0.4rem; }
    .skill-chip {
      padding: 0.25rem 0.65rem; border-radius: 20px;
      background: var(--color-surface-raised); border: 1px solid var(--color-border);
      font-size: 0.78rem; color: var(--color-text-primary); font-family: 'DM Sans', sans-serif;
    }
    .skill-level { color: var(--color-text-muted); font-size: 0.72rem; }
    .history-list { display: flex; flex-direction: column; gap: 0.5rem; }
    .history-row { display: flex; align-items: center; gap: 0.75rem; }
    .history-date { font-size: 0.78rem; color: var(--color-text-muted); font-family: 'DM Sans', sans-serif; }
    .history-note { font-size: 0.78rem; color: var(--color-text-muted); font-family: 'DM Sans', sans-serif; }
  `],
})
export class CandidateProfileComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly appApi = inject(ApplicationApiService);
  private readonly resumeApi = inject(ResumeApiService);
  private readonly paymentApi = inject(PaymentApiService);
  private readonly authApi = inject(AuthApiService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly loading = signal(true);
  readonly loadingResume = signal(false);
  readonly application = signal<Application | null>(null);
  readonly showInsufficientPoints = signal(false);
  readonly shortlisted = signal(false);
  readonly errorStatus = signal<number | null>(null);
  readonly unlockedResume = signal<Resume | null>(null);
  readonly unlockedContact = signal<UnlockContactResponse | null>(null);
  readonly resumeError = signal<string | null>(null);
  readonly downloadingPdf = signal(false);

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id')!;
    this.appApi.getById(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (app: Application) => {
        this.application.set(app);
        this.shortlisted.set(app.status === 'Shortlisted');
        this.loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.errorStatus.set(err.status);
        if (err.status !== 403 && err.status !== 404) {
          this.toast.error('Failed to load candidate profile.');
        }
        this.loading.set(false);
      },
    });
  }

  viewResume(): void {
    const app = this.application();
    if (!app?.resumeId) {
      this.resumeError.set('This candidate did not attach a resume to their application.');
      return;
    }
    if (this.unlockedResume()) return; // already loaded

    this.loadingResume.set(true);
    this.resumeError.set(null);

    // View endpoint handles payment deduction automatically
    this.resumeApi.view(app.resumeId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (resume: Resume) => {
        this.unlockedResume.set(resume);
        this.loadingResume.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.loadingResume.set(false);
        if (err.status === 402) {
          this.showInsufficientPoints.set(true);
          this.resumeError.set(null);
        } else {
          this.resumeError.set('Failed to load resume. Please try again.');
        }
      },
    });
  }

  shortlistCandidate(): void {
    const app = this.application();
    if (!app) return;
    const doShortlist = () => {
      this.appApi.shortlist(app.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => {
          this.shortlisted.set(true);
          this.application.update(a => a ? { ...a, status: 'Shortlisted' } : a);
          this.toast.success('Candidate shortlisted!');
        },
        error: () => this.toast.error('Failed to shortlist candidate.'),
      });
    };
    if (app.status === 'Submitted') {
      this.appApi.updateStatus(app.id, 'Reviewed').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => { this.application.update(a => a ? { ...a, status: 'Reviewed' } : a); doShortlist(); },
        error: () => this.toast.error('Failed to update status.'),
      });
    } else {
      doShortlist();
    }
  }

  unlockContact(): void {
    const app = this.application();
    if (!app) return;
    const seekerId = app.applicantId ?? app.jobSeekerId;
    this.paymentApi.unlockContact({ jobSeekerId: seekerId })
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (res: UnlockContactResponse) => {
          // Fetch actual contact info from IdentityService
          this.authApi.getUserProfile(seekerId)
            .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
              next: (profile) => {
                this.unlockedContact.set({
                  ...res,
                  name: profile.displayName || profile.email,
                  contactInfo: { email: profile.email }
                });
                this.toast.success('Contact information unlocked!');
              },
              error: () => {
                // Still mark as unlocked even if profile fetch fails
                this.unlockedContact.set(res);
                this.toast.success('Contact unlocked. Profile details unavailable.');
              }
            });
        },
        error: (err: HttpErrorResponse) => {
          if (err.status === 402) this.showInsufficientPoints.set(true);
          else this.toast.error('Failed to unlock contact.');
        },
      });
  }

  downloadResumePdf(): void {
    const resume = this.unlockedResume();
    if (!resume) return;
    this.downloadingPdf.set(true);
    this.resumeApi.viewUploadedPdf(resume.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${resume.title}.pdf`;
        a.click();
        URL.revokeObjectURL(url);
        this.downloadingPdf.set(false);
      },
      error: () => {
        this.downloadingPdf.set(false);
        this.toast.error('Failed to download resume PDF.');
      },
    });
  }

  goBack(): void { this.location.back(); }

  parseCertifications(certifications: string | undefined): any[] {
    if (!certifications) return [];
    try { return JSON.parse(certifications); } catch { return []; }
  }
}