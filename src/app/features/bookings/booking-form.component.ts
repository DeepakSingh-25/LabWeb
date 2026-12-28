import { ChangeDetectionStrategy, ChangeDetectorRef, Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { finalize, forkJoin } from 'rxjs';
import { ToastService } from '../../core/services/toast.service';
import { isOffline } from '../../shared/catalog/api-data';
import { LookupKind, LookupService } from '../../shared/catalog/lookup.service';
import { PRICE_PATTERN, rupees } from '../../shared/catalog/money';
import { mobileText } from '../../shared/catalog/mobile';
import { PickItem, pickItem } from '../../shared/components/lookup-picker.component';
import { Booking, PAYMENT_METHODS, PatientBrief } from '../../shared/workflow/workflow.models';
import { patientFacts } from '../../shared/workflow/people';
import { WorkflowService } from '../../shared/workflow/workflow.service';
import { isoDate } from '../patients/patient-age';

const amount = (text: string): number => (PRICE_PATTERN.test(text) ? +text : 0);

@Component({
  selector: 'app-booking-form',
  standalone: false,
  templateUrl: './booking-form.component.html',
  styleUrl: '../../shared/catalog/catalog.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class BookingFormComponent implements OnInit {
  /** Null adds a new booking. */
  @Input() booking: Booking | null = null;
  @Output() readonly closed = new EventEmitter<void>();
  @Output() readonly saved = new EventEmitter<string>();

  readonly rupees = rupees;
  readonly mobileText = mobileText;
  readonly facts = patientFacts;
  readonly methods = PAYMENT_METHODS;
  saving = false;
  submitted = false;

  patient: PatientBrief | null = null;

  readonly kinds: LookupKind[] = ['packages', 'tests'];
  chosen: PickItem[] = [];
  /** What was booked keeps its price and stays selectable, even if it is no longer offered. */
  booked: PickItem[] = [];
  /** Null until the lab's rate is known; a saved booking keeps its own. */
  taxPercent: number | null = null;
  taxFailed = false;

  readonly form = new FormGroup({
    doctorId: new FormControl<string | null>(null),
    bookingDate: new FormControl(isoDate(new Date()), { nonNullable: true, validators: [Validators.required] }),
    isHomeCollection: new FormControl(false, { nonNullable: true }),
    discount: new FormControl('', { nonNullable: true, validators: [Validators.pattern(PRICE_PATTERN)] }),
    paidNow: new FormControl('', { nonNullable: true, validators: [Validators.pattern(PRICE_PATTERN)] }),
    paymentMethod: new FormControl(PAYMENT_METHODS[0], { nonNullable: true }),
    paymentReference: new FormControl('', { nonNullable: true }),
    notes: new FormControl('', { nonNullable: true })
  });

  constructor(
    private readonly workflow: WorkflowService,
    private readonly lookups: LookupService,
    private readonly toast: ToastService,
    private readonly view: ChangeDetectorRef
  ) {}

  /** After work has started only the doctor, date, discount and notes may change. */
  get locked(): boolean {
    return !!this.booking && !this.booking.canChangeTests;
  }

  ngOnInit(): void {
    const { booking } = this;
    if (booking) {
      this.patient = booking.patient;
      this.booked = booking.items.map(item => pickItem(item.packageId ? 'packages' : 'tests', { ...item, id: (item.packageId ?? item.testId)! }));
      this.chosen = [...this.booked];
      this.taxPercent = booking.taxPercent;
      this.loadPackageTests();
      this.form.patchValue({
        doctorId: booking.doctorId, bookingDate: booking.bookingDate, isHomeCollection: booking.isHomeCollection,
        discount: booking.discountAmount ? String(booking.discountAmount) : '', notes: booking.notes ?? ''
      });
    }
    if (!booking) this.loadTax();
  }

  loadTax(): void {
    this.taxFailed = false;
    this.workflow.taxPercent().pipe(finalize(() => this.view.markForCheck())).subscribe({
      next: percent => { this.taxPercent = percent; },
      error: () => { this.taxFailed = true; }
    });
  }

  // ----- tests and packages -----
  /** The name of the chosen package that already has this test. */
  includedIn(item: PickItem): string {
    return item.kind === 'packages' ? '' : this.chosen.find(other => other.testIds?.includes(item.id))?.name ?? '';
  }

  readonly note = (item: PickItem): string => {
    const pack = this.includedIn(item);
    return pack && `in ${pack}`;
  };

  toggle(item: PickItem): void {
    if (this.chosen.some(other => other.id === item.id)) {
      this.chosen = this.chosen.filter(other => other.id !== item.id);
      return;
    }
    // Two packages with the same test would only waste money, but one test twice is an error
    this.chosen = [...this.chosen.filter(other => !item.testIds?.includes(other.id)), item];
  }

  // ----- money -----
  get gross(): number { return this.chosen.reduce((sum, item) => sum + (item.price ?? 0), 0); }
  get discount(): number { return amount(this.form.controls.discount.value); }
  get tax(): number { return Math.round((this.gross - this.discount) * (this.taxPercent ?? 0)) / 100; }
  get net(): number { return Math.max(0, this.gross - this.discount + this.tax); }
  get alreadyPaid(): number { return this.booking?.paidAmount ?? 0; }
  get due(): number { return Math.max(0, this.net - this.alreadyPaid - (this.booking ? 0 : amount(this.form.controls.paidNow.value))); }

  payAll(): void {
    this.form.controls.paidNow.setValue(String(this.net));
  }

  get patientError(): string { return this.submitted && !this.patient ? 'Search and choose the patient.' : ''; }
  get itemsError(): string { return this.submitted && !this.chosen.length ? 'Choose at least one test or package.' : ''; }
  get dateError(): string { return this.submitted && this.form.controls.bookingDate.invalid ? 'Enter the date.' : ''; }
  get discountError(): string {
    const { invalid, touched } = this.form.controls.discount;
    if (!touched && !this.submitted) return '';
    if (invalid) return 'Enter an amount like 50 or 50.50.';
    return this.discount > this.gross ? `Enter ${rupees(this.gross)} or less.` : '';
  }
  get paidError(): string {
    const { invalid, touched, value } = this.form.controls.paidNow;
    if (this.booking || (!touched && !this.submitted)) return '';
    if (invalid) return 'Enter an amount like 350 or 350.50.';
    return amount(value) > this.net ? `Enter ${rupees(this.net)} or less.` : '';
  }

  save(): void {
    if (this.saving) return;
    this.submitted = true;
    if (this.taxPercent === null || this.patientError || this.itemsError || this.dateError || this.discountError || this.paidError) return;

    const value = this.form.getRawValue();
    const paidNow = this.booking ? 0 : amount(value.paidNow);
    this.saving = true;
    this.workflow.saveBooking({
      patientId: this.patient!.id, doctorId: value.doctorId, bookingDate: value.bookingDate, isHomeCollection: value.isHomeCollection,
      notes: value.notes.trim() || null, discount: this.discount, paidNow,
      packageIds: this.chosen.filter(item => item.kind === 'packages').map(item => item.id),
      testIds: this.chosen.filter(item => item.kind === 'tests').map(item => item.id),
      paymentMethod: paidNow ? value.paymentMethod : null, paymentReference: paidNow ? value.paymentReference.trim() || null : null
    }, this.booking?.id).pipe(finalize(() => { this.saving = false; this.view.markForCheck(); })).subscribe({
      next: saved => this.saved.emit(`${saved.code} for ${saved.patient.name} was ${this.booking ? 'updated' : 'added'}.`),
      error: error => { if (isOffline(error)) this.toast.error('Could not reach the server. Check your connection and try again.', 'Not saved'); }
    });
  }

  trackById(_index: number, item: { id: string }): string {
    return item.id;
  }

  /** A saved booking doesn't say which tests its packages have; without them a test could be booked twice. */
  private loadPackageTests(): void {
    const packages = this.booked.filter(item => item.kind === 'packages');
    if (!packages.length || this.locked) return;
    forkJoin(packages.map(item => this.lookups.find('packages', { id: item.id, take: 1 }))).pipe(finalize(() => this.view.markForCheck())).subscribe({
      next: answers => answers.forEach(({ data }, index) => { packages[index].testIds = data[0]?.testIds ?? null; }),
      // The API refuses a test that is in the bill twice
      error: () => undefined
    });
  }
}
