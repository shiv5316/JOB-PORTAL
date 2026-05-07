import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '@environments/environment';
import { WalletBalance, Transaction, UnlockContactRequest, UnlockContactResponse, RevenueReportItem } from '@app/core/models';

interface ApiEnvelope<T> { success: boolean; data: T; meta?: unknown; error?: string; }

@Injectable({ providedIn: 'root' })
export class PaymentApiService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/gateway/payments`;

  getBalance(): Observable<WalletBalance> {
    return this.http.get<ApiEnvelope<WalletBalance>>(`${this.base}/wallet/balance`).pipe(map(r => r.data));
  }

  getTransactions(): Observable<Transaction[]> {
    return this.http.get<ApiEnvelope<Transaction[]>>(`${this.base}/wallet/transactions`).pipe(map(r => r.data ?? []));
  }

  unlockContact(payload: UnlockContactRequest): Observable<UnlockContactResponse> {
    return this.http.post<ApiEnvelope<UnlockContactResponse>>(`${this.base}/wallet/unlock-contact`, payload).pipe(map(r => r.data));
  }

  getAdminTransactions(): Observable<Transaction[]> {
    return this.http.get<ApiEnvelope<Transaction[]>>(`${this.base}/admin/transactions`, { params: { limit: '200' } }).pipe(map(r => r.data ?? []));
  }

  getAdminRevenue(from?: string, to?: string): Observable<RevenueReportItem[]> {
    let params = new HttpParams();
    if (from) params = params.set('from', from);
    if (to) params = params.set('to', to);
    return this.http.get<ApiEnvelope<any[]>>(`${this.base}/admin/revenue`, { params }).pipe(
      map(r => (r.data ?? []).map((item: any) => ({
        date: item.date ?? item.Date ?? '',
        totalAmount: item.totalAmount ?? item.TotalAmount ?? 0,
        count: item.count ?? item.Count ?? 0,
      } as RevenueReportItem)))
    );
  }
}
