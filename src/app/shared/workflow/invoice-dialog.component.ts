import { ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef, EventEmitter, Input, OnInit, Output, ViewChild } from '@angular/core';
import { finalize } from 'rxjs';
import { rupees } from '../catalog/money';
import { patientFactsOn } from './people';
import { SHEET_CSS, printElement } from './print-sheet';
import { Invoice } from './workflow.models';
import { WorkflowService } from './workflow.service';

/** The bill of a booking, to look at and to print. */
@Component({
  selector: 'app-invoice-dialog',
  standalone: false,
  template: `
    <app-dialog title="Invoice" [subtitle]="invoice ? invoice.booking.invoiceCode + ' · ' + invoice.booking.patient.name : ''"
      icon="fa-solid fa-receipt" [wide]="true" (closed)="closed.emit()">
      <p *ngIf="!invoice" class="note" role="status">{{ failed ? 'The invoice could not be loaded. Close this and try again.' : 'Loading the invoice…' }}</p>
      <div class="sheet-preview" *ngIf="invoice as bill" tabindex="0" role="region" aria-label="Invoice preview">
        <article #sheet class="sheet">
          <app-letterhead [lab]="bill.lab"></app-letterhead>
          <h2>Invoice {{ bill.booking.invoiceCode }} <span class="sheet-stamp" *ngIf="bill.booking.status === 'Cancelled'">(Cancelled)</span></h2>
          <dl class="sheet-facts">
            <div><dt>Patient</dt><dd>{{ bill.booking.patient.name }}</dd></div>
            <div><dt>Date</dt><dd>{{ bill.booking.bookingDate | date: 'd MMM y' }}</dd></div>
            <div><dt>Patient ID</dt><dd>{{ bill.booking.patient.code }}</dd></div>
            <div><dt>Booking</dt><dd>{{ bill.booking.code }}</dd></div>
            <div><dt>Age, gender</dt><dd>{{ facts(bill.booking.patient, bill.booking.bookingDate) }}</dd></div>
            <div><dt>Referred by</dt><dd>{{ bill.booking.doctorName ? 'Dr. ' + bill.booking.doctorName : 'Self' }}</dd></div>
          </dl>
          <table>
            <thead><tr><th>Test or package</th><th class="money">Amount</th></tr></thead>
            <tbody>
              <tr *ngFor="let item of bill.booking.items"><td>{{ item.name }} ({{ item.code }})</td><td class="money">{{ rupees(item.price) }}</td></tr>
              <tr *ngIf="bill.booking.discountAmount"><td>Discount</td><td class="money">−{{ rupees(bill.booking.discountAmount) }}</td></tr>
              <tr *ngIf="bill.booking.taxAmount"><td>Tax ({{ bill.booking.taxPercent }}%)</td><td class="money">{{ rupees(bill.booking.taxAmount) }}</td></tr>
              <tr class="total"><td>Total</td><td class="money">{{ rupees(bill.booking.netAmount) }}</td></tr>
            </tbody>
          </table>
          <ng-container *ngIf="bill.payments.length">
            <h2>Payments</h2>
            <table>
              <tbody>
                <tr *ngFor="let payment of bill.payments">
                  <td>{{ payment.code }}</td><td>{{ payment.paidOn | date: 'd MMM y' }}</td>
                  <td>{{ payment.isRefund ? 'Refund, ' : '' }}{{ payment.method }}{{ payment.reference ? ' (' + payment.reference + ')' : '' }}</td>
                  <td class="money">{{ payment.isRefund ? '−' : '' }}{{ rupees(payment.amount) }}</td>
                </tr>
              </tbody>
            </table>
          </ng-container>
          <table>
            <tbody>
              <tr class="total" *ngIf="bill.booking.status !== 'Cancelled'"><td>{{ bill.booking.balance ? 'Balance due' : 'Paid in full' }}</td><td class="money">{{ bill.booking.balance ? rupees(bill.booking.balance) : '' }}</td></tr>
            </tbody>
          </table>
          <p class="sheet-foot" *ngIf="bill.note">{{ bill.note }}</p>
        </article>
      </div>
      <button footer type="button" class="btn btn-lims-outline" (click)="closed.emit()">Close</button>
      <button footer type="button" class="btn btn-lims-primary" [disabled]="!invoice" (click)="print()">Print or save as PDF</button>
    </app-dialog>
  `,
  styleUrl: '../catalog/catalog.css',
  styles: [SHEET_CSS],
  changeDetection: ChangeDetectionStrategy.Eager
})
export class InvoiceDialogComponent implements OnInit {
  @Input({ required: true }) bookingId!: string;
  @Output() readonly closed = new EventEmitter<void>();
  @ViewChild('sheet') private sheet?: ElementRef<HTMLElement>;

  readonly rupees = rupees;
  readonly facts = patientFactsOn;
  invoice: Invoice | null = null;
  failed = false;

  constructor(private readonly workflow: WorkflowService, private readonly view: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.workflow.invoice(this.bookingId).pipe(finalize(() => this.view.markForCheck())).subscribe({
      next: invoice => { this.invoice = invoice; },
      error: () => { this.failed = true; }
    });
  }

  print(): void {
    if (this.sheet) printElement(this.sheet.nativeElement, SHEET_CSS);
  }
}
