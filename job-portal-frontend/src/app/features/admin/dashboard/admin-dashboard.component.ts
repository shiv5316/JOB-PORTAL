import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AdminApiService } from '@app/core/api/admin-api.service';
import { PaymentApiService } from '@app/core/api/payment-api.service';
import { PageHeaderComponent } from '@app/shared/components/page-header/page-header.component';
import { AdminStats, AuditLog, RevenueReportItem } from '@app/core/models';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, DecimalPipe, MatButtonModule, PageHeaderComponent],
  template: `
    <app-page-header title="Dashboard" />

    <!-- Stats Section -->
    @if (statsLoading()) {
      <div class="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
        @for (i of [1, 2, 3, 4]; track i) {
          <div class="h-24 rounded-xl bg-[var(--color-surface-raised)] animate-pulse"></div>
        }
      </div>
    } @else if (statsError()) {
      <div class="rounded-xl border border-red-200 bg-red-50 p-4 mb-8 flex items-center justify-between">
        <p class="text-sm text-red-700">{{ statsError() }}</p>
        <button mat-stroked-button (click)="loadStats()">Retry</button>
      </div>
    } @else if (stats()) {
      <div class="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
        <div class="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <p class="text-xs text-[var(--color-text-muted)] mb-1">Total Users</p>
          <p class="text-2xl font-bold text-[var(--color-text-primary)]">{{ stats()!.totalUsers }}</p>
        </div>
        <div class="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <p class="text-xs text-[var(--color-text-muted)] mb-1">Total Jobs</p>
          <p class="text-2xl font-bold text-[var(--color-text-primary)]">{{ stats()!.totalJobs }}</p>
        </div>
        <div class="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <p class="text-xs text-[var(--color-text-muted)] mb-1">Total Applications</p>
          <p class="text-2xl font-bold text-[var(--color-text-primary)]">{{ stats()!.totalApplications }}</p>
        </div>
        <div class="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <p class="text-xs text-[var(--color-text-muted)] mb-1">Total Revenue</p>
          <p class="text-2xl font-bold text-[var(--color-text-primary)]">₹{{ stats()!.totalRevenue | number:'1.0-0' }}</p>
        </div>
      </div>
    }

    <!-- Revenue Section -->
    @if (revenueLoading()) {
      <div class="h-48 rounded-xl bg-[var(--color-surface-raised)] animate-pulse mb-8"></div>
    } @else if (revenueError()) {
      <div class="rounded-xl border border-red-200 bg-red-50 p-4 mb-8 flex items-center justify-between">
        <p class="text-sm text-red-700">{{ revenueError() }}</p>
        <button mat-stroked-button (click)="loadRevenue()">Retry</button>
      </div>
    } @else if (revenue() && revenue()!.length > 0) {
      <div class="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 mb-8">
        <h2 class="text-base font-semibold text-[var(--color-text-primary)] mb-4">Revenue (Last 30 Days)</h2>
        <div class="overflow-hidden rounded-lg border border-[var(--color-border)]">
          <table class="w-full text-sm">
            <thead>
              <tr class="bg-[var(--color-surface-raised)]">
                <th class="text-left px-4 py-2 text-xs font-semibold text-[var(--color-text-muted)]">Date</th>
                <th class="text-right px-4 py-2 text-xs font-semibold text-[var(--color-text-muted)]">Transactions</th>
                <th class="text-right px-4 py-2 text-xs font-semibold text-[var(--color-text-muted)]">Revenue (₹)</th>
              </tr>
            </thead>
            <tbody>
              @for (item of revenue()!; track item.date) {
                <tr class="border-t border-[var(--color-border)] hover:bg-[var(--color-surface-raised)]">
                  <td class="px-4 py-2 text-[var(--color-text-primary)]">{{ item.date | date:'mediumDate' }}</td>
                  <td class="px-4 py-2 text-right text-[var(--color-text-muted)]">{{ item.count }}</td>
                  <td class="px-4 py-2 text-right font-semibold text-green-600">₹{{ item.totalAmount | number:'1.0-0' }}</td>
                </tr>
              }
            </tbody>
            <tfoot>
              <tr class="border-t-2 border-[var(--color-border)] bg-[var(--color-surface-raised)]">
                <td class="px-4 py-2 text-xs font-semibold text-[var(--color-text-muted)]">Total</td>
                <td class="px-4 py-2 text-right text-xs font-semibold text-[var(--color-text-muted)]">
                  {{ totalTransactions() }}
                </td>
                <td class="px-4 py-2 text-right font-bold text-[var(--color-text-primary)]">
                  ₹{{ stats()?.totalRevenue | number:'1.0-0' }}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    } @else if (revenue() && revenue()!.length === 0) {
      <div class="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 mb-8 text-center">
        <p class="text-sm text-[var(--color-text-muted)]">No revenue yet. Revenue appears here once recruiters top up their wallets.</p>
      </div>
    }

    <!-- Audit Logs Section -->
    @if (auditLogsLoading()) {
      <div class="space-y-3">
        @for (i of [1, 2, 3, 4, 5]; track i) {
          <div class="h-12 rounded-xl bg-[var(--color-surface-raised)] animate-pulse"></div>
        }
      </div>
    } @else if (auditLogsError()) {
      <div class="rounded-xl border border-red-200 bg-red-50 p-4 flex items-center justify-between">
        <p class="text-sm text-red-700">{{ auditLogsError() }}</p>
        <button mat-stroked-button (click)="loadAuditLogs()">Retry</button>
      </div>
    } @else {
      <div>
        <h2 class="text-base font-semibold text-[var(--color-text-primary)] mb-3">Recent Audit Logs</h2>
        @if (!auditLogs() || auditLogs()!.items.length === 0) {
          <p class="text-sm text-[var(--color-text-muted)]">No audit logs found.</p>
        } @else {
          <div class="rounded-xl border border-[var(--color-border)] overflow-hidden">
            @for (log of auditLogs()!.items; track log.id) {
              <div class="flex items-center justify-between px-4 py-3 border-b border-[var(--color-border)] last:border-b-0 bg-[var(--color-surface)]">
                <div class="flex items-center gap-3">
                  <span class="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-indigo-50 text-indigo-700">
                    {{ log.action }}
                  </span>
                  <span class="text-xs text-[var(--color-text-muted)]">
                    {{ log.targetType }}{{ log.targetId ? ' · ' + log.targetId.substring(0, 8) + '…' : '' }}
                  </span>
                </div>
                <p class="text-xs text-[var(--color-text-muted)] shrink-0 ml-4">{{ log.createdAt | date:'medium' }}</p>
              </div>
            }
          </div>
        }
      </div>
    }
  `,
})
export class AdminDashboardComponent implements OnInit {
  private readonly adminApi = inject(AdminApiService);
  private readonly paymentApi = inject(PaymentApiService);
  private readonly destroyRef = inject(DestroyRef);

  readonly stats = signal<AdminStats | null>(null);
  readonly statsLoading = signal(true);
  readonly statsError = signal<string | null>(null);

  readonly revenue = signal<RevenueReportItem[] | null>(null);
  readonly revenueLoading = signal(true);
  readonly revenueError = signal<string | null>(null);

  readonly auditLogs = signal<{ items: AuditLog[]; totalCount: number } | null>(null);
  readonly auditLogsLoading = signal(true);
  readonly auditLogsError = signal<string | null>(null);

  readonly maxRevenue = computed(() => {
    const items = this.revenue() ?? [];
    return items.length > 0 ? Math.max(...items.map(i => i.totalAmount)) : 0;
  });

  readonly totalTransactions = computed(() =>
    (this.revenue() ?? []).reduce((sum, i) => sum + i.count, 0)
  );

  ngOnInit(): void {
    this.loadStats();
    this.loadRevenue();
    this.loadAuditLogs();
  }

  loadStats(): void {
    this.statsLoading.set(true);
    this.statsError.set(null);
    this.adminApi.getStats().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => { this.stats.set(data); this.statsLoading.set(false); },
      error: (err) => { this.statsError.set(err?.error?.message ?? 'Failed to load stats.'); this.statsLoading.set(false); },
    });
  }

  loadRevenue(): void {
    this.revenueLoading.set(true);
    this.revenueError.set(null);
    this.paymentApi.getAdminRevenue().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => { this.revenue.set(data); this.revenueLoading.set(false); },
      error: (err) => { this.revenueError.set(err?.error?.message ?? 'Failed to load revenue.'); this.revenueLoading.set(false); },
    });
  }

  loadAuditLogs(): void {
    this.auditLogsLoading.set(true);
    this.auditLogsError.set(null);
    this.adminApi.getAuditLogs({ page: 1, limit: 5 }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => { this.auditLogs.set(data); this.auditLogsLoading.set(false); },
      error: (err) => { this.auditLogsError.set(err?.error?.message ?? 'Failed to load audit logs.'); this.auditLogsLoading.set(false); },
    });
  }
}
