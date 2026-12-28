import { Injectable } from '@angular/core';
import { UserRole } from '../models/lims.models';
import { AuthService } from './auth.service';

/** What the signed-in user may see. The API checks access again on its side; this only shapes the screens. */
@Injectable({ providedIn: 'root' })
export class PermissionService {
  constructor(private readonly auth: AuthService) {}

  /** Empty when nobody is signed in. */
  getRole(): string {
    return this.auth.currentUser?.role ?? '';
  }

  /** No list means any role. */
  hasAnyRole(allowed?: UserRole[]): boolean {
    if (!allowed || allowed.length === 0) return true;
    return allowed.some(role => role === this.getRole());
  }
}
