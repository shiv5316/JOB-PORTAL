import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  LoginRequest,
  RegisterRequest,
  TokenResponse,
  DecodedToken,
  ResetPasswordRequest,
} from '@app/core/models';
import { StorageService } from './storage.service';
import { SignalRService } from './signalr.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly storage = inject(StorageService);
  private readonly signalR = inject(SignalRService);

  private readonly baseUrl = `${environment.apiBaseUrl}/gateway/auth`;

  readonly currentUser = signal<DecodedToken | null>(null);

  constructor() {
    this.loadFromStorage();
  }

  login(credentials: LoginRequest): Observable<void> {
    return this.http.post<TokenResponse>(`${this.baseUrl}/login`, credentials).pipe(
      tap((res) => {
        this.storage.setTokens(res.data.accessToken, res.data.refreshToken);
        const decoded = this.decodeToken(res.data.accessToken);
        this.currentUser.set(decoded);
        this.signalR.connect(res.data.accessToken);
        this.navigateByRole(decoded.role);
      }),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ) as any as Observable<void>;
  }

  /** Login and enforce that the returned token matches the expected role */
  loginAsRole(credentials: LoginRequest, expectedRole: string): Observable<void> {
    return this.http.post<TokenResponse>(`${this.baseUrl}/login`, credentials).pipe(
      map((res) => {
        const decoded = this.decodeToken(res.data.accessToken);
        if (decoded.role !== expectedRole) {
          throw Object.assign(new Error('WRONG_ROLE'), { message: 'WRONG_ROLE' });
        }
        this.storage.setTokens(res.data.accessToken, res.data.refreshToken);
        this.currentUser.set(decoded);
        this.signalR.connect(res.data.accessToken);
        this.navigateByRole(decoded.role);
      }),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ) as any as Observable<void>;
  }

  register(payload: RegisterRequest): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/register`, payload);
  }

  logout(): void {
    this.signalR.disconnect();
    this.storage.clearTokens();
    this.currentUser.set(null);
    this.router.navigate(['/']);
    // Fire-and-forget the server-side logout
    this.http.post<void>(`${this.baseUrl}/logout`, {}).subscribe({ error: () => {} });
  }

  refreshToken(): Observable<TokenResponse> {
    const refreshToken = this.storage.getRefreshToken();
    return this.http.post<TokenResponse>(`${this.baseUrl}/refresh-token`, { refreshToken }).pipe(
      tap((res) => {
        this.storage.setTokens(res.data.accessToken, res.data.refreshToken);
      }),
    );
  }

  forgotPassword(email: string): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/forgot-password`, { email });
  }

  resetPassword(payload: ResetPasswordRequest): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/reset-password`, payload);
  }

  getAccessToken(): string | null {
    return this.storage.getAccessToken();
  }

  /** Clear session without server call or navigation — used when switching roles */
  clearSession(): void {
    this.signalR.disconnect();
    this.storage.clearTokens();
    this.currentUser.set(null);
  }

  private decodeToken(token: string): DecodedToken {
    const payload = token.split('.')[1];
    const decoded = JSON.parse(atob(payload));
    // ClaimTypes.Role serializes as the full MS claim URI in the JWT
    const roleClaim = 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role';
    return {
      userId: decoded.sub ?? decoded.userId ?? decoded.nameid,
      email: decoded.email,
      role: decoded[roleClaim] ?? decoded.role,
      companyId: decoded.companyId ?? decoded.company_id,
      exp: decoded.exp,
    };
  }

  private loadFromStorage(): void {
    const token = this.storage.getAccessToken();
    if (!token) return;
    try {
      const decoded = this.decodeToken(token);
      const nowInSeconds = Math.floor(Date.now() / 1000);
      if (decoded.exp > nowInSeconds) {
        this.currentUser.set(decoded);
      } else {
        this.storage.clearTokens();
      }
    } catch {
      this.storage.clearTokens();
    }
  }

  private navigateByRole(role: string): void {
    switch (role) {
      case 'JobSeeker':
        this.router.navigate(['/seeker/dashboard']);
        break;
      case 'Recruiter':
        this.router.navigate(['/recruiter/dashboard']);
        break;
      case 'Admin':
        this.router.navigate(['/admin/dashboard']);
        break;
      default:
        this.router.navigate(['/auth/login']);
    }
  }
}
