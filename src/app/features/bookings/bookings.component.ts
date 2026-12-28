import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable } from 'rxjs';
import { UserRole } from '../../core/models/lims.models';
import { Part } from '../../shared/catalog/api-data';
import { colorFor, initialsOf } from '../../shared/catalog/catalog-colors';
import { mobileText } from '../../shared/catalog/mobile';
import { rupees } from '../../shared/catalog/money';
import { PagedList } from '../../shared/catalog/paged-list';
import { patientFacts } from '../../shared/workflow/people';
import { BOOKING_STATUSES, Booking } from '../../shared/workflow/workflow.models';
import { WorkflowService } from '../../shared/workflow/workflow.service';

/** All bookings; with the route's `status`, only the ones in that state. */
@Component({
  selector: 'app-bookings',
  standalone: false,
  templateUrl: './bookings.component.html',
  styleUrl: '../../shared/catalog/catalog.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class BookingsComponent extends PagedList<Booking> {
  readonly statuses = BOOKING_STATUSES;
  readonly colorFor = colorFor;
  readonly initialsOf = initialsOf;
  readonly mobileText = mobileText;
  readonly rupees = rupees;
  readonly facts = patientFacts;
  readonly fixedStatus: string;

  status = '';
  from = '';
  to = '';
  reason = '';

  constructor(private readonly workflow: WorkflowService, route: ActivatedRoute, router: Router) {
    super();
    this.fixedStatus = route.snapshot.data?.['status'] ?? '';
    // "New booking" on the dashboard leads here with ?action=new
    this.openFromLink(route, router, 'form', () => this.canEdit);
  }

  get canEdit(): boolean { return this.can(UserRole.LabAdmin, UserRole.Receptionist); }

  protected override get filtered(): boolean { return !!(this.status || this.from || this.to); }
  protected override resetFilters(): void { this.status = this.from = this.to = ''; }

  protected fetchPart(text: string | null, skip: number, take: number): Observable<Part<Booking>> {
    return this.workflow.bookings({ text, skip, take, status: this.fixedStatus || this.status || null, from: this.from || null, to: this.to || null });
  }

  names(booking: Booking): string {
    return booking.items.map(item => item.name).join(', ');
  }

  progress(booking: Booking): string {
    const done = booking.tests.filter(test => test.status === 'Approved').length;
    return `${done} of ${booking.tests.length} ${booking.tests.length === 1 ? 'report' : 'reports'} ready`;
  }

  /** Verified results can't be thrown away. */
  canCancel(booking: Booking): boolean {
    return this.canEdit && booking.status !== 'Cancelled' && !booking.tests.some(test => ['To approve', 'Approved'].includes(test.status));
  }

  askCancel(booking: Booking): void {
    this.reason = '';
    this.open('cancel', booking);
  }

  cancelBooking(): void {
    const reason = this.reason.trim();
    if (!reason || !this.current) return;
    this.run(this.workflow.cancelBooking(this.current.id, reason), saved =>
      `${saved.code} was cancelled.${saved.refundable ? ` ${rupees(saved.refundable)} can be refunded in Billing.` : ''}`);
  }
}
