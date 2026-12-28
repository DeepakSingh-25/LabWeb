import { TestBed } from '@angular/core/testing';

import { UserRole } from '../models/lims.models';
import { AuthService } from './auth.service';
import { SidebarMenuService } from './sidebar-menu.service';

describe('SidebarMenuService', () => {
  const auth: { currentUser: { role: string } | null } = { currentUser: null };
  let menu: SidebarMenuService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [{ provide: AuthService, useValue: auth }] });
    menu = TestBed.inject(SidebarMenuService);
  });

  it('should open every module for the lab owner', () => {
    auth.currentUser = { role: UserRole.LabAdmin };
    expect(menu.getMenu().length).toBe(14);
    expect(menu.canOpen('/settings/audit-logs')).toBeTrue();
  });

  it('should keep a technician to the lab modules', () => {
    auth.currentUser = { role: UserRole.LabTechnician };
    expect(menu.canOpen('/laboratory/worklist?priority=STAT')).toBeTrue();
    expect(menu.canOpen('/billing/invoices')).toBeFalse();
    expect(menu.canOpen('/staff/list')).toBeFalse();
  });

  it('should show only the dashboard to an unknown role, and refuse unknown addresses', () => {
    auth.currentUser = { role: 'Something else' };
    expect(menu.getMenu().map(item => item.title)).toEqual(['Dashboard']);
    expect(menu.canOpen('/not-in-the-menu')).toBeFalse();
  });
});
