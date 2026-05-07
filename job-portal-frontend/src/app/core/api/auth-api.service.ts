import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '@environments/environment';
import {
  LoginRequest,
  RegisterRequest,
  TokenResponse,
  ResetPasswordRequest,
  UserProfile,
} from '@app/core/models';

interface Envelope<T> { success: boolean; data: T; }

@Injectable({ providedIn: 'root' })
export class AuthApiService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/gateway/auth`;

  login(payload: LoginRequest): Observable<TokenResponse> {
    return this.http.post<TokenResponse>(`${this.base}/login`, payload);
  }

  register(payload: RegisterRequest): Observable<void> {
    return this.http.post<void>(`${this.base}/register`, payload);
  }

  logout(): Observable<void> {
    return this.http.post<void>(`${this.base}/logout`, {});
  }

  refreshToken(refreshToken: string): Observable<TokenResponse> {
    return this.http.post<TokenResponse>(`${this.base}/refresh-token`, { refreshToken });
  }

  forgotPassword(email: string): Observable<void> {
    return this.http.post<void>(`${this.base}/forgot-password`, { email });
  }

  resetPassword(payload: ResetPasswordRequest): Observable<void> {
    return this.http.post<void>(`${this.base}/reset-password`, payload);
  }

  getProfile(): Observable<UserProfile> {
    return this.http.get<Envelope<UserProfile>>(`${this.base}/me`).pipe(map(r => r.data));
  }

  updateProfile(displayName: string): Observable<void> {
    return this.http.put<void>(`${this.base}/me`, { displayName });
  }

  /** Recruiter: fetch a job seeker's public profile after contact unlock */
  getUserProfile(userId: string): Observable<{ userId: string; email: string; displayName?: string }> {
    return this.http.get<Envelope<{ userId: string; email: string; displayName?: string }>>(
      `${this.base}/users/${userId}/profile`
    ).pipe(map(r => r.data));
  }
}
