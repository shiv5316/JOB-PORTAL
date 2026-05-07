import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, forkJoin, of } from 'rxjs';
import { map, switchMap, catchError } from 'rxjs/operators';
import { environment } from '@environments/environment';
import { Job, JobSearchRequest, PagedResult, CreateJobRequest, UpdateJobRequest } from '@app/core/models';

interface Envelope<T> { success: boolean; data: T; meta?: unknown; }

@Injectable({ providedIn: 'root' })
export class JobApiService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/gateway/jobs`;
  private readonly appBase = `${environment.apiBaseUrl}/gateway/applications`;

  search(params: JobSearchRequest): Observable<PagedResult<Job>> {
    let p = new HttpParams();
    if (params.q != null) p = p.set('q', params.q);
    if (params.location != null) p = p.set('location', params.location);
    if (params.jobType != null) p = p.set('jobType', params.jobType);
    if (params.salaryMin != null) p = p.set('salaryMin', params.salaryMin);
    if (params.salaryMax != null) p = p.set('salaryMax', params.salaryMax);
    if (params.page != null) p = p.set('page', params.page);
    if (params.limit != null) p = p.set('limit', params.limit);
    return this.http.get<Envelope<any>>(`${this.base}/search`, { params: p }).pipe(
      map(r => {
        const d = r.data ?? {};
        const items: Job[] = d.items ?? d.jobs ?? d.results ?? [];
        const totalCount: number = d.totalCount ?? d.total ?? d.count ?? items.length;
        return { items, totalCount, page: params.page ?? 1, pageSize: params.limit ?? 10 } as PagedResult<Job>;
      })
    );
  }

  getById(id: string): Observable<Job> {
    return this.http.get<Envelope<any>>(`${this.base}/${id}`).pipe(
      map(r => this.mapJob(r.data ?? {}))
    );
  }

  getByCompany(companyId: string): Observable<Job[]> {
    return this.http.get<Envelope<Job[]>>(`${this.base}/company/${companyId}`).pipe(map(r => r.data ?? []));
  }

  getMyJobs(): Observable<Job[]> {
    return this.http.get<Envelope<any>>(`${this.base}/my`).pipe(
      map(r => (Array.isArray(r.data) ? r.data : []).map((j: any) => this.mapJob(j))),
      switchMap(jobs => this.enrichWithApplicationCounts(jobs))
    );
  }

  create(payload: CreateJobRequest): Observable<Job> {
    return this.http.post<Envelope<Job>>(this.base, payload).pipe(map(r => r.data));
  }

  delete(id: string): Observable<void> {
    return this.http.delete<Envelope<void>>(`${this.base}/${id}`).pipe(map(() => void 0));
  }

  update(id: string, payload: UpdateJobRequest): Observable<Job> {
    return this.http.put<Envelope<Job>>(`${this.base}/${id}`, payload).pipe(map(r => r.data));
  }

  updateStatus(id: string, status: string): Observable<void> {
    return this.http.patch<Envelope<void>>(`${this.base}/${id}/status`, { status }).pipe(map(() => void 0));
  }

  private mapJob(j: any): Job {
    return {
      id: j.id ?? j.jobId,
      title: j.title,
      companyId: j.companyId,
      companyName: j.companyName ?? j.company?.name,
      location: j.location,
      jobType: j.jobType,
      salaryMin: j.salaryMin,
      salaryMax: j.salaryMax,
      description: j.description,
      status: j.moderationStatus ?? j.status ?? 'Pending',
      postedAt: j.createdAt ?? j.postedAt,
      applicationCount: j.applicationCount ?? 0,
    } as Job;
  }

  /** Fetch application counts per job and merge into job objects */
  private enrichWithApplicationCounts(jobs: Job[]): Observable<Job[]> {
    if (jobs.length === 0) return of([]);
    const counts$ = jobs.map(job =>
      this.http.get<Envelope<any[]>>(`${this.appBase}/job/${job.id}`).pipe(
        map(r => ({ id: job.id, count: (r.data ?? []).length })),
        catchError(() => of({ id: job.id, count: 0 }))
      )
    );
    return forkJoin(counts$).pipe(
      map(counts => {
        const countMap = new Map(counts.map(c => [c.id, c.count]));
        return jobs.map(j => ({ ...j, applicationCount: countMap.get(j.id) ?? 0 }));
      })
    );
  }
}
