import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';

import { UserRole } from '../../core/models/lims.models';
import { AuthService } from '../../core/services/auth.service';
import { PermissionService } from '../../core/services/permission.service';
import { SidebarMenuService } from '../../core/services/sidebar-menu.service';
import { ToastService } from '../../core/services/toast.service';
import { HeaderComponent } from './header.component';

describe('HeaderComponent', () => {
  let fixture: ComponentFixture<HeaderComponent>;
  let component: HeaderComponent;
  let permissions: { getRole: jasmine.Spy };
  let auth: { logout: jasmine.Spy; currentUser: { fullName: string; companyName: string } };
  let menu: { canOpen: jasmine.Spy };
  let router: { navigateByUrl: jasmine.Spy };
  let toast: { error: jasmine.Spy };

  const root = () => fixture.nativeElement as HTMLElement;

  beforeEach(async () => {
    permissions = { getRole: jasmine.createSpy('getRole').and.returnValue(UserRole.LabAdmin) };
    auth = { logout: jasmine.createSpy('logout').and.returnValue(of({})), currentUser: { fullName: 'Asha Verma', companyName: 'Asha Diagnostics' } };
    menu = { canOpen: jasmine.createSpy('canOpen').and.returnValue(true) };
    router = { navigateByUrl: jasmine.createSpy('navigateByUrl') };
    toast = { error: jasmine.createSpy('error') };

    await TestBed.configureTestingModule({
      declarations: [HeaderComponent],
      providers: [
        { provide: PermissionService, useValue: permissions },
        { provide: AuthService, useValue: auth },
        { provide: SidebarMenuService, useValue: menu },
        { provide: Router, useValue: router },
        { provide: ToastService, useValue: toast }
      ],
      // Template uses routerLink/queryParams (no RouterTestingModule here) and the
      // <iconify-icon> custom element — neither is relevant to this component's own logic.
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(HeaderComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });

  it('should show the signed-in user, their role and their lab', () => {
    permissions.getRole.and.returnValue(UserRole.LabTechnician);
    fixture.detectChanges();

    expect(root().textContent).toContain('Asha Verma');
    expect(root().textContent).toContain('Lab Technician');
    expect(root().querySelector('#userProfileDropdownMenu')!.textContent).toContain('Asha Diagnostics');
  });

  it('should hide links the role cannot open', () => {
    menu.canOpen.and.returnValue(false);
    fixture.detectChanges();

    expect(root().querySelector('a[routerLink]')).toBeNull();
    expect(root().querySelector('.logout')).not.toBeNull();
  });

  it('should mark the sidebar toggle active when collapsed is true', () => {
    component.collapsed = true;
    fixture.detectChanges();

    expect(root().querySelector('.sidebar-toggle')!.classList).toContain('active');
  });

  it('should emit toggleSidebar when the sidebar toggle button is clicked', () => {
    fixture.detectChanges();
    const spy = jasmine.createSpy('sidebar');
    component.toggleSidebar.subscribe(spy);

    root().querySelector<HTMLElement>('.sidebar-toggle')!.click();

    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('should emit toggleTheme when the theme toggle button is clicked', () => {
    fixture.detectChanges();
    const spy = jasmine.createSpy('theme');
    component.toggleTheme.subscribe(spy);

    root().querySelector<HTMLElement>('[data-theme-toggle]')!.click();

    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('should open the profile dropdown when the profile block is clicked', () => {
    fixture.detectChanges();

    root().querySelector<HTMLElement>('[aria-expanded]')!.click();
    fixture.detectChanges();

    expect(component.profileOpen).toBeTrue();
    expect(root().querySelector('#userProfileDropdownMenu')!.classList).toContain('show');
  });

  it('should close the profile dropdown on an outside document click', () => {
    fixture.detectChanges();
    root().querySelector<HTMLElement>('[aria-expanded]')!.click();
    fixture.detectChanges();
    expect(component.profileOpen).toBeTrue();

    // toggleProfile stops propagation, so a click elsewhere on the page is what
    // reaches the component's document:click HostListener and closes it.
    document.body.click();
    fixture.detectChanges();

    expect(component.profileOpen).toBeFalse();
    expect(root().querySelector('#userProfileDropdownMenu')!.classList).not.toContain('show');
  });

  it('should close the profile dropdown when a menu link is clicked', () => {
    component.profileOpen = true;
    fixture.detectChanges();

    root().querySelector<HTMLElement>('a[routerLink="/settings/profile"]')!.click();

    expect(component.profileOpen).toBeFalse();
  });

  it('should end the session and go to the login page on logout', () => {
    component.profileOpen = true;
    fixture.detectChanges();

    root().querySelector<HTMLElement>('.logout')!.click();

    expect(auth.logout).toHaveBeenCalledTimes(1);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/auth/login', { replaceUrl: true });
    expect(component.profileOpen).toBeFalse();
  });

  it('should stay on the page and say so when logout fails', () => {
    auth.logout.and.returnValue(throwError(() => new Error('offline')));
    fixture.detectChanges();

    component.logout();

    expect(router.navigateByUrl).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(component.loggingOut).toBeFalse();
  });
});
