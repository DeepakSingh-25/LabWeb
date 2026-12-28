import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

/** Sends the session cookies. When they have run out, renews them once and repeats the request. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const request = req.clone({ withCredentials: true });
  // Sign-in, refresh and the like answer 401 for reasons of their own
  if (req.url.includes('/api/auth/')) return next(request);

  const auth = inject(AuthService);
  const router = inject(Router);
  return next(request).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status !== 401) return throwError(() => error);
      return auth.renewSession().pipe(
        switchMap(signedIn => {
          if (signedIn) return next(request);
          router.navigateByUrl('/auth/login');
          return throwError(() => error);
        })
      );
    })
  );
};
