import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { JobApiService } from '@app/core/api/job-api.service';
import { Job } from '@app/core/models';
import { PageHeaderComponent } from '@app/shared/components/page-header/page-header.component';
import { StatusBadgeComponent } from '@app/shared/components/status-badge/status-badge.component';
import { ConfirmDialogComponent } from '@app/shared/components/confirm-dialog/confirm-dialog.component';
import { ToastService } from '@app/core/services/toast.service';

@Component({
  selector: 'app-job-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, DatePipe, MatButtonModule, MatCardModule, MatIconModule, MatTableModule, MatDialogModule, PageHeaderComponent, StatusBadgeComponent],
  template: `
    <app-page-header title="My Jobs">
      <div actions>
        <a routerLink="/recruiter/jobs/new" mat-raised-button color="primary">Post New Job</a>
      </div>
    </app-page-header>

    @if (noCompany()) {
      <div class="rounded-xl border border-amber-200 bg-amber-50 p-6 text-center">
        <mat-icon class="text-amber-500 mb-2" style="font-size:40px;width:40px;height:40px">business</mat-icon>
        <h3 class="text-base font-semibold text-amber-800 mb-1">Company profile required</h3>
        <p class="text-sm text-amber-700 mb-4">You need to set up your company profile before posting jobs.</p>
        <a routerLink="/recruiter/company" mat-raised-button color="primary">Set up company</a>
      </div>
    } @else if (error()) {
      <mat-card class="p-6 text-center">
        <mat-icon class="text-[var(--color-text-muted)] mb-2">error_outline</mat-icon>
        <p class="text-[var(--color-text-muted)] mb-4">Failed to load jobs. Please try again.</p>
        <button mat-raised-button color="primary" (click)="loadJobs()">Retry</button>
      </mat-card>
    } @else if (jobs() === null) {
      <div class="space-y-3">
        @for (i of [1, 2, 3, 4]; track i) {
          <div class="h-12 rounded-xl bg-[var(--color-surface-raised)] animate-pulse"></div>
        }
      </div>
    } @else if (jobs()!.length === 0) {
      <div class="flex flex-col items-center justify-center py-16 text-center">
        <mat-icon class="text-5xl text-[var(--color-text-muted)] mb-4">work_outline</mat-icon>
        <h3 class="text-lg font-semibold text-[var(--color-text-primary)] mb-2">No jobs yet</h3>
        <p class="text-[var(--color-text-muted)] mb-6">Get started by posting your first job listing.</p>
        <a routerLink="/recruiter/jobs/new" mat-raised-button color="primary">Post your first job</a>
      </div>
    } @else {
      <div class="rounded-xl border border-[var(--color-border)] overflow-hidden">
        <table mat-table [dataSource]="jobs()!" class="w-full">
          <ng-container matColumnDef="title">
            <th mat-header-cell *matHeaderCellDef class="text-xs font-semibold text-[var(--color-text-muted)]">Title</th>
            <td mat-cell *matCellDef="let job">
              <div class="font-medium text-[var(--color-text-primary)]">{{ job.title }}</div>
              @if (job.companyName) {
                <div class="text-xs text-[var(--color-text-muted)] mt-0.5">{{ job.companyName }}</div>
              }
            </td>
          </ng-container>
          <ng-container matColumnDef="status">
            <th mat-header-cell *matHeaderCellDef class="text-xs font-semibold text-[var(--color-text-muted)]">Status</th>
            <td mat-cell *matCellDef="let job"><app-status-badge [status]="job.status ?? job.moderationStatus" /></td>
          </ng-container>
          <ng-container matColumnDef="applications">
            <th mat-header-cell *matHeaderCellDef class="text-xs font-semibold text-[var(--color-text-muted)]">Applications</th>
            <td mat-cell *matCellDef="let job" class="text-[var(--color-text-primary)]">{{ job.applicationCount ?? 0 }}</td>
          </ng-container>
          <ng-container matColumnDef="postedAt">
            <th mat-header-cell *matHeaderCellDef class="text-xs font-semibold text-[var(--color-text-muted)]">Posted Date</th>
            <td mat-cell *matCellDef="let job" class="text-[var(--color-text-muted)] text-sm">{{ (job.postedAt ?? job.createdAt) | date:'mediumDate' }}</td>
          </ng-container>
          <ng-container matColumnDef="actions">
            <th mat-header-cell *matHeaderCellDef></th>
            <td mat-cell *matCellDef="let job">
              <div class="flex gap-2 items-center">
                @if (job.status === 'Approved') {
                  <span class="text-xs text-[var(--color-text-muted)] italic px-2">Locked</span>
                } @else {
                  <a [routerLink]="['/recruiter/jobs', job.id, 'edit']" mat-stroked-button color="primary" class="text-xs">Edit</a>
                }
                <button mat-icon-button color="warn" (click)="deleteJob(job)" title="Delete job">
                  <mat-icon>delete_outline</mat-icon>
                </button>
              </div>
            </td>
          </ng-container>
          <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
          <tr mat-row *matRowDef="let row; columns: displayedColumns;" class="hover:bg-[var(--color-surface-raised)]"></tr>
        </table>
      </div>
    }
  `,
})
export class JobListComponent implements OnInit {
  private readonly jobApi = inject(JobApiService);
  private readonly dialog = inject(MatDialog);
  private readonly toast = inject(ToastService);

  readonly jobs = signal<Job[] | null>(null);
  readonly error = signal(false);
  readonly noCompany = signal(false);
  readonly displayedColumns = ['title', 'status', 'applications', 'postedAt', 'actions'];

  ngOnInit(): void {
    this.loadJobs();
  }

  loadJobs(): void {
    this.jobs.set(null);
    this.error.set(false);
    this.noCompany.set(false);
    this.jobApi.getMyJobs().subscribe({
      next: (jobs) => this.jobs.set(jobs),
      error: () => this.error.set(true),
    });
  }

  deleteJob(job: Job): void {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Delete Job',
        message: `Are you sure you want to delete "${job.title}"? This cannot be undone.`,
        confirmLabel: 'Delete',
      },
    });
    ref.afterClosed().subscribe((confirmed: boolean) => {
      if (!confirmed) return;
      this.jobApi.delete(job.id).subscribe({
        next: () => {
          this.jobs.update(list => list ? list.filter(j => j.id !== job.id) : list);
          this.toast.success('Job deleted.');
        },
        error: () => this.toast.error('Failed to delete job.'),
      });
    });
  }
}
