import {
  ChangeDetectionStrategy,
  Component,
  ViewChild,
  AfterViewInit,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatTableModule, MatTableDataSource } from '@angular/material/table';
import { MatPaginatorModule, MatPaginator, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { AdminApiService } from '@app/core/api/admin-api.service';
import { ToastService } from '@app/core/services/toast.service';
import { PageHeaderComponent } from '@app/shared/components/page-header/page-header.component';
import { StatusBadgeComponent } from '@app/shared/components/status-badge/status-badge.component';
import { ConfirmDialogComponent } from '@app/shared/components/confirm-dialog/confirm-dialog.component';
import { AdminUser, UserRole } from '@app/core/models';

@Component({
  selector: 'app-user-management',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    ReactiveFormsModule,
    MatTableModule,
    MatPaginatorModule,
    MatSelectModule,
    MatInputModule,
    MatFormFieldModule,
    MatButtonModule,
    MatDialogModule,
    PageHeaderComponent,
    StatusBadgeComponent,
  ],
  template: `
    <app-page-header title="User Management" />

    <!-- Filters -->
    <div class="flex items-center gap-4 mb-4 flex-wrap">
      <mat-form-field appearance="outline" class="w-full max-w-sm">
        <mat-label>Search by email</mat-label>
        <input matInput [formControl]="searchControl" placeholder="user@example.com" />
      </mat-form-field>
      <mat-form-field appearance="outline" style="width: 160px">
        <mat-label>Role</mat-label>
        <mat-select [formControl]="roleControl">
          <mat-option value="">All</mat-option>
          <mat-option value="JobSeeker">JobSeeker</mat-option>
          <mat-option value="Recruiter">Recruiter</mat-option>
          <mat-option value="Admin">Admin</mat-option>
        </mat-select>
      </mat-form-field>
    </div>

    @if (loading()) {
      <div class="space-y-3">
        @for (i of [1, 2, 3, 4, 5]; track i) {
          <div class="h-12 rounded-xl bg-[var(--color-surface-raised)] animate-pulse"></div>
        }
      </div>
    } @else if (error()) {
      <div class="rounded-xl border border-red-200 bg-red-50 p-6 flex items-center justify-between">
        <p class="text-sm text-red-700">{{ error() }}</p>
        <button mat-stroked-button (click)="loadUsers()">Retry</button>
      </div>
    } @else {
      <div class="rounded-xl border border-[var(--color-border)] overflow-hidden">
        <table mat-table [dataSource]="dataSource" class="w-full">

          <ng-container matColumnDef="email">
            <th mat-header-cell *matHeaderCellDef class="text-xs font-semibold text-[var(--color-text-muted)]">Email</th>
            <td mat-cell *matCellDef="let user" class="text-sm text-[var(--color-text-primary)]">{{ user.email }}</td>
          </ng-container>

          <ng-container matColumnDef="role">
            <th mat-header-cell *matHeaderCellDef class="text-xs font-semibold text-[var(--color-text-muted)]">Role</th>
            <td mat-cell *matCellDef="let user">
              <app-status-badge [status]="user.role" />
            </td>
          </ng-container>

          <ng-container matColumnDef="emailVerified">
            <th mat-header-cell *matHeaderCellDef class="text-xs font-semibold text-[var(--color-text-muted)]">Email Verified</th>
            <td mat-cell *matCellDef="let user" class="text-sm">
              @if (user.emailVerified) {
                <span class="text-green-600 font-medium">Yes</span>
              } @else {
                <span class="text-red-500 font-medium">No</span>
              }
            </td>
          </ng-container>

          <ng-container matColumnDef="status">
            <th mat-header-cell *matHeaderCellDef class="text-xs font-semibold text-[var(--color-text-muted)]">Status</th>
            <td mat-cell *matCellDef="let user">
              @if (user.isDeleted) {
                <span class="status-blocked">Blocked</span>
              } @else {
                <span class="status-active">Active</span>
              }
            </td>
          </ng-container>

          <ng-container matColumnDef="registeredAt">
            <th mat-header-cell *matHeaderCellDef class="text-xs font-semibold text-[var(--color-text-muted)]">Registered</th>
            <td mat-cell *matCellDef="let user" class="text-sm text-[var(--color-text-muted)]">{{ user.createdAt | date:'mediumDate' }}</td>
          </ng-container>

          <ng-container matColumnDef="actions">
            <th mat-header-cell *matHeaderCellDef class="text-xs font-semibold text-[var(--color-text-muted)]">Actions</th>
            <td mat-cell *matCellDef="let user">
              @if (user.isDeleted) {
                <button mat-stroked-button class="unblock-btn" (click)="onUnblock(user)">
                  Unblock
                </button>
              } @else {
                <button mat-stroked-button class="block-btn" (click)="onBlock(user)">
                  Block
                </button>
              }
            </td>
          </ng-container>

          <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
          <tr mat-row *matRowDef="let row; columns: displayedColumns;" [class.opacity-50]="row.isDeleted"></tr>
        </table>
        <mat-paginator
          [length]="totalCount()"
          [pageSizeOptions]="[10, 25, 50]"
          [pageSize]="pageSize"
          showFirstLastButtons
          (page)="onPage($event)"
        ></mat-paginator>
      </div>
    }
  `,
  styles: [`
    .status-active {
      display: inline-flex; align-items: center; gap: 0.3rem;
      font-size: 0.75rem; font-weight: 600; color: #16a34a;
      font-family: 'DM Sans', sans-serif;
    }
    .status-blocked {
      display: inline-flex; align-items: center; gap: 0.3rem;
      font-size: 0.75rem; font-weight: 600; color: #dc2626;
      font-family: 'DM Sans', sans-serif;
    }
    .block-btn {
      border-radius: 8px !important; font-size: 0.78rem !important;
      font-family: 'DM Sans', sans-serif; height: 32px;
      border-color: #fca5a5 !important; color: #dc2626 !important;
    }
    .block-btn:hover { background: #fef2f2 !important; }
    .unblock-btn {
      border-radius: 8px !important; font-size: 0.78rem !important;
      font-family: 'DM Sans', sans-serif; height: 32px;
      border-color: #86efac !important; color: #16a34a !important;
    }
    .unblock-btn:hover { background: #f0fdf4 !important; }
  `],
})
export class UserManagementComponent implements OnInit, AfterViewInit {
  private readonly adminApi = inject(AdminApiService);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);

  @ViewChild(MatPaginator) paginator!: MatPaginator;

  readonly searchControl = new FormControl('', { nonNullable: true });
  readonly roleControl = new FormControl<UserRole | ''>('', { nonNullable: true });

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly users = signal<AdminUser[]>([]);
  readonly totalCount = signal(0);
  readonly dataSource = new MatTableDataSource<AdminUser>([]);
  readonly displayedColumns = ['email', 'role', 'emailVerified', 'status', 'registeredAt', 'actions'];

  pageIndex = 0;
  pageSize = 10;

  ngOnInit(): void {
    this.searchControl.valueChanges.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(() => {
      this.pageIndex = 0;
      this.loadUsers();
    });

    this.roleControl.valueChanges.pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(() => {
      this.pageIndex = 0;
      this.loadUsers();
    });

    this.loadUsers();
  }

  ngAfterViewInit(): void {
    if (this.paginator) {
      this.dataSource.paginator = this.paginator;
    }
  }

  loadUsers(): void {
    this.loading.set(true);
    this.error.set(null);
    const role = this.roleControl.value || undefined;
    const search = this.searchControl.value || undefined;
    this.adminApi.getUsers({
      role: role as UserRole | undefined,
      search,
      page: this.pageIndex + 1,
      limit: this.pageSize,
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.users.set(res.items);
        this.totalCount.set(res.totalCount);
        this.dataSource.data = res.items;
        this.loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.error.set(err?.error?.message ?? 'Failed to load users.');
        this.loading.set(false);
      },
    });
  }

  onPage(event: PageEvent): void {
    this.pageIndex = event.pageIndex;
    this.pageSize = event.pageSize;
    this.loadUsers();
  }

  onRoleChange(user: AdminUser, newRole: string): void { /* kept for API compat */ }

  onBlock(user: AdminUser): void {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Block User',
        message: `Block ${user.email}? They will not be able to sign in.`,
        confirmLabel: 'Block',
      },
    });
    ref.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((confirmed: boolean) => {
      if (!confirmed) return;
      this.adminApi.blockUser(user.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => {
          this.users.update(list => list.map(u => u.id === user.id ? { ...u, isDeleted: true } : u));
          this.dataSource.data = this.users();
          this.toast.success(`${user.email} has been blocked.`);
        },
        error: (err: HttpErrorResponse) => {
          this.toast.error(err?.error?.message ?? 'Failed to block user.');
        },
      });
    });
  }

  onUnblock(user: AdminUser): void {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Unblock User',
        message: `Unblock ${user.email}? They will be able to sign in again.`,
        confirmLabel: 'Unblock',
      },
    });
    ref.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((confirmed: boolean) => {
      if (!confirmed) return;
      this.adminApi.unblockUser(user.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => {
          this.users.update(list => list.map(u => u.id === user.id ? { ...u, isDeleted: false } : u));
          this.dataSource.data = this.users();
          this.toast.success(`${user.email} has been unblocked.`);
        },
        error: (err: HttpErrorResponse) => {
          this.toast.error(err?.error?.message ?? 'Failed to unblock user.');
        },
      });
    });
  }

  onDelete(user: AdminUser): void { /* deprecated — use onBlock */ }
}
