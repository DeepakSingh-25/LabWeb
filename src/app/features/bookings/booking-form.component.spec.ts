import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ToastService } from '../../core/services/toast.service';
import { LookupKind, LookupSearch, LookupService } from '../../shared/catalog/lookup.service';
import { PickItem, pickItem } from '../../shared/components/lookup-picker.component';
import { Booking, PatientBrief } from '../../shared/workflow/workflow.models';
import { WorkflowModule } from '../../shared/workflow/workflow.module';
import { WorkflowService } from '../../shared/workflow/workflow.service';
import { PatientService } from '../patients/patient.service';
import { BookingFormComponent } from './booking-form.component';

describe('BookingFormComponent', () => {
  const patient: PatientBrief = { id: 'p', code: 'PAT-1001', name: 'Meera Rao', gender: 'Female', dateOfBirth: '1990-05-17', isDobEstimated: false, mobileNo: '9876500001' };
  const offered: PickItem[] = [
    pickItem('tests', { id: 'cbc', code: 'CBC', name: 'Blood count', price: 350, hint: 'Blood' }),
    pickItem('tests', { id: 'fbs', code: 'FBS', name: 'Sugar', price: 120.5, hint: 'Blood' }),
    pickItem('packages', { id: 'full', code: 'FULL', name: 'Full body', price: 400, testIds: ['cbc'] })
  ];
  const find = (kind: LookupKind, search: LookupSearch) => {
    const data = offered.filter(item => item.kind === kind && (!search.id || item.id === search.id));
    return of({ data, totalCount: data.length });
  };
  const booking = {
    id: 'b', code: 'BK-1001', patient, doctorId: 'gone', doctorName: 'Old Doctor', bookingDate: '2026-12-20', isHomeCollection: true, notes: null,
    items: [{ testId: 'old', packageId: null, code: 'OLD', name: 'Old test', price: 90 }], discountAmount: 10, taxPercent: 0, paidAmount: 30, canChangeTests: true
  } as unknown as Booking;
  let fixture: ComponentFixture<BookingFormComponent>;
  let form: BookingFormComponent;
  let workflow: jasmine.SpyObj<WorkflowService>;

  const start = (edited: Booking | null = null) => {
    fixture = TestBed.createComponent(BookingFormComponent);
    form = fixture.componentInstance;
    form.booking = edited;
    fixture.detectChanges();
  };
  const pick = (id: string) => form.toggle(offered.find(item => item.id === id)!);

  beforeEach(() => {
    workflow = jasmine.createSpyObj('WorkflowService', ['taxPercent', 'saveBooking']);
    workflow.taxPercent.and.returnValue(of(5));
    workflow.saveBooking.and.returnValue(of({ code: 'BK-1002', patient } as Booking));
    TestBed.configureTestingModule({
      declarations: [BookingFormComponent],
      imports: [WorkflowModule],
      providers: [
        provideRouter([]),
        { provide: WorkflowService, useValue: workflow },
        { provide: LookupService, useValue: { find } },
        { provide: PatientService, useValue: {} },
        { provide: ToastService, useValue: jasmine.createSpyObj('ToastService', ['success', 'error']) }
      ]
    });
  });

  it('should ask for the patient and a test before it saves', () => {
    start();
    form.save();
    fixture.detectChanges();
    expect(workflow.saveBooking).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Search and choose the patient.');
    expect(fixture.nativeElement.textContent).toContain('Choose at least one test or package.');
  });

  it('should add up like the API: discount first, then tax', () => {
    start();
    pick('cbc');
    pick('fbs');
    form.form.controls.discount.setValue('20.5');
    expect(form.gross).toBe(470.5);
    expect(form.tax).toBe(22.5);
    expect(form.net).toBe(472.5);
    form.payAll();
    expect(form.due).toBe(0);
    form.form.controls.paidNow.setValue('472.6');
    form.form.controls.paidNow.markAsTouched();
    expect(form.paidError).toBe('Enter ₹472.50 or less.');
  });

  it('should not book a test twice that is already in a package', () => {
    start();
    form.patient = patient;
    pick('cbc');
    pick('full');
    expect(form.chosen.map(item => item.id)).toEqual(['full']);
    expect(form.includedIn(offered[0])).toBe('Full body');
    form.form.patchValue({ paidNow: '100', paymentMethod: 'UPI', paymentReference: ' T1 ' });
    form.save();
    const [input, id] = workflow.saveBooking.calls.mostRecent().args;
    expect(id).toBeUndefined();
    expect(input).toEqual(jasmine.objectContaining({ patientId: 'p', packageIds: ['full'], testIds: [], paidNow: 100, paymentMethod: 'UPI', paymentReference: 'T1', discount: 0 }));
  });

  it('should keep the old price, tax and doctor of a booking that is edited', () => {
    start(booking);
    expect(form.gross).toBe(90);
    expect(form.net).toBe(80);
    expect(form.due).toBe(50);
    expect(fixture.nativeElement.querySelector('#booking-doctor').textContent).toContain('Dr. Old Doctor');
    form.save();
    expect(workflow.saveBooking.calls.mostRecent().args).toEqual([jasmine.objectContaining({ testIds: ['old'], doctorId: 'gone', paidNow: 0, paymentMethod: null }), 'b']);
  });

  it('should know the tests of a package that was booked before', () => {
    start({ ...booking, items: [{ testId: null, packageId: 'full', code: 'FULL', name: 'Full body', price: 380 }] });
    fixture.detectChanges();
    expect(form.gross).toBe(380);
    expect(form.includedIn(offered[0])).toBe('Full body');
    const cbc = [...fixture.nativeElement.querySelectorAll('.picker-row')].find((row: HTMLElement) => row.textContent!.includes('Blood count')) as HTMLElement;
    expect(cbc.querySelector('input')!.disabled).toBeTrue();
    expect(cbc.textContent).toContain('in Full body');
  });

  it('should lock the patient and the tests once work has started', () => {
    start({ ...booking, canChangeTests: false });
    expect(fixture.nativeElement.querySelectorAll('.picker-row').length).toBe(1);
    expect(fixture.nativeElement.querySelector('app-lookup-picker')).toBeNull();
    expect(fixture.nativeElement.querySelector('.chosen button')).toBeNull();
  });
});
