import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '@environments/environment';
import { Resume, ResumeTemplate, UnlockRequest } from '@app/core/models';

interface Envelope<T> { success: boolean; data: T; meta?: unknown; }

@Injectable({ providedIn: 'root' })
export class ResumeApiService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/gateway/resumes`;

  getMy(): Observable<Resume[]> {
    return this.http.get<Envelope<Resume[]>>(`${this.base}/my`).pipe(map(r => r.data ?? []));
  }

  getTemplates(): Observable<ResumeTemplate[]> {
    return this.http.get<Envelope<ResumeTemplate[]>>(`${this.base}/templates`).pipe(
      map(r => {
        const data = r.data ?? [];
        // Handle both string[] and object[] responses from the backend
        return data.map((t: any) =>
          typeof t === 'string' ? t : (t.id ?? t.name ?? t.templateId ?? String(t))
        ) as ResumeTemplate[];
      })
    );
  }

  getById(id: string): Observable<Resume> {
    // Owner endpoint — JobSeeker fetching their own resume for editing
    return this.http.get<Envelope<Resume>>(`${this.base}/${id}`).pipe(map(r => r.data));
  }

  create(payload: Partial<Resume>): Observable<Resume> {
    return this.http.post<Envelope<any>>(`${this.base}`, payload).pipe(
      map(r => {
        // Backend returns { resumeId } on 201, not the full resume object
        const d = r.data ?? {};
        return { id: d.resumeId ?? d.id ?? '', ...d } as Resume;
      })
    );
  }

  update(id: string, payload: Partial<Resume>): Observable<Resume> {
    return this.http.put<Envelope<any>>(`${this.base}/${id}`, payload).pipe(
      map(r => {
        const d = r.data ?? {};
        return { id: d.resumeId ?? d.id ?? id, ...d } as Resume;
      })
    );
  }

  downloadPdf(id: string): Observable<Blob> {
    return this.http.get(`${this.base}/${id}/pdf`, { responseType: 'blob' });
  }

  downloadUploaded(id: string): Observable<Blob> {
    return this.http.get(`${this.base}/${id}/download`, { responseType: 'blob' });
  }

  uploadPdf(title: string, file: File): Observable<{ resumeId: string }> {
    const form = new FormData();
    form.append('title', title);
    form.append('file', file, file.name);
    return this.http.post<Envelope<{ resumeId: string }>>(`${this.base}/upload`, form).pipe(map(r => r.data));
  }

  view(id: string): Observable<Resume> {
    return this.http.get<Envelope<Resume>>(`${this.base}/${id}/view`).pipe(map(r => r.data));
  }

  viewUploadedPdf(id: string): Observable<Blob> {
    return this.http.get(`${this.base}/${id}/view-pdf`, { responseType: 'blob' });
  }

  delete(id: string): Observable<void> {
    return this.http.delete<Envelope<void>>(`${this.base}/${id}`).pipe(map(() => void 0));
  }

  requestUnlock(resumeId: string): Observable<UnlockRequest> {
    return this.http.post<Envelope<UnlockRequest>>(`${this.base}/${resumeId}/unlock`, {}).pipe(map(r => r.data));
  }

  getUnlockStatus(unlockRequestId: string): Observable<UnlockRequest> {
    return this.http.get<Envelope<UnlockRequest>>(`${this.base}/unlock-status/${unlockRequestId}`).pipe(map(r => r.data));
  }
}
