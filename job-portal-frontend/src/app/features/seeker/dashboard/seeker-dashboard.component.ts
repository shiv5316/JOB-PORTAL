import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ApplicationApiService } from '@app/core/api/application-api.service';
import { PageHeaderComponent } from '@app/shared/components/page-header/page-header.component';
import { StatusBadgeComponent } from '@app/shared/components/status-badge/status-badge.component';
import { TimeAgoPipe } from '@app/shared/pipes/time-ago.pipe';

@Component({
  selector: 'app-seeker-dashboard',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, MatButtonModule, PageHeaderComponent, StatusBadgeComponent, TimeAgoPipe],
  template: `
    <app-page-header title="Dashboard" />

    @if (!applications()) {
      <div class="space-y-4">
        @for (i of [1, 2, 3]; track i) {
          <div class="h-24 rounded-xl bg-[var(--color-surface-raised)] animate-pulse"></div>
        }
      </div>
    } @else {
      <!-- Stats Row -->
      <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <div class="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <p class="text-xs text-[var(--color-text-muted)] mb-1">Total Applications</p>
          <p class="text-2xl font-bold text-[var(--color-text-primary)]">{{ totalCount() }}</p>
        </div>
        <div class="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <p class="text-xs text-[var(--color-text-muted)] mb-1">In Review</p>
          <p class="text-2xl font-bold text-[var(--color-text-primary)]">{{ reviewedCount() }}</p>
        </div>
        <div class="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <p class="text-xs text-[var(--color-text-muted)] mb-1">Shortlisted</p>
          <p class="text-2xl font-bold text-[var(--color-text-primary)]">{{ shortlistedCount() }}</p>
        </div>
        <div class="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <p class="text-xs text-[var(--color-text-muted)] mb-1">Rejected</p>
          <p class="text-2xl font-bold text-[var(--color-text-primary)]">{{ rejectedCount() }}</p>
        </div>
      </div>

      <!-- Recent Applications -->
      <div class="mb-8">
        <h2 class="text-base font-semibold text-[var(--color-text-primary)] mb-3">Recent Applications</h2>
        @if (recentApplications().length === 0) {
          <p class="text-sm text-[var(--color-text-muted)]">No applications yet.</p>
        } @else {
          <div class="space-y-3">
            @for (app of recentApplications(); track app.id) {
              <a [routerLink]="['/seeker/applications']"
                 class="flex items-center justify-between rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 hover:bg-[var(--color-surface-raised)] transition-colors no-underline">
                <div class="min-w-0 flex-1">
                  <p class="font-medium text-[var(--color-text-primary)] truncate">
                    {{ app.jobTitle || 'Job #' + app.jobId.substring(0, 8) }}
                  </p>
                  <p class="text-xs text-[var(--color-text-muted)]">
                    {{ app.companyName || '—' }} · {{ app.appliedAt | timeAgo }}
                  </p>
                </div>
                <app-status-badge [status]="app.status" />
              </a>
            }
          </div>
        }
      </div>

      <!-- Quick Actions -->
      <div>
        <h2 class="text-base font-semibold text-[var(--color-text-primary)] mb-3">Quick Actions</h2>
        <div class="flex gap-3">
          <a routerLink="/seeker/jobs" mat-raised-button color="primary">Search Jobs</a>
          <a routerLink="/seeker/resumes/builder" mat-stroked-button color="primary">Build Resume</a>
        </div>
      </div>
    }
  `,
})
export class SeekerDashboardComponent {
  private readonly appApi = inject(ApplicationApiService);

  readonly applications = toSignal(this.appApi.getMy(), { initialValue: [] });

  readonly totalCount = computed(() => this.applications().length);
  readonly reviewedCount = computed(() => this.applications().filter(a => a.status === 'Reviewed').length);
  readonly shortlistedCount = computed(() => this.applications().filter(a => a.status === 'Shortlisted').length);
  readonly rejectedCount = computed(() => this.applications().filter(a => a.status === 'Rejected').length);
  readonly recentApplications = computed(() => [...this.applications()].slice(-3).reverse());
}
