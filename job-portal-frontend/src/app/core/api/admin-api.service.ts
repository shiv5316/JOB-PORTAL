import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '@environments/environment';
import {
  AdminUser,
  AuditLog,
  Job,
  Transaction,
  RevenueReportItem,
  UserListParams,
  AuditLogParams,
  AdminStats,
} from '@app/core/models';

interface ApiEnvelope<T> { success: boolean; data: T; meta?: unknown; error?: string; }

@Injectable({ providedIn: 'root' })
export class AdminApiService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/gateway/admin`;

  getUsers(p?: UserListParams): Observable<{ items: AdminUser[]; totalCount: number }> {
    let params = new HttpParams();
    if (p?.role != null) params = params.set('role', p.role);
    if (p?.search != null && p.search !== '') params = params.set('search', p.search);
    if (p?.page != null) params = params.set('page', p.page);
    if (p?.limit != null) params = params.set('limit', p.limit);
    return this.http.get<ApiEnvelope<AdminUser[]>>(`${this.base}/users`, { params }).pipe(
      map(r => ({ items: r.data ?? [], totalCount: (r.meta as any)?.total ?? 0 }))
    );
  }

  updateUserRole(id: string, role: string): Observable<void> {
    return this.http.put<ApiEnvelope<void>>(`${this.base}/users/${id}/role`, { role }).pipe(map(() => void 0));
  }

  deleteUser(id: string): Observable<void> {
    return this.http.delete<ApiEnvelope<void>>(`${this.base}/users/${id}`).pipe(map(() => void 0));
  }

  blockUser(id: string): Observable<void> {
    return this.http.patch<ApiEnvelope<void>>(`${this.base}/users/${id}/block`, {}).pipe(map(() => void 0));
  }

  unblockUser(id: string): Observable<void> {
    return this.http.patch<ApiEnvelope<void>>(`${this.base}/users/${id}/unblock`, {}).pipe(map(() => void 0));
  }

  getModerationQueue(): Observable<Job[]> {
    return this.http.get<ApiEnvelope<any[]>>(`${this.base}/jobs/moderation-queue`).pipe(
      map(r => (r.data ?? []).map((j: any) => ({
        id: j.id ?? j.Id ?? '',
        title: j.title ?? j.Title ?? '',
        companyId: j.companyId ?? j.CompanyId ?? '',
        companyName: j.companyName ?? j.CompanyName ?? '—',
        status: j.status ?? j.Status ?? j.moderationStatus ?? j.ModerationStatus ?? 'Pending',
        location: j.location ?? j.Location ?? '',
        jobType: j.jobType ?? j.JobType ?? '',
        description: j.description ?? j.Description ?? '',
        postedAt: j.postedAt ?? j.PostedAt ?? j.createdAt ?? j.CreatedAt ?? '',
        applicationCount: j.applicationCount ?? j.ApplicationCount ?? 0,
      } as Job)))
    );
  }

  approveJob(id: string): Observable<void> {
    return this.http.post<ApiEnvelope<void>>(`${this.base}/jobs/${id}/approve`, {}).pipe(map(() => void 0));
  }

  flagJob(id: string): Observable<void> {
    return this.http.post<ApiEnvelope<void>>(`${this.base}/jobs/${id}/flag`, {}).pipe(map(() => void 0));
  }

  getAuditLogs(p?: AuditLogParams): Observable<{ items: AuditLog[]; totalCount: number }> {
    let params = new HttpParams();
    if (p?.page != null) params = params.set('page', p.page);
    if (p?.limit != null) params = params.set('limit', p.limit);
    if (p?.adminId != null) params = params.set('adminId', p.adminId);
    if (p?.action != null) params = params.set('action', p.action);
    if (p?.from != null) params = params.set('from', p.from);
    if (p?.to != null) params = params.set('to', p.to);
    return this.http.get<ApiEnvelope<any>>(`${this.base}/audit-logs`, { params }).pipe(
      map(r => {
        const raw = r.data ?? [];
        const items: AuditLog[] = (Array.isArray(raw) ? raw : raw.items ?? []).map((l: any) => ({
          id: l.id ?? l.Id ?? '',
          action: l.action ?? l.Action ?? '',
          adminId: l.adminId ?? l.AdminId ?? l.performedBy ?? '',
          performedBy: l.performedBy ?? l.adminId ?? '',
          targetType: l.targetType ?? l.TargetType,
          targetId: l.targetId ?? l.TargetId,
          details: l.details ?? l.Details,
          createdAt: l.createdAt ?? l.CreatedAt ?? '',
        }));
        const totalCount = (r.meta as any)?.total ?? (r.meta as any)?.Total ?? items.length;
        return { items, totalCount };
      })
    );
  }

  getStats(): Observable<AdminStats> {
    return this.http.get<ApiEnvelope<any>>(`${this.base}/stats`).pipe(
      map(r => {
        const d = r.data ?? {};
        return {
          totalUsers: d.totalUsers ?? d.TotalUsers ?? 0,
          totalJobs: d.totalJobs ?? d.TotalJobs ?? 0,
          totalApplications: d.totalApplications ?? d.TotalApplications ?? 0,
          totalRevenue: d.totalRevenue ?? d.TotalRevenue ?? 0,
        } as AdminStats;
      })
    );
  }

  getReportTransactions(): Observable<Transaction[]> {
    return this.http.get<ApiEnvelope<Transaction[]>>(`${this.base}/reports/transactions`).pipe(
      map(r => r.data ?? [])
    );
  }

  getReportRevenue(period?: 'day' | 'week' | 'month'): Observable<RevenueReportItem[]> {
    let params = new HttpParams();
    if (period != null) params = params.set('period', period);
    return this.http.get<ApiEnvelope<RevenueReportItem[]>>(`${this.base}/reports/revenue`, { params }).pipe(
      map(r => r.data ?? [])
    );
  }
}
