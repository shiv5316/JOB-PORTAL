import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { JobApiService } from '@app/core/api/job-api.service';
import { PaymentApiService } from '@app/core/api/payment-api.service';
import { PageHeaderComponent } from '@app/shared/components/page-header/page-header.component';
import { StatusBadgeComponent } from '@app/shared/components/status-badge/status-badge.component';
import { PointsFormatPipe } from '@app/shared/pipes/points-format.pipe';

@Component({
  selector: 'app-recruiter-dashboard',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, MatButtonModule, PageHeaderComponent, StatusBadgeComponent, PointsFormatPipe],
  template: `
    <app-page-header title="Dashboard" />

    @if (!jobs() || !balance()) {
      <!-- Skeleton -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        @for (i of [1, 2, 3]; track i) {
          <div class="h-24 rounded-xl bg-[var(--color-surface-raised)] animate-pulse"></div>
        }
      </div>
      <div class="space-y-3">
        @for (i of [1, 2, 3]; track i) {
          <div class="h-16 rounded-xl bg-[var(--color-surface-raised)] animate-pulse"></div>
        }
      </div>
    } @else {
      <!-- Stats Row -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <div class="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <p class="text-xs text-[var(--color-text-muted)] mb-1">Active Jobs</p>
          <p class="text-2xl font-bold text-[var(--color-text-primary)]">{{ activeJobsCount() }}</p>
          @if (pendingJobsCount() > 0) {
            <p class="text-xs text-amber-500 mt-1">{{ pendingJobsCount() }} pending approval</p>
          }
        </div>
        <div class="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <p class="text-xs text-[var(--color-text-muted)] mb-1">Total Applications</p>
          <p class="text-2xl font-bold text-[var(--color-text-primary)]">{{ totalApplications() }}</p>
        </div>
        <div class="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <p class="text-xs text-[var(--color-text-muted)] mb-1">Wallet Balance</p>
          <p class="text-2xl font-bold text-[var(--color-text-primary)]">{{ balance()!.balance | pointsFormat }}</p>
        </div>
      </div>

      <!-- Recent Jobs -->
      <div>
        <h2 class="text-base font-semibold text-[var(--color-text-primary)] mb-3">Recent Jobs</h2>
        @if (recentJobs().length === 0) {
          <p class="text-sm text-[var(--color-text-muted)]">No jobs posted yet.</p>
        } @else {
          <div class="space-y-3">
            @for (job of recentJobs(); track job.id) {
              <div class="flex items-center justify-between rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
                <div class="flex items-center gap-3">
                  <div>
                    <p class="font-medium text-[var(--color-text-primary)]">{{ job.title }}</p>
                    <p class="text-xs text-[var(--color-text-muted)]">{{ job.applicationCount ?? 0 }} applications</p>
                  </div>
                  <app-status-badge [status]="job.status" />
                </div>
                <a [routerLink]="['/recruiter/pipeline', job.id]" mat-stroked-button color="primary" class="text-xs">
                  View Pipeline
                </a>
              </div>
            }
          </div>
        }
      </div>
    }
  `,
})
export class RecruiterDashboardComponent {
  private readonly jobApi = inject(JobApiService);
  private readonly paymentApi = inject(PaymentApiService);

  // Use getMyJobs — returns ALL jobs for this recruiter regardless of status
  readonly jobs = toSignal(this.jobApi.getMyJobs(), { initialValue: null });
  readonly balance = toSignal(this.paymentApi.getBalance(), { initialValue: null });

  readonly activeJobsCount = computed(() =>
    (this.jobs() ?? []).filter(j => j.status === 'Approved').length
  );
  readonly pendingJobsCount = computed(() =>
    (this.jobs() ?? []).filter(j => j.status === 'Pending').length
  );
  readonly totalApplications = computed(() =>
    (this.jobs() ?? []).reduce((sum, j) => sum + (j.applicationCount ?? 0), 0)
  );
  readonly recentJobs = computed(() => [...(this.jobs() ?? [])].slice(-3).reverse());
}
