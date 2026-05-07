import {
  ChangeDetectionStrategy,
  Component,
  ViewChild,
  AfterViewInit,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { MatTableModule, MatTableDataSource } from '@angular/material/table';
import { MatPaginatorModule, MatPaginator } from '@angular/material/paginator';
import { PaymentApiService } from '@app/core/api/payment-api.service';
import { PageHeaderComponent } from '@app/shared/components/page-header/page-header.component';
import { Transaction } from '@app/core/models';

@Component({
  selector: 'app-revenue-reports',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    DecimalPipe,
    MatTableModule,
    MatPaginatorModule,
    PageHeaderComponent,
  ],
  template: `
    <app-page-header title="Revenue Reports" />

    @if (!transactions()) {
      <div class="space-y-3">
        @for (i of [1, 2, 3, 4, 5]; track i) {
          <div class="h-12 rounded-xl bg-[var(--color-surface-raised)] animate-pulse"></div>
        }
      </div>
    } @else {
      <div class="rounded-xl border border-[var(--color-border)] overflow-hidden">
        <table mat-table [dataSource]="dataSource" class="w-full">

          <ng-container matColumnDef="date">
            <th mat-header-cell *matHeaderCellDef class="text-xs font-semibold text-[var(--color-text-muted)]">Date</th>
            <td mat-cell *matCellDef="let tx" class="text-sm text-[var(--color-text-muted)]">{{ tx.createdAt | date:'medium' }}</td>
          </ng-container>

          <ng-container matColumnDef="type">
            <th mat-header-cell *matHeaderCellDef class="text-xs font-semibold text-[var(--color-text-muted)]">Type</th>
            <td mat-cell *matCellDef="let tx">
              <span [class]="tx.type === 'Credit' ? 'text-green-600 font-medium' : 'text-red-600 font-medium'">
                {{ tx.type }}
              </span>
            </td>
          </ng-container>

          <ng-container matColumnDef="points">
            <th mat-header-cell *matHeaderCellDef class="text-xs font-semibold text-[var(--color-text-muted)]">Points</th>
            <td mat-cell *matCellDef="let tx" class="font-medium text-[var(--color-text-primary)]">{{ tx.points }}</td>
          </ng-container>

          <ng-container matColumnDef="amount">
            <th mat-header-cell *matHeaderCellDef class="text-xs font-semibold text-[var(--color-text-muted)]">Amount (INR)</th>
            <td mat-cell *matCellDef="let tx" class="text-sm text-[var(--color-text-primary)]">
              @if (tx.amountPaid) {
                <span>{{ tx.amountPaid | number:'1.0-0' }}</span>
              } @else if (tx.type === 'Credit') {
                <span>{{ tx.points | number:'1.0-0' }}</span>
              } @else {
                <span>-</span>
              }
            </td>
          </ng-container>

          <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
          <tr mat-row *matRowDef="let row; columns: displayedColumns;"></tr>
        </table>
        <mat-paginator [pageSizeOptions]="[10, 25, 50]" showFirstLastButtons></mat-paginator>
      </div>
    }
  `,
})
export class RevenueReportsComponent implements OnInit, AfterViewInit {
  private readonly paymentApi = inject(PaymentApiService);

  @ViewChild(MatPaginator) paginator!: MatPaginator;

  readonly transactions = signal<Transaction[] | null>(null);
  readonly dataSource = new MatTableDataSource<Transaction>([]);
  readonly displayedColumns = ['date', 'type', 'points', 'amount'];

  ngOnInit(): void {
    this.loadTransactions();
  }

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
  }

  private loadTransactions(): void {
    this.transactions.set(null);
    this.paymentApi.getAdminTransactions().subscribe((data: Transaction[]) => {
      this.transactions.set(data);
      this.dataSource.data = data;
      if (this.paginator) this.dataSource.paginator = this.paginator;
    });
  }
}
