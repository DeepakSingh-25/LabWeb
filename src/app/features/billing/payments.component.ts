import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Observable, finalize } from 'rxjs';
import { UserRole } from '../../core/models/lims.models';
import { Part } from '../../shared/catalog/api-data';
import { rupees } from '../../shared/catalog/money';
import { PagedList } from '../../shared/catalog/paged-list';
import { TABLE_SIZES } from '../../shared/catalog/server-list';
import { Booking, Payment } from '../../shared/workflow/workflow.models';
import { BookingView, WorkflowService } from '../../shared/workflow/workflow.service';

/** Money received, or with the route's `refunds`, money given back. */
@Component({
  selector: 'app-payments',
  standalone: false,
  templateUrl: './payments.component.html',
  styleUrl: '../../shared/catalog/catalog.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class PaymentsComponent extends PagedList<Payment> {
  override pageSizes = TABLE_SIZES;
  override pageSize = 25;
  readonly rupees = rupees;
  readonly refunds: boolean;
  from = '';
  to = '';

  /** The invoice a new payment or refund is for. */
  booking: Booking | null = null;
  invoiceSearch = '';
  invoices: Booking[] = [];
  invoicesState: 'busy' | 'ready' | 'failed' = 'busy';
  private searchId = 0;
  private invoiceTimer?: ReturnType<typeof setTimeout>;

  constructor(private readonly workflow: WorkflowService, route: ActivatedRoute) {
    super();
    this.refunds = !!route.snapshot.data?.['refunds'];
  }

  /** The front desk takes money; only the owner and the accountant give it back. */
  get canAdd(): boolean {
    return this.refunds ? this.can(UserRole.LabAdmin, UserRole.Accountant) : this.can(UserRole.LabAdmin, UserRole.Accountant, UserRole.Receptionist);
  }

  protected override get filtered(): boolean { return !!(this.from || this.to); }
  protected override resetFilters(): void { this.from = this.to = ''; }

  protected fetchPart(text: string | null, skip: number, take: number): Observable<Part<Payment>> {
    return this.workflow.payments({ text, skip, take, isRefund: this.refunds, from: this.from || null, to: this.to || null });
  }

  openPicker(): void {
    this.invoiceSearch = '';
    this.open('pick');
    this.findInvoices(0);
  }

  findInvoices(delay = 300): void {
    clearTimeout(this.invoiceTimer);
    const id = ++this.searchId;
    this.invoicesState = 'busy';
    this.invoiceTimer = setTimeout(() => {
      this.workflow.bookings({
        text: this.invoiceSearch.trim() || null, view: this.refunds ? BookingView.Refundable : BookingView.Outstanding, skip: 0, take: 10
      }).pipe(finalize(() => this.view.markForCheck())).subscribe({
        next: ({ data }) => {
          if (id !== this.searchId) return;
          this.invoices = data;
          this.invoicesState = 'ready';
        },
        error: () => { if (id === this.searchId) this.invoicesState = 'failed'; }
      });
    }, delay);
  }

  choose(booking: Booking): void {
    this.booking = booking;
    this.open('payment');
  }
}
