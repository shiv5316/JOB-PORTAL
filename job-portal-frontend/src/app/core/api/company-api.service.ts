import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '@environments/environment';
import { Company, CreateCompanyRequest, CompanyReview, CreateReviewRequest } from '@app/core/models';

interface Envelope<T> { success: boolean; data: T; meta?: unknown; }

@Injectable({ providedIn: 'root' })
export class CompanyApiService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/gateway/companies`;

  getById(companyId: string): Observable<Company> {
    return this.http.get<Envelope<Company>>(`${this.base}/${companyId}`).pipe(map(r => r.data));
  }

  getMy(): Observable<Company[]> {
    return this.http.get<Envelope<any[]>>(`${this.base}/my`).pipe(
      map(r => (r.data ?? []).map((c: any) => ({
        id: c.id ?? c.Id ?? '',
        name: c.name ?? c.Name ?? '',
        description: c.description ?? c.Description,
        website: c.website ?? c.Website,
        industry: c.industry ?? c.Industry,
        location: c.location ?? c.Location,
      } as Company)))
    );
  }

  create(payload: CreateCompanyRequest): Observable<Company> {
    return this.http.post<Envelope<{ companyId: string }>>(this.base, payload).pipe(
      map(r => ({
        id: r.data.companyId,
        name: payload.name,
        description: payload.description,
        industry: payload.industry,
        location: payload.location,
        website: payload.website,
      } as Company))
    );
  }

  getReviews(companyId: string): Observable<CompanyReview[]> {
    return this.http.get<Envelope<CompanyReview[]>>(`${this.base}/${companyId}/reviews`).pipe(map(r => r.data ?? []));
  }

  submitReview(companyId: string, payload: CreateReviewRequest): Observable<CompanyReview> {
    return this.http.post<Envelope<CompanyReview>>(`${this.base}/${companyId}/reviews`, payload).pipe(map(r => r.data));
  }
}
