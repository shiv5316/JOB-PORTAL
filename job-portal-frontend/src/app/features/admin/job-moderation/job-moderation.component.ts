import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
  effect,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { AdminApiService } from '@app/core/api/admin-api.service';
import { JobApiService } from '@app/core/api/job-api.service';
import { ToastService } from '@app/core/services/toast.service';
import { PageHeaderComponent } from '@app/shared/components/page-header/page-header.component';
import { StatusBadgeComponent } from '@app/shared/components/status-badge/status-badge.component';
import { EmptyStateComponent } from '@app/shared/components/empty-state/empty-state.component';
import { ConfirmDialogComponent } from '@app/shared/components/confirm-dialog/confirm-dialog.component';
import { Job } from '@app/core/models';

@Component({
  selector: 'app-job-moderation',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    MatTableModule,
    MatButtonModule,
    MatDialogModule,
    PageHeaderComponent,
    StatusBadgeComponent,
    EmptyStateComponent,
  ],
  template: `
    <app-page-header title="Job Moderation" />

    @if (!queue()) {
      <div class="space-y-3">
        @for (i of [1, 2, 3, 4, 5]; track i) {
          <div class="h-12 rounded-xl bg-[var(--color-surface-raised)] animate-pulse"></div>
        }
      </div>
    } @else if (localQueue().length === 0) {
      <app-empty-state
        title="All clear!"
        message="No jobs pending moderation."
      />
    } @else {
      <div class="rounded-xl border border-[var(--color-border)] overflow-hidden">
        <table mat-table [dataSource]="localQueue()" class="w-full">

          <!-- Title Column -->
          <ng-container matColumnDef="title">
            <th mat-header-cell *matHeaderCellDef class="text-xs font-semibold text-[var(--color-text-muted)]">Title</th>
            <td mat-cell *matCellDef="let job">
              <div class="text-sm font-medium text-[var(--color-text-primary)]">{{ job.title }}</div>
            </td>
          </ng-container>

          <!-- Company Column -->
          <ng-container matColumnDef="company">
            <th mat-header-cell *matHeaderCellDef class="text-xs font-semibold text-[var(--color-text-muted)]">Company</th>
            <td mat-cell *matCellDef="let job" class="text-sm text-[var(--color-text-primary)] font-medium">
              {{ job.companyName || '—' }}
            </td>
          </ng-container>

          <!-- Posted Date Column -->
          <ng-container matColumnDef="postedAt">
            <th mat-header-cell *matHeaderCellDef class="text-xs font-semibold text-[var(--color-text-muted)]">Posted Date</th>
            <td mat-cell *matCellDef="let job" class="text-sm text-[var(--color-text-muted)]">{{ job.postedAt | date:'mediumDate' }}</td>
          </ng-container>

          <!-- Status Column -->
          <ng-container matColumnDef="status">
            <th mat-header-cell *matHeaderCellDef class="text-xs font-semibold text-[var(--color-text-muted)]">Status</th>
            <td mat-cell *matCellDef="let job">
              <app-status-badge [status]="job.status" />
            </td>
          </ng-container>

          <!-- Actions Column -->
          <ng-container matColumnDef="actions">
            <th mat-header-cell *matHeaderCellDef class="text-xs font-semibold text-[var(--color-text-muted)]">Actions</th>
            <td mat-cell *matCellDef="let job">
              <div class="flex items-center gap-2">
                <button
                  mat-stroked-button
                  color="primary"
                  class="text-xs"
                  [disabled]="job.status === 'Approved'"
                  (click)="onApprove(job)"
                >
                  Approve
                </button>
                <button
                  mat-stroked-button
                  color="warn"
                  class="text-xs"
                  [disabled]="job.status === 'Flagged'"
                  (click)="onFlag(job)"
                >
                  Flag
                </button>
              </div>
            </td>
          </ng-container>

          <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
          <tr mat-row *matRowDef="let row; columns: displayedColumns;"></tr>
        </table>
      </div>
    }
  `,
})
export class JobModerationComponent {
  private readonly adminApi = inject(AdminApiService);
  private readonly jobApi = inject(JobApiService);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(MatDialog);

  readonly queue = toSignal(this.adminApi.getModerationQueue(), { initialValue: null });
  readonly localQueue = signal<Job[]>([]);
  readonly displayedColumns = ['title', 'company', 'postedAt', 'status', 'actions'];

  constructor() {
    effect(() => {
      const loaded = this.queue();
      if (loaded) {
        this.localQueue.set(loaded);
      }
    });
  }

  onApprove(job: Job): void {
    const originalStatus = job.status;
    this.localQueue.update(list =>
      list.map(j => j.id === job.id ? { ...j, status: 'Approved' as const } : j)
    );
    this.jobApi.updateStatus(job.id, 'Approved').subscribe({
      next: () => this.toast.success('Job approved'),
      error: () => {
        this.localQueue.update(list =>
          list.map(j => j.id === job.id ? { ...j, status: originalStatus } : j)
        );
        this.toast.error('Failed to approve job');
      },
    });
  }

  onFlag(job: Job): void {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Flag Job',
        message: `Are you sure you want to flag "${job.title}"?`,
        confirmLabel: 'Flag',
      },
    });
    ref.afterClosed().subscribe((confirmed: boolean) => {
      if (!confirmed) return;
      const originalStatus = job.status;
      this.localQueue.update(list =>
        list.map(j => j.id === job.id ? { ...j, status: 'Flagged' as const } : j)
      );
      this.jobApi.updateStatus(job.id, 'Flagged').subscribe({
        next: () => this.toast.success('Job flagged'),
        error: () => {
          this.localQueue.update(list =>
            list.map(j => j.id === job.id ? { ...j, status: originalStatus } : j)
          );
          this.toast.error('Failed to flag job');
        },
      });
    });
  }
}
