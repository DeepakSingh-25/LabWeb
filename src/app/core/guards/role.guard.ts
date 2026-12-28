import { inject } from '@angular/core';
import { CanActivateChildFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { SidebarMenuService } from '../services/sidebar-menu.service';
import { ToastService } from '../services/toast.service';

/** Runs after authGuard, for every page: keeps a role out of pages its menu doesn't show. */
export const roleGuard: CanActivateChildFn = (_route, state) => {
  const router = inject(Router);
  if (!inject(AuthService).currentUser) return router.createUrlTree(['/auth/login']);
  if (inject(SidebarMenuService).canOpen(state.url)) return true;

  inject(ToastService).warning('Your role does not have access to that page.', 'No access');
  return router.createUrlTree(['/dashboard']);
};
