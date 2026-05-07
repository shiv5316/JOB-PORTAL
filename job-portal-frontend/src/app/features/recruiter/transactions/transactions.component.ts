import {
  ChangeDetectionStrategy,
  Component,
  ViewChild,
  AfterViewInit,
  DestroyRef,
  inject,
  signal,
  computed,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatTableModule, MatTableDataSource } from '@angular/material/table';
import { MatPaginatorModule, MatPaginator } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { PaymentApiService } from '@app/core/api/payment-api.service';
import { PageHeaderComponent } from '@app/shared/components/page-header/page-header.component';
import { PointsFormatPipe } from '@app/shared/pipes/points-format.pipe';
import { Transaction } from '@app/core/models';

@Component({
  selector: 'app-transactions',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, FormsModule, MatButtonModule, MatTableModule, MatPaginatorModule, MatSelectModule, MatFormFieldModule, MatIconModule, PageHeaderComponent, PointsFormatPipe],
  template: `
    <app-page-header title="Transaction History" />

    <!-- Filter -->
    <div class="filter-bar">
      <mat-form-field appearance="outline" class="filter-field">
        <mat-label>Filter by Type</mat-label>
        <mat-select [(ngModel)]="typeFilterValue" (ngModelChange)="typeFilter.set($event)">
          <mat-option value="">All Transactions</mat-option>
          <mat-option value="Credit">
            <mat-icon style="color:#16a34a;font-size:16px;vertical-align:middle">arrow_downward</mat-icon>
            Credit (Top-up)
          </mat-option>
          <mat-option value="Debit">
            <mat-icon style="color:#dc2626;font-size:16px;vertical-align:middle">arrow_upward</mat-icon>
            Debit (Spent)
          </mat-option>
        </mat-select>
      </mat-form-field>
      <span class="filter-count">{{ filteredTransactions().length }} transaction{{ filteredTransactions().length !== 1 ? 's' : '' }}</span>
    </div>

    @if (loading()) {
      <div class="space-y-3">
        @for (i of [1, 2, 3, 4, 5]; track i) {
          <div class="h-12 rounded-xl bg-[var(--color-surface-raised)] animate-pulse"></div>
        }
      </div>
    } @else if (error()) {
      <div class="rounded-xl border border-red-200 bg-red-50 p-6 text-center space-y-3">
        <p class="text-sm text-red-700">Failed to load transactions.</p>
        <button mat-stroked-button (click)="loadTransactions()">Retry</button>
      </div>
    } @else if (transactions().length === 0) {
      <div class="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center">
        <p class="text-sm text-[var(--color-text-muted)]">No transactions yet.</p>
      </div>
    } @else {
      <div class="rounded-xl border border-[var(--color-border)] overflow-hidden">
        <table mat-table [dataSource]="filteredDataSource()" class="w-full">
          <!-- Date Column -->
          <ng-container matColumnDef="date">
            <th mat-header-cell *matHeaderCellDef class="text-xs font-semibold text-[var(--color-text-muted)]">Date</th>
            <td mat-cell *matCellDef="let tx" class="text-sm text-[var(--color-text-muted)]">{{ tx.createdAt | date:'medium' }}</td>
          </ng-container>

          <!-- Type Column -->
          <ng-container matColumnDef="type">
            <th mat-header-cell *matHeaderCellDef class="text-xs font-semibold text-[var(--color-text-muted)]">Type</th>
            <td mat-cell *matCellDef="let tx">
              <span [class]="tx.type === 'Credit' ? 'text-green-600 font-medium' : 'text-red-600 font-medium'">
                {{ tx.type }}
              </span>
            </td>
          </ng-container>

          <!-- Points Column -->
          <ng-container matColumnDef="points">
            <th mat-header-cell *matHeaderCellDef class="text-xs font-semibold text-[var(--color-text-muted)]">Points</th>
            <td mat-cell *matCellDef="let tx" class="font-medium text-[var(--color-text-primary)]">{{ tx.points | pointsFormat }}</td>
          </ng-container>

          <!-- Description Column -->
          <ng-container matColumnDef="description">
            <th mat-header-cell *matHeaderCellDef class="text-xs font-semibold text-[var(--color-text-muted)]">Description</th>
            <td mat-cell *matCellDef="let tx" class="text-sm text-[var(--color-text-primary)]">{{ tx.description }}</td>
          </ng-container>

          <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
          <tr
            mat-row
            *matRowDef="let row; columns: displayedColumns;"
            [class]="row.type === 'Credit' ? 'border-l-4 border-green-500' : 'border-l-4 border-red-500'"
          ></tr>
        </table>
        <mat-paginator [pageSizeOptions]="[10, 25, 50]" showFirstLastButtons></mat-paginator>
      </div>
    }
  `,
  styles: [`
    .filter-bar {
      display: flex; align-items: center; gap: 1rem; margin-bottom: 1rem; flex-wrap: wrap;
    }
    .filter-field { width: 200px; }
    .filter-field ::ng-deep .mat-mdc-form-field-subscript-wrapper { display: none; }
    .filter-count {
      font-size: 0.82rem; color: var(--color-text-muted); font-family: 'DM Sans', sans-serif;
    }
  `],
})
export class TransactionsComponent implements AfterViewInit {
  private readonly paymentApi = inject(PaymentApiService);
  private readonly destroyRef = inject(DestroyRef);

  @ViewChild(MatPaginator) paginator!: MatPaginator;

  readonly loading = signal(true);
  readonly error = signal(false);
  readonly transactions = signal<Transaction[]>([]);
  readonly dataSource = new MatTableDataSource<Transaction>([]);
  readonly typeFilter = signal<string>('');
  typeFilterValue = '';
  readonly displayedColumns = ['date', 'type', 'points', 'description'];

  readonly filteredTransactions = computed(() => {
    const filter = this.typeFilter();
    const txs = this.transactions();
    return filter ? txs.filter(t => t.type === filter) : txs;
  });

  readonly filteredDataSource = computed(() => {
    const ds = new MatTableDataSource<Transaction>(this.filteredTransactions());
    return ds;
  });

  constructor() {
    this.loadTransactions();
  }

  loadTransactions(): void {
    this.loading.set(true);
    this.error.set(false);
    this.paymentApi.getTransactions().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (txs: Transaction[]) => {
        this.transactions.set(txs);
        this.dataSource.data = txs;
        if (this.paginator) this.dataSource.paginator = this.paginator;
        this.loading.set(false);
      },
      error: () => { this.error.set(true); this.loading.set(false); },
    });
  }

  ngAfterViewInit(): void {
    if (!this.loading() && this.transactions().length > 0) {
      this.dataSource.paginator = this.paginator;
    }
  }
}
