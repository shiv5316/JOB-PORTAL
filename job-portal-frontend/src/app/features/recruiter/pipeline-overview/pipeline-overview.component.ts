import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { JobApiService } from '@app/core/api/job-api.service';
import { Job } from '@app/core/models';
import { PageHeaderComponent } from '@app/shared/components/page-header/page-header.component';
import { StatusBadgeComponent } from '@app/shared/components/status-badge/status-badge.component';

@Component({
  selector: 'app-pipeline-overview',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, DatePipe, MatButtonModule, MatIconModule, PageHeaderComponent, StatusBadgeComponent],
  template: `
    <app-page-header
      title="Hiring Pipeline"
      subtitle="Select a job to manage its applicant pipeline"
    />

    @if (loading()) {
      <div class="grid gap-3">
        @for (i of [1,2,3]; track i) {
          <div class="h-20 rounded-xl bg-[var(--color-surface-raised)] animate-pulse"></div>
        }
      </div>
    } @else if (jobs().length === 0) {
      <div class="empty-state">
        <mat-icon class="empty-icon">view_kanban</mat-icon>
        <h3>No jobs yet</h3>
        <p>Post a job first to start managing your pipeline.</p>
        <a routerLink="/recruiter/jobs/new" mat-flat-button class="post-btn">
          <mat-icon>add_circle</mat-icon>
          Post a Job
        </a>
      </div>
    } @else {
      <div class="jobs-grid">
        @for (job of jobs(); track job.id) {
          <div class="job-card" (click)="openPipeline(job.id)">
            <div class="job-card-left">
              <div class="job-avatar">{{ job.title?.charAt(0) ?? 'J' }}</div>
              <div class="job-info">
                <h3 class="job-title">{{ job.title }}</h3>
                <p class="job-meta">{{ job.location }} · Posted {{ job.postedAt | date:'mediumDate' }}</p>
              </div>
            </div>
            <div class="job-card-right">
              <app-status-badge [status]="job.status" />
              <div class="applicant-count">
                <mat-icon>people</mat-icon>
                {{ job.applicationCount ?? 0 }} applicants
              </div>
              <button mat-flat-button class="pipeline-btn" (click)="$event.stopPropagation(); openPipeline(job.id)">
                <mat-icon>view_kanban</mat-icon>
                View Pipeline
              </button>
            </div>
          </div>
        }
      </div>
    }
  `,
  styles: [`
    :host { display: block; }

    .empty-state {
      display: flex; flex-direction: column; align-items: center;
      justify-content: center; padding: 4rem 2rem; text-align: center;
      gap: 0.75rem;
    }
    .empty-icon { font-size: 48px; width: 48px; height: 48px; color: var(--color-text-muted); }
    .empty-state h3 { font-size: 1.1rem; font-weight: 600; color: var(--color-text-primary); margin: 0; font-family: 'Sora', sans-serif; }
    .empty-state p { font-size: 0.875rem; color: var(--color-text-muted); margin: 0; font-family: 'DM Sans', sans-serif; }
    .post-btn {
      border-radius: 10px !important; margin-top: 0.5rem;
      background: linear-gradient(135deg, #6366f1, #7c3aed) !important;
      color: white !important; display: flex; align-items: center; gap: 0.35rem;
    }

    .jobs-grid { display: flex; flex-direction: column; gap: 0.75rem; }

    .job-card {
      display: flex; align-items: center; justify-content: space-between;
      padding: 1rem 1.25rem; border-radius: 14px;
      background: var(--color-surface); border: 1px solid var(--color-border);
      cursor: pointer; transition: all 0.2s; gap: 1rem;
    }
    .job-card:hover {
      border-color: #a5b4fc;
      box-shadow: 0 4px 16px rgba(99, 102, 241, 0.08);
      transform: translateY(-1px);
    }

    .job-card-left { display: flex; align-items: center; gap: 0.85rem; flex: 1; min-width: 0; }

    .job-avatar {
      width: 44px; height: 44px; border-radius: 12px; flex-shrink: 0;
      background: linear-gradient(135deg, #eef2ff, #e0e7ff);
      color: #6366f1; font-weight: 700; font-size: 1.1rem;
      display: flex; align-items: center; justify-content: center;
      font-family: 'Sora', sans-serif;
    }

    .job-info { min-width: 0; }
    .job-title {
      font-size: 0.95rem; font-weight: 600; color: var(--color-text-primary);
      margin: 0; font-family: 'DM Sans', sans-serif;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .job-meta {
      font-size: 0.78rem; color: var(--color-text-muted);
      margin: 0.15rem 0 0; font-family: 'DM Sans', sans-serif;
    }

    .job-card-right {
      display: flex; align-items: center; gap: 0.75rem; flex-shrink: 0;
    }

    .applicant-count {
      display: inline-flex; align-items: center; gap: 0.25rem;
      font-size: 0.78rem; color: var(--color-text-muted);
      font-family: 'DM Sans', sans-serif;
    }
    .applicant-count mat-icon { font-size: 16px; width: 16px; height: 16px; }

    .pipeline-btn {
      border-radius: 10px !important; font-size: 0.82rem; font-weight: 600;
      font-family: 'DM Sans', sans-serif;
      background: linear-gradient(135deg, #6366f1, #7c3aed) !important;
      color: white !important; display: flex; align-items: center; gap: 0.3rem;
      height: 36px; padding: 0 14px;
    }
  `],
})
export class PipelineOverviewComponent implements OnInit {
  private readonly jobApi = inject(JobApiService);
  private readonly router = inject(Router);

  readonly jobs = signal<Job[]>([]);
  readonly loading = signal(true);

  ngOnInit(): void {
    this.jobApi.getMyJobs().subscribe({
      next: (jobs) => { this.jobs.set(jobs); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
  }

  openPipeline(jobId: string): void {
    this.router.navigate(['/recruiter/pipeline', jobId]);
  }
}
