import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatDialogModule, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpClient } from '@angular/common/http';
import { PaymentApiService } from '@app/core/api/payment-api.service';
import { ToastService } from '@app/core/services/toast.service';
import { PageHeaderComponent } from '@app/shared/components/page-header/page-header.component';
import { PointsFormatPipe } from '@app/shared/pipes/points-format.pipe';
import { WalletBalance } from '@app/core/models';
import { environment } from '@environments/environment';
import { AuthService } from '@app/core/services/auth.service';

// ── Fake Payment Dialog ──────────────────────────────────────────────────────
@Component({
  selector: 'app-fake-payment-dialog',
  standalone: true,
  imports: [MatButtonModule, MatIconModule, MatDialogModule, CommonModule, ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  template: `
    <div class="fake-payment-wrap">
      <!-- Header -->
      <div class="fp-header">
        <div class="fp-logo">
          <mat-icon>account_balance_wallet</mat-icon>
          <span>SecurePay</span>
        </div>
        <button mat-icon-button mat-dialog-close class="fp-close"><mat-icon>close</mat-icon></button>
      </div>

      <div class="fp-amount-banner">
        <span class="fp-amount-label">Amount to Pay</span>
        <span class="fp-amount-value">₹{{ amount }}</span>
        <span class="fp-points-hint">You will receive {{ amount }} points</span>
      </div>

      @if (!paid) {
        <!-- Card Form -->
        <form [formGroup]="cardForm" (ngSubmit)="pay()" class="fp-form">
          <div class="fp-section-label">Card Details</div>

          <mat-form-field appearance="outline" class="fp-field">
            <mat-label>Card Number</mat-label>
            <input matInput formControlName="cardNumber" placeholder="4242 4242 4242 4242" maxlength="19" (input)="formatCard($event)" />
            <mat-icon matSuffix>credit_card</mat-icon>
          </mat-form-field>

          <div class="fp-row">
            <mat-form-field appearance="outline" class="fp-field">
              <mat-label>Expiry (MM/YY)</mat-label>
              <input matInput formControlName="expiry" placeholder="12/27" maxlength="5" />
            </mat-form-field>
            <mat-form-field appearance="outline" class="fp-field">
              <mat-label>CVV</mat-label>
              <input matInput formControlName="cvv" placeholder="123" maxlength="3" type="password" />
            </mat-form-field>
          </div>

          <mat-form-field appearance="outline" class="fp-field">
            <mat-label>Name on Card</mat-label>
            <input matInput formControlName="name" placeholder="John Doe" />
          </mat-form-field>

          <div class="fp-secure-note">
            <mat-icon>lock</mat-icon>
            <span>This is a demo payment. No real transaction occurs.</span>
          </div>

          <button mat-flat-button class="fp-pay-btn" type="submit" [disabled]="processing">
            @if (processing) {
              <span class="fp-spinner"></span> Processing...
            } @else {
              <mat-icon>lock</mat-icon> Pay ₹{{ amount }}
            }
          </button>
        </form>
      } @else {
        <!-- Success State -->
        <div class="fp-success">
          <div class="fp-success-icon">
            <mat-icon>check_circle</mat-icon>
          </div>
          <h3>Payment Successful!</h3>
          <p>₹{{ amount }} paid · {{ amount }} points added to your wallet</p>
          <div class="fp-txn-id">Txn ID: DEMO-{{ txnId }}</div>
          <button mat-flat-button class="fp-done-btn" [mat-dialog-close]="amount">Done</button>
        </div>
      }
    </div>
  `,
  styles: [`
    .fake-payment-wrap { width: 380px; font-family: 'DM Sans', sans-serif; }

    .fp-header {
      display: flex; align-items: center; justify-content: space-between;
      padding: 1rem 1.25rem 0.75rem;
      border-bottom: 1px solid #e5e7eb;
    }
    .fp-logo { display: flex; align-items: center; gap: 0.5rem; font-weight: 700; font-size: 1rem; color: #4f46e5; }
    .fp-logo mat-icon { color: #4f46e5; }
    .fp-close { color: #9ca3af; }

    .fp-amount-banner {
      background: linear-gradient(135deg, #4f46e5, #7c3aed);
      color: white; padding: 1.25rem 1.5rem;
      display: flex; flex-direction: column; gap: 0.2rem;
    }
    .fp-amount-label { font-size: 0.75rem; opacity: 0.8; }
    .fp-amount-value { font-size: 2rem; font-weight: 700; }
    .fp-points-hint { font-size: 0.75rem; opacity: 0.75; }

    .fp-form { padding: 1.25rem 1.5rem; display: flex; flex-direction: column; gap: 0.5rem; }
    .fp-section-label { font-size: 0.75rem; font-weight: 600; color: #6b7280; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 0.25rem; }
    .fp-field { width: 100%; }
    .fp-row { display: flex; gap: 0.75rem; }
    .fp-row .fp-field { flex: 1; }

    .fp-secure-note {
      display: flex; align-items: center; gap: 0.4rem;
      font-size: 0.72rem; color: #6b7280;
      background: #f9fafb; border-radius: 6px; padding: 0.5rem 0.75rem;
    }
    .fp-secure-note mat-icon { font-size: 14px; width: 14px; height: 14px; color: #10b981; }

    .fp-pay-btn {
      width: 100%; height: 46px; border-radius: 10px !important;
      background: linear-gradient(135deg, #4f46e5, #7c3aed) !important;
      color: white !important; font-size: 0.95rem; font-weight: 600;
      display: flex; align-items: center; justify-content: center; gap: 0.4rem;
    }
    .fp-pay-btn mat-icon { font-size: 18px; width: 18px; height: 18px; }
    .fp-spinner {
      width: 16px; height: 16px; border: 2px solid rgba(255,255,255,0.4);
      border-top-color: white; border-radius: 50%;
      animation: spin 0.7s linear infinite; display: inline-block;
    }
    @keyframes spin { to { transform: rotate(360deg); } }

    .fp-success {
      padding: 2rem 1.5rem; display: flex; flex-direction: column;
      align-items: center; gap: 0.75rem; text-align: center;
    }
    .fp-success-icon mat-icon { font-size: 56px; width: 56px; height: 56px; color: #10b981; }
    .fp-success h3 { font-size: 1.2rem; font-weight: 700; color: #111827; margin: 0; }
    .fp-success p { font-size: 0.88rem; color: #6b7280; margin: 0; }
    .fp-txn-id { font-size: 0.72rem; color: #9ca3af; background: #f3f4f6; padding: 0.3rem 0.75rem; border-radius: 6px; }
    .fp-done-btn {
      margin-top: 0.5rem; width: 100%; height: 44px; border-radius: 10px !important;
      background: #10b981 !important; color: white !important; font-weight: 600;
    }
  `],
})
export class FakePaymentDialogComponent {
  amount = 0;
  processing = false;
  paid = false;
  txnId = '';

  readonly cardForm = inject(FormBuilder).group({
    cardNumber: ['', Validators.required],
    expiry: ['', Validators.required],
    cvv: ['', Validators.required],
    name: ['', Validators.required],
  });

  formatCard(event: Event): void {
    const input = event.target as HTMLInputElement;
    let v = input.value.replace(/\D/g, '').substring(0, 16);
    v = v.replace(/(.{4})/g, '$1 ').trim();
    this.cardForm.get('cardNumber')!.setValue(v, { emitEvent: false });
    input.value = v;
  }

  private readonly dialogRef = inject(MatDialogRef);

  pay(): void {
    if (this.cardForm.invalid) { this.cardForm.markAllAsTouched(); return; }
    this.processing = true;
    setTimeout(() => {
      this.processing = false;
      this.paid = true;
      this.txnId = Math.random().toString(36).substring(2, 10).toUpperCase();
      // Auto-close and pass amount back after brief success flash
      setTimeout(() => this.dialogRef.close(this.amount), 800);
    }, 800);
  }
}

// ── Wallet Component ─────────────────────────────────────────────────────────
@Component({
  selector: 'app-wallet',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
    PageHeaderComponent,
    PointsFormatPipe,
  ],
  template: `
    <app-page-header title="Wallet" />

    <div class="max-w-md space-y-6">
      <!-- Balance Card -->
      <div class="balance-card">
        <p class="balance-label">Current Balance</p>
        @if (balance()) {
          <p class="balance-value">{{ balance()!.balance | pointsFormat }}</p>
        } @else {
          <div class="balance-skeleton"></div>
        }
      </div>

      <!-- Top-Up Form -->
      <div class="topup-card">
        <h2 class="topup-title">Top Up Wallet</h2>
        <p class="topup-hint">Enter an amount and complete the demo payment to add points.</p>
        <form [formGroup]="form" (ngSubmit)="onTopUp()" class="topup-form">
          <mat-form-field appearance="outline" class="w-full">
            <mat-label>Amount (₹)*</mat-label>
            <input matInput type="number" formControlName="amount" placeholder="Minimum ₹100" />
            <mat-icon matSuffix>currency_rupee</mat-icon>
            @if (form.get('amount')?.invalid && form.get('amount')?.touched) {
              @if (form.get('amount')?.errors?.['required']) {
                <mat-error>Amount is required.</mat-error>
              } @else if (form.get('amount')?.errors?.['min']) {
                <mat-error>Minimum amount is ₹100.</mat-error>
              }
            }
          </mat-form-field>

          <button mat-flat-button class="topup-btn" type="submit">
            <mat-icon>add_card</mat-icon>
            Top Up
          </button>
        </form>
      </div>
    </div>
  `,
  styles: [`
    .balance-card {
      border-radius: 16px; border: 1px solid var(--color-border);
      background: linear-gradient(135deg, #4f46e5, #7c3aed);
      padding: 1.5rem 1.75rem; color: white;
    }
    .balance-label { font-size: 0.78rem; opacity: 0.8; margin: 0 0 0.4rem; font-family: 'DM Sans', sans-serif; }
    .balance-value { font-size: 2.2rem; font-weight: 700; margin: 0; font-family: 'Sora', sans-serif; }
    .balance-skeleton { height: 2.5rem; width: 8rem; border-radius: 8px; background: rgba(255,255,255,0.2); animation: pulse 1.5s infinite; }
    @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.5} }

    .topup-card {
      border-radius: 16px; border: 1px solid var(--color-border);
      background: var(--color-surface); padding: 1.5rem;
    }
    .topup-title { font-size: 1rem; font-weight: 600; color: var(--color-text-primary); margin: 0 0 0.3rem; font-family: 'Sora', sans-serif; }
    .topup-hint { font-size: 0.82rem; color: var(--color-text-muted); margin: 0 0 1.25rem; font-family: 'DM Sans', sans-serif; }
    .topup-form { display: flex; flex-direction: column; gap: 0.75rem; }
    .topup-btn {
      height: 46px; border-radius: 12px !important;
      background: linear-gradient(135deg, #4f46e5, #7c3aed) !important;
      color: white !important; font-size: 0.95rem; font-weight: 600;
      display: flex; align-items: center; justify-content: center; gap: 0.4rem;
      font-family: 'DM Sans', sans-serif;
    }
  `],
})
export class WalletComponent implements OnInit {
  private readonly paymentApi = inject(PaymentApiService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);
  private readonly dialog = inject(MatDialog);
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  readonly balance = signal<WalletBalance | null>(null);

  readonly form = this.fb.group({
    amount: [null as number | null, [Validators.required, Validators.min(100)]],
  });

  ngOnInit(): void {
    this.loadBalance();
  }

  private loadBalance(): void {
    this.paymentApi.getBalance().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (b: WalletBalance) => this.balance.set(b),
      error: () => this.toast.error('Failed to load wallet balance.'),
    });
  }

  onTopUp(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const amount = this.form.getRawValue().amount!;

    const ref = this.dialog.open(FakePaymentDialogComponent, {
      width: '420px',
      disableClose: true,
      panelClass: 'fake-payment-panel',
    });
    ref.componentInstance.amount = amount;

    ref.afterClosed().subscribe((paidAmount: number | undefined) => {
      if (!paidAmount) return;
      // Credit points via the existing add-points endpoint
      const recruiterId = this.auth.currentUser()?.userId ?? '00000000-0000-0000-0000-000000000000';
      this.http.post<any>(
        `${environment.apiBaseUrl}/gateway/payments/wallet/add-points`,
        { points: paidAmount, recruiterId, amountPaid: paidAmount }
      ).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (res: any) => {
          this.toast.success(`${paidAmount} points added to your wallet!`);
          this.balance.set({ balance: res.data?.newBalance ?? (this.balance()!.balance + paidAmount) });
          this.form.reset();
        },
        error: () => this.toast.error('Failed to credit points. Please try again.'),
      });
    });
  }
}
