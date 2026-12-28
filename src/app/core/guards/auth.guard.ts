import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { AuthService } from '../services/auth.service';

/** Only a signed-in user gets past this; on a page reload it first asks the API who the user is. */
export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.restoreSession().pipe(
    map(isAuthenticated => isAuthenticated ? true : router.createUrlTree(['/auth/login'])),
    catchError(() => of(router.createUrlTree(['/auth/login'])))
  );
};
