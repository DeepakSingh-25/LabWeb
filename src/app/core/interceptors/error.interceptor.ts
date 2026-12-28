import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { ToastService } from '../services/toast.service';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const toast = inject(ToastService);
  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      const message = error.error?.error || error.error?.message || error.message || 'Unable to reach the server.';
      // 401 is left to authInterceptor, which renews the session or says that it ended
      if (error.status !== 0 && error.status !== 401 && !req.url.includes('/api/auth/')) {
        toast.error(message, `Request Failed (${error.status})`);
      }
      return throwError(() => error);
    })
  );
};
