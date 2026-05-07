import { HttpInterceptorFn, HttpRequest, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../services/auth.service';
import { StorageService } from '../services/storage.service';

let isRefreshing = false;

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const storage = inject(StorageService);
  const router = inject(Router);

  if (!req.url.startsWith(environment.apiBaseUrl)) {
    return next(req);
  }

  // Don't intercept auth endpoints — let errors pass through to the component
  const isAuthEndpoint = req.url.includes('/gateway/auth/login') ||
    req.url.includes('/gateway/auth/register') ||
    req.url.includes('/gateway/auth/forgot-password') ||
    req.url.includes('/gateway/auth/reset-password') ||
    req.url.includes('/gateway/auth/verify-email') ||
    req.url.includes('/gateway/auth/refresh-token');

  const token = storage.getAccessToken();
  const authReq = token ? addToken(req, token) : req;

  return next(authReq).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401 && !isRefreshing && !isAuthEndpoint) {
        const refreshToken = storage.getRefreshToken();
        if (!refreshToken) {
          storage.clearTokens();
          router.navigate(['/auth/login']);
          return throwError(() => error);
        }

        isRefreshing = true;
        return auth.refreshToken().pipe(
          switchMap((tokenResponse) => {
            isRefreshing = false;
            storage.setTokens(tokenResponse.data.accessToken, tokenResponse.data.refreshToken);
            return next(addToken(req, tokenResponse.data.accessToken));
          }),
          catchError((refreshError) => {
            isRefreshing = false;
            storage.clearTokens();
            router.navigate(['/auth/login']);
            return throwError(() => refreshError);
          }),
        );
      }
      return throwError(() => error);
    }),
  );
};

function addToken(req: HttpRequest<unknown>, token: string): HttpRequest<unknown> {
  return req.clone({
    setHeaders: { Authorization: `Bearer ${token}` },
  });
}
