import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, Subject, of } from 'rxjs';

import { UserRole } from '../../core/models/lims.models';
import { PermissionService } from '../../core/services/permission.service';
import { ToastService } from '../../core/services/toast.service';
import { SharedModule } from '../../shared/shared.module';
import { ageOf, bornYearsAgo, isoDate, yearsOld } from './patient-age';
import { Patient, PatientList, PatientService } from './patient.service';
import { PatientsComponent } from './patients.component';

describe('Patient age', () => {
  const today = new Date(2026, 11, 24);

  it('should count completed years, and months or days for the very young', () => {
    expect(ageOf('1981-12-24', today)).toBe('45 years');
    expect(ageOf('1981-12-25', today)).toBe('44 years');
    expect(ageOf('2025-10-24', today)).toBe('14 months');
    expect(ageOf('2026-11-24', today)).toBe('1 month');
    expect(ageOf('2026-11-25', today)).toBe('29 days');
    expect(ageOf('2026-12-24', today)).toBe('0 days');
  });

  it('should give back the age that a date was worked out from', () => {
    expect(bornYearsAgo(45, today)).toBe('1981-12-24');
    expect(yearsOld(bornYearsAgo(45, today), today)).toBe(45);
    expect(yearsOld(bornYearsAgo(1, new Date(2028, 1, 29)), new Date(2028, 1, 29))).toBe(1);
  });
});

describe('PatientsComponent', () => {
  const meera: Patient = {
    id: '1', code: 'PAT-1001', firstName: 'Meera', lastName: 'Rao', name: 'Meera Rao', dateOfBirth: '1990-05-17', isDobEstimated: false,
    gender: 'Female', bloodGroup: 'O+', mobileNo: '9876500001', email: null, emergencyContact: null, address: null,
    medicalHistory: null, allergies: 'Penicillin', isActive: true, registeredOn: '2026-12-24T06:00:00Z'
  };
  const anil: Patient = { ...meera, id: '2', code: 'PAT-1002', firstName: 'Anil', lastName: null, name: 'Anil', gender: 'Male', allergies: null };
  const list = (data: Patient[], totalCount = data.length): PatientList => ({ data, totalCount });
  let fixture: ComponentFixture<PatientsComponent>;
  let component: PatientsComponent;
  let service: jasmine.SpyObj<PatientService>;
  let role: UserRole;
  let query: BehaviorSubject<ReturnType<typeof convertToParamMap>>;

  const page = () => fixture.nativeElement as HTMLElement;
  const start = () => {
    fixture = TestBed.createComponent(PatientsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  };

  beforeEach(() => {
    role = UserRole.LabAdmin;
    query = new BehaviorSubject(convertToParamMap({}));
    service = jasmine.createSpyObj<PatientService>('PatientService', ['search', 'save', 'delete']);
    service.search.and.returnValue(of(list([anil, meera], 5)));
    TestBed.configureTestingModule({
      declarations: [PatientsComponent],
      imports: [SharedModule],
      providers: [
        provideRouter([]),
        { provide: PatientService, useValue: service },
        { provide: ToastService, useValue: jasmine.createSpyObj('ToastService', ['success', 'error']) },
        { provide: PermissionService, useValue: { hasAnyRole: (roles: UserRole[]) => roles.includes(role) } },
        { provide: ActivatedRoute, useValue: { queryParamMap: query, snapshot: {} } }
      ]
    });
  });

  it('should show who the patient is, with the ID and allergies', () => {
    start();
    expect(page().textContent).toContain('Meera Rao');
    expect(page().textContent).toContain(`PAT-1001 · Female, ${ageOf('1990-05-17')}`);
    expect(page().textContent).toContain('Allergies: Penicillin');
    expect(page().querySelector('.count')!.textContent).toContain('5 patients');
    expect(component.ageText({ ...meera, isDobEstimated: true })).toContain('about ');
  });

  it('should ask the API once the typing stops, and ignore an older answer', () => {
    jasmine.clock().install();
    try {
      start();
      const slow = new Subject<PatientList>();
      const quick = new Subject<PatientList>();
      service.search.and.returnValues(slow, quick);
      service.search.calls.reset();

      component.searchTerm = 'me';
      component.filtersChanged();
      component.searchTerm = ' meera ';
      component.filtersChanged();
      jasmine.clock().tick(300);
      expect(service.search).toHaveBeenCalledOnceWith({ text: 'meera', isActive: null, skip: 0, take: 12 });

      component.statusFilter = 'active';
      component.filtersChanged();
      jasmine.clock().tick(300);
      expect(service.search.calls.mostRecent().args[0].isActive).toBeTrue();
      quick.next(list([meera]));
      slow.next(list([anil]));
      expect(component.items).toEqual([meera]);
      expect(component.total).toBe(1);
      expect(component.narrowed).toBeTrue();
    } finally {
      jasmine.clock().uninstall();
    }
  });

  it('should show the same patients as a table with headings', () => {
    start();
    component.layout.show(true);
    fixture.detectChanges();
    const texts = (selector: string) => [...page().querySelectorAll(selector)].map(cell => cell.textContent!.trim());
    expect(page().querySelector('.tiles')).toBeNull();
    expect(texts('thead th')).toEqual(['Patient', 'Patient ID', 'Gender, age', 'Mobile', 'Email', 'Blood group', 'Address', 'Registered', 'Status', 'Action']);
    expect(texts('tbody tr').length).toBe(2);
    expect(page().querySelector('tbody td')!.textContent).toContain(anil.name);
    page().querySelector<HTMLButtonElement>('tbody [title="Edit"]')!.click();
    expect(component.formOpen).toBeTrue();
    component.layout.show(false);
  });

  it('should fetch the page that is asked for', () => {
    service.search.and.returnValue(of(list([anil, meera], 30)));
    start();
    page().querySelector<HTMLButtonElement>('[aria-label="Page 3"]')!.click();
    expect(service.search.calls.mostRecent().args[0].skip).toBe(24);
    expect(component.page).toBe(3);
  });

  it('should show the first page after a new patient, who is on top there', () => {
    start();
    const saved = { ...anil, id: '9', code: 'PAT-1006' };
    component.goTo(2);
    service.save.and.returnValue(of(saved));
    component.openForm();
    component.form.patchValue({ firstName: ' Anil ', gender: 'Male', dateOfBirth: '1990-05-17', mobileNo: '+91 98765 00001' });
    component.save();

    expect(service.save).toHaveBeenCalledOnceWith({
      firstName: 'Anil', lastName: null, gender: 'Male', dateOfBirth: '1990-05-17', isDobEstimated: false, mobileNo: '9876500001', email: null,
      bloodGroup: null, emergencyContact: null, isActive: true, address: null, allergies: null, medicalHistory: null
    }, undefined);
    expect(service.search.calls.mostRecent().args[0].skip).toBe(0);
    expect(component.page).toBe(1);
  });

  it('should take an age instead of a date, and keep the birthday when it is saved again', () => {
    start();
    const { age, dateOfBirth } = component.form.controls;
    service.save.and.returnValue(of(meera));
    component.openForm();
    component.form.patchValue({ firstName: 'A', gender: 'Male', mobileNo: '9876500001', dateOfBirth: '1990-05-17' });
    age.setValue('45');
    expect(dateOfBirth.value).toBe('');
    component.save();
    expect(service.save.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ dateOfBirth: bornYearsAgo(45), isDobEstimated: true }));

    const guessed = { ...meera, isDobEstimated: true };
    component.openForm(guessed);
    expect(age.value).toBe(String(yearsOld('1990-05-17')));
    component.save();
    expect(service.save.calls.mostRecent().args[0].dateOfBirth).toBe('1990-05-17');

    dateOfBirth.setValue('1991-01-01');
    expect(age.value).toBe('');
  });

  it('should refuse a missing or impossible birth date and age', () => {
    start();
    component.openForm();
    component.save();
    expect(service.save).not.toHaveBeenCalled();
    expect(component.errorFor('dateOfBirth')).toBe('Enter the date of birth or the age.');
    expect(component.errorFor('gender')).toBe('Select the gender.');

    const { age, dateOfBirth } = component.form.controls;
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    dateOfBirth.setValue(isoDate(tomorrow));
    expect(component.errorFor('dateOfBirth')).toBe('Enter a date from the last 120 years.');
    for (const bad of ['0', '121', '4.5', 'abc']) {
      age.setValue(bad);
      expect(age.valid).withContext(bad).toBeFalse();
    }
  });

  it('should draw the form when ?action=new arrives while the page is open', async () => {
    spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    // As in the app: nothing here calls detectChanges after the address changes
    fixture = TestBed.createComponent(PatientsComponent);
    fixture.autoDetectChanges();
    await fixture.whenStable();
    query.next(convertToParamMap({ action: 'new' }));
    await fixture.whenStable();
    expect(page().querySelector('#patient-form')).not.toBeNull();
  });

  it('should open the form for ?action=new, only for those who may add', () => {
    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    query.next(convertToParamMap({ action: 'new' }));
    start();
    expect(component.formOpen).toBeTrue();
    expect(navigate).toHaveBeenCalled();

    role = UserRole.Pathologist;
    start();
    expect(component.formOpen).toBeFalse();
    expect(page().querySelector('[title="Edit"]')).toBeNull();
    role = UserRole.Receptionist;
    start();
    expect(!!page().querySelector('[title="Edit"]') && !page().querySelector('[title="Delete"]')).toBeTrue();
  });
});
