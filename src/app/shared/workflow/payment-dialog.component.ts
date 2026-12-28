import { ChangeDetectionStrategy, ChangeDetectorRef, Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { ToastService } from '../../core/services/toast.service';
import { isoDate } from '../../features/patients/patient-age';
import { isOffline } from '../catalog/api-data';
import { PRICE_PATTERN, rupees } from '../catalog/money';
import { Booking, PAYMENT_METHODS } from './workflow.models';
import { WorkflowService } from './workflow.service';

/** Takes money for an invoice, or gives it back. */
@Component({
  selector: 'app-payment-dialog',
  standalone: false,
  template: `
    <app-dialog [title]="refund ? 'Give a refund' : 'Take a payment'" [subtitle]="booking.invoiceCode + ' · ' + booking.patient.name"
      [icon]="refund ? 'fa-solid fa-money-bill-transfer' : 'fa-solid fa-credit-card'" [busy]="saving" (closed)="closed.emit()">
      <form id="payment-form" class="row g-3" [formGroup]="form" (ngSubmit)="save()" autocomplete="off">
        <div class="col-12">
          <dl class="sum">
            <div><dt>Bill</dt><dd>{{ rupees(booking.netAmount) }}</dd></div>
            <div><dt>Paid so far</dt><dd>{{ rupees(booking.paidAmount) }}</dd></div>
            <div class="is-total"><dt>{{ refund ? 'Can be refunded' : 'Still due' }}</dt><dd>{{ rupees(limit) }}</dd></div>
          </dl>
        </div>
        <div class="col-md-6">
          <label class="lims-form-label" for="payment-amount">Amount (₹) <span class="needed" aria-hidden="true">*</span></label>
          <input id="payment-amount" type="text" inputmode="decimal" class="form-control lims-input" formControlName="amount"
            aria-required="true" aria-describedby="payment-amount-error" [attr.aria-invalid]="!!amountError">
          <span id="payment-amount-error" class="lims-form-error" aria-live="polite">{{ amountError }}</span>
        </div>
        <div class="col-md-6">
          <label class="lims-form-label" for="payment-method">Method</label>
          <select id="payment-method" class="form-select lims-select w-100" formControlName="method">
            <option *ngFor="let method of methods" [value]="method">{{ method }}</option>
          </select>
        </div>
        <div class="col-md-6">
          <label class="lims-form-label" for="payment-date">Date</label>
          <input id="payment-date" type="date" class="form-control lims-input" [max]="today" formControlName="paidOn"
            aria-describedby="payment-date-error">
          <span id="payment-date-error" class="lims-form-error" aria-live="polite">{{ dateError }}</span>
        </div>
        <div class="col-md-6">
          <label class="lims-form-label" for="payment-reference">Reference (optional)</label>
          <input id="payment-reference" type="text" maxlength="100" class="form-control lims-input" placeholder="UPI or card number" formControlName="reference">
        </div>
        <div class="col-12" *ngIf="refund">
          <label class="lims-form-label" for="payment-reason">Reason for the refund <span class="needed" aria-hidden="true">*</span></label>
          <textarea id="payment-reason" rows="2" maxlength="300" class="form-control lims-input" formControlName="reason"
            aria-required="true" aria-describedby="payment-reason-error"></textarea>
          <span id="payment-reason-error" class="lims-form-error" aria-live="polite">{{ reasonError }}</span>
        </div>
      </form>
      <button footer type="button" class="btn btn-lims-outline" [disabled]="saving" (click)="closed.emit()">Cancel</button>
      <button footer type="submit" form="payment-form" class="btn btn-lims-primary" [disabled]="saving">
        {{ saving ? 'Saving…' : refund ? 'Record refund' : 'Record payment' }}
      </button>
    </app-dialog>
  `,
  styleUrl: '../catalog/catalog.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class PaymentDialogComponent implements OnInit {
  @Input({ required: true }) booking!: Booking;
  @Input() refund = false;
  @Output() readonly closed = new EventEmitter<void>();
  /** The message to show. */
  @Output() readonly saved = new EventEmitter<string>();

  readonly rupees = rupees;
  readonly methods = PAYMENT_METHODS;
  readonly today = isoDate(new Date());
  saving = false;

  readonly form = new FormGroup({
    amount: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(PRICE_PATTERN)] }),
    method: new FormControl(PAYMENT_METHODS[0], { nonNullable: true }),
    paidOn: new FormControl(this.today, { nonNullable: true, validators: [Validators.required] }),
    reference: new FormControl('', { nonNullable: true }),
    reason: new FormControl('', { nonNullable: true })
  });

  constructor(private readonly workflow: WorkflowService, private readonly toast: ToastService, private readonly view: ChangeDetectorRef) {}

  get limit(): number {
    return this.refund ? this.booking.refundable : this.booking.balance;
  }

  ngOnInit(): void {
    this.form.controls.amount.setValue(String(this.limit));
  }

  get amountError(): string {
    const control = this.form.controls.amount;
    if (!control.touched) return '';
    const amount = +control.value;
    if (control.invalid || !amount) return 'Enter an amount like 350 or 350.50.';
    return amount > this.limit ? `Enter ${rupees(this.limit)} or less.` : '';
  }

  get dateError(): string {
    const { value, touched } = this.form.controls.paidOn;
    return touched && (!value || value > this.today) ? 'Enter today or an earlier date.' : '';
  }

  get reasonError(): string {
    const { value, touched } = this.form.controls.reason;
    return this.refund && touched && !value.trim() ? 'Enter the reason.' : '';
  }

  save(): void {
    if (this.saving) return;
    this.form.markAllAsTouched();
    if (this.amountError || this.dateError || this.reasonError) return;
    const value = this.form.getRawValue();
    this.saving = true;
    this.workflow.addPayment({
      bookingId: this.booking.id, amount: +value.amount, method: value.method, paidOn: value.paidOn,
      reference: value.reference.trim() || null, refundReason: this.refund ? value.reason.trim() : null
    }).pipe(finalize(() => { this.saving = false; this.view.markForCheck(); })).subscribe({
      next: payment => this.saved.emit(`${rupees(payment.amount)} ${this.refund ? 'refunded' : 'received'} for ${payment.invoiceCode}.`),
      error: error => { if (isOffline(error)) this.toast.error('Could not reach the server. Check your connection and try again.', 'Not saved'); }
    });
  }
}
