import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { UserRole } from '../../core/models/lims.models';
import { PermissionService } from '../../core/services/permission.service';
import { SidebarMenuService } from '../../core/services/sidebar-menu.service';
import { ToastService } from '../../core/services/toast.service';
import { SharedModule } from '../../shared/shared.module';
import { Staff, StaffService } from './staff.service';
import { StaffComponent } from './staff.component';

describe('Staff', () => {
  const owner: Staff = {
    id: '1', firstName: 'Asha', lastName: 'Rao', fullName: 'Asha Rao', name: 'Asha Rao', email: 'asha@x.in', mobileNo: null, role: UserRole.LabAdmin, department: null,
    isActive: true, hasSignedIn: true, isYou: true, lastLoginOn: null
  };
  const store = { search: () => of({ data: [owner], totalCount: 1 }), save: jasmine.createSpy() };

  beforeEach(() => TestBed.configureTestingModule({
    declarations: [StaffComponent],
    imports: [SharedModule],
    providers: [
      provideRouter([]),
      { provide: StaffService, useValue: store },
      { provide: ToastService, useValue: jasmine.createSpyObj('ToastService', ['success', 'error']) },
      { provide: PermissionService, useValue: { hasAnyRole: () => true } }
    ]
  }));

  it('should not let owners lock themselves out, and still send the locked fields', () => {
    const fixture = TestBed.createComponent(StaffComponent);
    const page = fixture.componentInstance;
    fixture.detectChanges();
    page.openForm(owner);
    fixture.detectChanges();
    expect(page.form.controls.role.disabled && page.form.controls.isActive.disabled && page.form.controls.email.disabled).toBeTrue();
    store.save.and.returnValue(of(owner));
    page.form.controls.mobileNo.setValue('+91 98765 00001');
    page.save();
    expect(store.save).toHaveBeenCalledOnceWith({
      firstName: 'Asha', lastName: 'Rao', email: 'asha@x.in', mobileNo: '9876500001', role: UserRole.LabAdmin, department: null, isActive: true
    }, '1');

    page.openForm();
    expect(page.form.controls.role.enabled && page.form.controls.email.enabled).toBeTrue();
  });

  it('should show the same access as the menu gives', () => {
    const access = TestBed.inject(SidebarMenuService).access([UserRole.LabAdmin, UserRole.Accountant, UserRole.InventoryManager]);
    const analytics = access.find(row => row.title === 'Reports & Analytics')!.open;
    expect(analytics[UserRole.LabAdmin]).toBe('all');
    expect(analytics[UserRole.InventoryManager]).toBe('Inventory Reports');
    expect(access.find(row => row.title === 'Settings')!.open[UserRole.Accountant]).toBe('');
  });
});
