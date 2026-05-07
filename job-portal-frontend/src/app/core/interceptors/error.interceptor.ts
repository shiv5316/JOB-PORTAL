import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { ToastService } from '../services/toast.service';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const toast = inject(ToastService);
  const router = inject(Router);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401) {
        return throwError(() => error);
      }

      if (error.status === 429) {
        toast.warning('Too many requests. Please slow down.');
      } else if (error.status === 403) {
        router.navigate(['/403']);
      } else if (error.status === 402) {
        toast.error('Insufficient points. Please top up your wallet.');
      } else if (error.status >= 500) {
        toast.error(error.error?.message ?? 'Server error. Please try again.');
      } else if (error.status === 0) {
        toast.error('Connection failed. Please check your network.');
      }

      return throwError(() => error);
    }),
  );
};
