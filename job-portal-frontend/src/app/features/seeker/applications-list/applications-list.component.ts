import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatTableModule } from '@angular/material/table';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { ApplicationApiService } from '@app/core/api/application-api.service';
import { ToastService } from '@app/core/services/toast.service';
import { Application, ApplicationStatus } from '@app/core/models';
import { PageHeaderComponent } from '@app/shared/components/page-header/page-header.component';
import { StatusBadgeComponent } from '@app/shared/components/status-badge/status-badge.component';
import { EmptyStateComponent } from '@app/shared/components/empty-state/empty-state.component';
import { ConfirmDialogComponent } from '@app/shared/components/confirm-dialog/confirm-dialog.component';

@Component({
  selector: 'app-applications-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    RouterLink,
    FormsModule,
    MatTableModule,
    MatSelectModule,
    MatFormFieldModule,
    MatButtonModule,
    MatIconModule,
    MatDialogModule,
    PageHeaderComponent,
    StatusBadgeComponent,
    EmptyStateComponent,
  ],
  template: `
    <app-page-header title="My Applications" />

    @if (loading()) {
      <!-- Loading skeleton -->
      <div class="space-y-3">
        @for (_ of [1,2,3,4]; track $index) {
          <div class="h-12 rounded-lg bg-[var(--color-surface-raised)] animate-pulse"></div>
        }
      </div>
    } @else if (error()) {
      <!-- Error banner -->
      <div class="flex items-center gap-3 rounded-xl border border-red-300 bg-red-50 p-4 text-red-700">
        <mat-icon>error_outline</mat-icon>
        <span class="flex-1">Failed to load applications. Please try again.</span>
        <button mat-stroked-button color="warn" (click)="loadApplications()">Retry</button>
      </div>
    } @else {
      <!-- Status Filter -->
      <div class="mb-4 flex items-center gap-3">
        <mat-form-field appearance="outline" class="w-48">
          <mat-label>Filter by Status</mat-label>
          <mat-select [(ngModel)]="selectedStatus">
            <mat-option value="">All</mat-option>
            <mat-option value="Submitted">Submitted</mat-option>
            <mat-option value="Reviewed">Reviewed</mat-option>
            <mat-option value="Shortlisted">Shortlisted</mat-option>
            <mat-option value="Rejected">Rejected</mat-option>
            <mat-option value="Withdrawn">Withdrawn</mat-option>
          </mat-select>
        </mat-form-field>
      </div>

      @if (filteredApplications().length === 0) {
        <app-empty-state
          title="No Applications"
          message="You haven't applied to any jobs yet"
          actionLabel="Search Jobs"
          actionRoute="/seeker/jobs"
        />
      } @else {
        <div class="rounded-xl border border-[var(--color-border)] overflow-hidden">
          <table mat-table [dataSource]="filteredApplications()" class="w-full">
            <ng-container matColumnDef="jobTitle">
              <th mat-header-cell *matHeaderCellDef class="font-semibold">Job Title</th>
              <td mat-cell *matCellDef="let app">
                <a [routerLink]="['/seeker/applications', app.id]"
                   class="text-[var(--color-accent)] hover:underline font-medium">
                  {{ app.jobTitle }}
                </a>
              </td>
            </ng-container>

            <ng-container matColumnDef="company">
              <th mat-header-cell *matHeaderCellDef class="font-semibold">Company</th>
              <td mat-cell *matCellDef="let app">{{ app.companyName }}</td>
            </ng-container>

            <ng-container matColumnDef="appliedDate">
              <th mat-header-cell *matHeaderCellDef class="font-semibold">Applied Date</th>
              <td mat-cell *matCellDef="let app">{{ app.appliedAt | date:'mediumDate' }}</td>
            </ng-container>

            <ng-container matColumnDef="status">
              <th mat-header-cell *matHeaderCellDef class="font-semibold">Status</th>
              <td mat-cell *matCellDef="let app">
                <app-status-badge [status]="app.status" />
              </td>
            </ng-container>

            <ng-container matColumnDef="actions">
              <th mat-header-cell *matHeaderCellDef class="font-semibold">Actions</th>
              <td mat-cell *matCellDef="let app">
                @if (app.status === 'Submitted') {
                  <button mat-stroked-button color="warn" (click)="withdraw(app)">
                    Withdraw
                  </button>
                }
              </td>
            </ng-container>

            <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
            <tr mat-row *matRowDef="let row; columns: displayedColumns;"
                class="hover:bg-[var(--color-surface-raised)]"></tr>
          </table>
        </div>
      }
    }
  `,
})
export class ApplicationsListComponent implements OnInit {
  private readonly appApi = inject(ApplicationApiService);
  private readonly dialog = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);
  private readonly toast = inject(ToastService);

  readonly displayedColumns = ['jobTitle', 'company', 'appliedDate', 'status', 'actions'];
  readonly selectedStatus = signal<string>('');
  readonly applications = signal<Application[]>([]);
  readonly loading = signal(true);
  readonly error = signal(false);

  readonly filteredApplications = computed(() => {
    const status = this.selectedStatus();
    const apps = this.applications();
    if (!status) return apps;
    return apps.filter(a => a.status === status);
  });

  ngOnInit(): void {
    this.loadApplications();
  }

  loadApplications(): void {
    this.loading.set(true);
    this.error.set(false);
    this.appApi.getMy().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: apps => {
        this.applications.set(apps);
        this.loading.set(false);
      },
      error: () => {
        this.error.set(true);
        this.loading.set(false);
      },
    });
  }

  withdraw(app: Application): void {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Withdraw Application',
        message: `Are you sure you want to withdraw your application for "${app.jobTitle}"?`,
        confirmLabel: 'Withdraw',
      },
    });
    ref.afterClosed().subscribe((confirmed: boolean) => {
      if (!confirmed) return;
      this.appApi.withdraw(app.id).subscribe({
        next: () => {
          this.applications.update(list =>
            list.map(a => a.id === app.id ? { ...a, status: 'Withdrawn' as ApplicationStatus } : a)
          );
        },
        error: (err) => {
          if (err.status === 400) {
            this.toast.error('Cannot withdraw: application is no longer in Submitted state.');
          }
        },
      });
    });
  }
}
