import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, forkJoin, of } from 'rxjs';
import { map, switchMap, catchError } from 'rxjs/operators';
import { environment } from '@environments/environment';
import { Application, ApplicationStatus, CreateApplicationRequest } from '@app/core/models';

interface Envelope<T> { success: boolean; data: T; meta?: unknown; }

@Injectable({ providedIn: 'root' })
export class ApplicationApiService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/gateway/applications`;
  private readonly jobBase = `${environment.apiBaseUrl}/gateway/jobs`;

  /** Fetch applications and enrich with job title + company name */
  getMy(): Observable<Application[]> {
    return this.http.get<Envelope<Application[]>>(`${this.base}/my`).pipe(
      map(r => r.data ?? []),
      switchMap(apps => this.enrichWithJobData(apps))
    );
  }

  getById(id: string): Observable<Application> {
    return this.http.get<Envelope<Application>>(`${this.base}/${id}`).pipe(map(r => r.data));
  }

  getByJob(jobId: string, opts?: { status?: ApplicationStatus; shortlisted?: boolean }): Observable<Application[]> {
    let params = new HttpParams();
    if (opts?.status) params = params.set('status', opts.status);
    if (opts?.shortlisted === true) params = params.set('shortlisted', 'true');
    return this.http.get<Envelope<Application[]>>(`${this.base}/job/${jobId}`, { params }).pipe(
      map(r => r.data ?? []),
      switchMap(apps => this.enrichWithJobData(apps, jobId))
    );
  }

  create(payload: CreateApplicationRequest): Observable<Application> {
    return this.http.post<Envelope<Application>>(`${this.base}`, payload).pipe(map(r => r.data));
  }

  updateStatus(id: string, status: string): Observable<Application> {
    return this.http.patch<Envelope<Application>>(`${this.base}/${id}/status`, { newStatus: status }).pipe(map(r => r.data));
  }

  shortlist(id: string): Observable<Application> {
    return this.http.patch<Envelope<Application>>(`${this.base}/${id}/shortlist`, {}).pipe(map(r => r.data));
  }

  withdraw(id: string): Observable<void> {
    return this.http.delete<Envelope<void>>(`${this.base}/${id}`).pipe(map(() => void 0));
  }

  /** Enrich apps with jobTitle + companyName by fetching unique jobs */
  private enrichWithJobData(apps: Application[], knownJobId?: string): Observable<Application[]> {
    if (apps.length === 0) return of([]);
    const uniqueJobIds = [...new Set(apps.map(a => a.jobId))];
    const jobFetches = uniqueJobIds.map(jobId =>
      this.http.get<any>(`${this.jobBase}/${jobId}`).pipe(
        map(r => {
          const j = r.data ?? {};
          // Backend returns company name either flat or nested under company object
          const companyName =
            j.companyName ?? j.CompanyName ??
            j.company?.name ?? j.Company?.Name ?? j.Company?.name ?? '';
          const title = j.title ?? j.Title ?? '';
          return { id: jobId, title, companyName };
        }),
        catchError(() => of({ id: jobId, title: '', companyName: '' }))
      )
    );
    return forkJoin(jobFetches).pipe(
      map(jobs => {
        const jobMap = new Map(jobs.map(j => [j.id, j]));
        return apps.map(app => ({
          ...app,
          jobTitle: app.jobTitle || jobMap.get(app.jobId)?.title || 'Job #' + app.jobId.substring(0, 8),
          companyName: app.companyName || jobMap.get(app.jobId)?.companyName || '—',
        }));
      })
    );
  }
}
