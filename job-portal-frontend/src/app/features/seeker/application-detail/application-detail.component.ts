import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { Location } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { ApplicationApiService } from '@app/core/api/application-api.service';
import { Application } from '@app/core/models';
import { PageHeaderComponent } from '@app/shared/components/page-header/page-header.component';
import { StatusBadgeComponent } from '@app/shared/components/status-badge/status-badge.component';
import { ConfirmDialogComponent } from '@app/shared/components/confirm-dialog/confirm-dialog.component';
import { ToastService } from '@app/core/services/toast.service';

@Component({
  selector: 'app-application-detail',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, MatButtonModule, MatDialogModule, PageHeaderComponent, StatusBadgeComponent],
  template: `
    <div class="mb-4">
      <button mat-stroked-button (click)="goBack()">← Back</button>
    </div>

    @if (loading()) {
      <div class="space-y-4">
        @for (i of [1, 2, 3]; track i) {
          <div class="h-16 rounded-xl bg-[var(--color-surface-raised)] animate-pulse"></div>
        }
      </div>
    } @else if (errorStatus() === 403) {
      <div class="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 text-center">
        <p class="text-lg font-semibold text-[var(--color-text-primary)]">Access Denied</p>
        <p class="text-sm text-[var(--color-text-muted)] mt-1">You do not have permission to view this application.</p>
      </div>
    } @else if (errorStatus() === 404) {
      <div class="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 text-center">
        <p class="text-lg font-semibold text-[var(--color-text-primary)]">Not Found</p>
        <p class="text-sm text-[var(--color-text-muted)] mt-1">The application you are looking for does not exist.</p>
        <button mat-stroked-button class="mt-4" (click)="goBack()">← Go Back</button>
      </div>
    } @else if (!loading() && !errorStatus() && application()) {
      <app-page-header [title]="application()!.jobTitle ?? 'Application Detail'" />

      <div class="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 space-y-6">
        <!-- Header Info -->
        <div class="flex flex-wrap items-center gap-4">
          <div>
            <p class="text-sm text-[var(--color-text-muted)]">Company</p>
            <p class="font-medium text-[var(--color-text-primary)]">{{ application()!.companyName }}</p>
          </div>
          <div>
            <p class="text-sm text-[var(--color-text-muted)]">Applied Date</p>
            <p class="font-medium text-[var(--color-text-primary)]">{{ application()!.appliedAt | date:'mediumDate' }}</p>
          </div>
          <div>
            <p class="text-sm text-[var(--color-text-muted)]">Status</p>
            <app-status-badge [status]="application()!.status" />
          </div>
        </div>

        <!-- Cover Letter -->
        @if (application()!.coverLetter) {
          <div>
            <h3 class="text-sm font-semibold text-[var(--color-text-muted)] uppercase tracking-wide mb-2">Cover Letter</h3>
            <p class="text-[var(--color-text-primary)] whitespace-pre-wrap">{{ application()!.coverLetter }}</p>
          </div>
        }

        <!-- Status History -->
        @if (application()!.statusHistory?.length) {
          <div>
            <h3 class="text-sm font-semibold text-[var(--color-text-muted)] uppercase tracking-wide mb-3">Status History</h3>
            <div class="relative pl-4 border-l-2 border-[var(--color-border)] space-y-4">
              @for (entry of application()!.statusHistory; track entry.changedAt) {
                <div class="relative">
                  <div class="absolute -left-[1.35rem] top-1 w-3 h-3 rounded-full bg-[var(--color-accent)]"></div>
                  <div class="flex items-center gap-3">
                    <app-status-badge [status]="entry.status" />
                    <span class="text-xs text-[var(--color-text-muted)]">{{ entry.changedAt | date:'medium' }}</span>
                  </div>
                  @if (entry.note) {
                    <p class="text-sm text-[var(--color-text-muted)] mt-1">{{ entry.note }}</p>
                  }
                </div>
              }
            </div>
          </div>
        }

        <!-- Actions -->
        @if (application()!.status === 'Submitted') {
          <div class="pt-2">
            <button mat-stroked-button color="warn" (click)="withdraw()">
              Withdraw Application
            </button>
          </div>
        }
      </div>
    }
  `,
})
export class ApplicationDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly appApi = inject(ApplicationApiService);
  private readonly dialog = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);
  private readonly toast = inject(ToastService);

  readonly application = signal<Application | null>(null);
  readonly loading = signal(true);
  readonly errorStatus = signal<number | null>(null);

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id')!;
    this.loading.set(true);
    this.appApi.getById(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (app) => {
        this.loading.set(false);
        this.application.set(app);
      },
      error: (err: HttpErrorResponse) => {
        this.loading.set(false);
        this.errorStatus.set(err.status);
      },
    });
  }

  goBack(): void {
    this.location.back();
  }

  withdraw(): void {
    const app = this.application()!;
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Withdraw Application',
        message: `Are you sure you want to withdraw your application for "${app.jobTitle}"?`,
        confirmLabel: 'Withdraw',
      },
    });
    ref.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((confirmed: boolean) => {
      if (!confirmed) return;
      this.appApi.withdraw(app.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => {
          this.router.navigate(['/seeker/applications']);
        },
        error: (err: HttpErrorResponse) => {
          if (err.status === 400) {
            this.toast.error('Cannot withdraw: application is no longer in Submitted state.');
          } else {
            this.toast.error('Failed to withdraw application. Please try again.');
          }
        },
      });
    });
  }
}
