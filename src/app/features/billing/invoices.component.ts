import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Observable } from 'rxjs';
import { Part } from '../../shared/catalog/api-data';
import { colorFor } from '../../shared/catalog/catalog-colors';
import { mobileText } from '../../shared/catalog/mobile';
import { rupees } from '../../shared/catalog/money';
import { PagedList } from '../../shared/catalog/paged-list';
import { Booking } from '../../shared/workflow/workflow.models';
import { BookingView, WorkflowService } from '../../shared/workflow/workflow.service';

/** The money side of the bookings: every invoice, or only the ones with something left to pay. */
@Component({
  selector: 'app-invoices',
  standalone: false,
  templateUrl: './invoices.component.html',
  styleUrl: '../../shared/catalog/catalog.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class InvoicesComponent extends PagedList<Booking> {
  readonly colorFor = colorFor;
  readonly mobileText = mobileText;
  readonly rupees = rupees;
  readonly onlyDue: boolean;
  from = '';
  to = '';

  constructor(private readonly workflow: WorkflowService, route: ActivatedRoute) {
    super();
    this.onlyDue = !!route.snapshot.data?.['onlyDue'];
  }

  protected override get filtered(): boolean { return !!(this.from || this.to); }
  protected override resetFilters(): void { this.from = this.to = ''; }

  protected fetchPart(text: string | null, skip: number, take: number): Observable<Part<Booking>> {
    return this.workflow.bookings({
      text, skip, take, view: this.onlyDue ? BookingView.Outstanding : BookingView.All, from: this.from || null, to: this.to || null
    });
  }

  payStatus(booking: Booking): string {
    if (booking.status === 'Cancelled') return 'Cancelled';
    if (!booking.balance) return 'Paid';
    return booking.paidAmount ? 'Partly paid' : 'Unpaid';
  }
}
