import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { UserRole } from '../../core/models/lims.models';
import { PermissionService } from '../../core/services/permission.service';
import { ToastService } from '../../core/services/toast.service';
import { SharedModule } from '../../shared/shared.module';
import { Doctor, DoctorService } from './doctor.service';
import { DoctorsComponent } from './doctors.component';

describe('DoctorsComponent', () => {
  const part = <T>(data: T[], totalCount = data.length) => ({ data, totalCount });
  const meera: Doctor = {
    id: '1', name: 'Meera Rao', specialization: 'Cardiologist', hospital: 'City Hospital', mobileNo: '9876500001',
    email: 'meera@clinic.com', address: null, isActive: true
  };
  const anil: Doctor = { ...meera, id: '2', name: 'Anil', specialization: 'Dentist', hospital: null, mobileNo: '9876500002', email: null, isActive: false };
  let fixture: ComponentFixture<DoctorsComponent>;
  let component: DoctorsComponent;
  let service: jasmine.SpyObj<DoctorService>;
  let role: UserRole;

  const page = () => fixture.nativeElement as HTMLElement;
  const start = () => {
    fixture = TestBed.createComponent(DoctorsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  };

  beforeEach(() => {
    role = UserRole.LabAdmin;
    service = jasmine.createSpyObj<DoctorService>('DoctorService', ['search', 'save', 'delete']);
    service.search.and.returnValue(of(part([anil, meera])));
    TestBed.configureTestingModule({
      declarations: [DoctorsComponent],
      imports: [SharedModule],
      providers: [
        provideRouter([]),
        { provide: DoctorService, useValue: service },
        { provide: ToastService, useValue: jasmine.createSpyObj('ToastService', ['success', 'error']) },
        { provide: PermissionService, useValue: { hasAnyRole: (roles: UserRole[]) => roles.includes(role) } }
      ]
    });
  });

  it('should show who the doctor is and how to reach them', () => {
    start();
    expect(page().textContent).toContain('Dr. Meera Rao');
    expect(page().querySelector('a[href="tel:+919876500001"]')!.textContent).toBe('98765 00001');
    expect(component.initialsOf(meera.name)).toBe('MR');
    expect(component.initialsOf(anil.name)).toBe('A');
  });

  it('should let the API filter, and say how many match', () => {
    start();
    service.search.and.returnValue(of(part([anil], 30)));
    component.statusFilter = 'inactive';
    component.load(1);
    fixture.detectChanges();
    expect(service.search.calls.mostRecent().args[0]).toEqual({ text: null, isActive: false, skip: 0, take: 12 });
    expect(page().querySelector('.count')!.textContent).toContain('30 doctors found');
    expect(page().querySelector('app-pager')!.textContent).toContain('Showing 1–12 of 30');
  });

  it('should let reception add and edit, but only the owner delete', () => {
    const buttons = () => [!!page().querySelector('[title="Edit"]'), !!page().querySelector('[title="Delete"]')];
    start();
    expect(buttons()).toEqual([true, true]);
    role = UserRole.Receptionist;
    start();
    expect(buttons()).toEqual([true, false]);
    role = UserRole.Pathologist;
    start();
    expect(buttons()).toEqual([false, false]);
  });

  it('should send the name without its title and the mobile as 10 digits', () => {
    start();
    service.save.and.returnValue(of(meera));
    component.openForm();
    component.form.patchValue({ name: ' Dr. Meera Rao ', specialization: ' Cardiologist ', mobileNo: '+91 98765-00001', email: ' ' });
    component.save();

    expect(service.save).toHaveBeenCalledOnceWith({
      name: 'Meera Rao', specialization: 'Cardiologist', hospital: null, mobileNo: '9876500001', email: null, address: null, isActive: true
    }, undefined);
  });

  it('should refuse a missing name, a wrong mobile and a wrong email', () => {
    start();
    component.openForm();
    const { name, mobileNo, email } = component.form.controls;
    name.setValue('Dr. ');
    expect(name.valid).toBeFalse();
    name.setValue('Drishti Rao');
    expect(name.valid).toBeTrue();
    for (const bad of ['', '12345', '5876500001', '98765000011']) {
      mobileNo.setValue(bad);
      expect(mobileNo.valid).withContext(bad).toBeFalse();
    }
    for (const good of ['9876500001', '919876500001', '09876500001', '9198765000']) {
      mobileNo.setValue(good);
      expect(mobileNo.valid).withContext(good).toBeTrue();
    }
    email.setValue('meera');
    expect(email.valid).toBeFalse();
    email.setValue(' meera@clinic.com ');
    expect(email.valid).toBeTrue();
  });
});
