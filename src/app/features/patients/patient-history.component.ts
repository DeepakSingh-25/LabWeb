import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiResponse } from '../../core/models/lims.models';
import { ApiService } from '../../core/services/api.service';
import { SidebarMenuService } from '../../core/services/sidebar-menu.service';
import { Part, unwrap } from '../../shared/catalog/api-data';
import { mobileText } from '../../shared/catalog/mobile';
import { ServerList } from '../../shared/catalog/server-list';
import { patientFacts } from '../../shared/workflow/people';
import { BookingTest, PatientBrief } from '../../shared/workflow/workflow.models';

interface Visit { bookingId: string; bookingCode: string; bookingDate: string; doctorName: string | null; status: string; hasReport: boolean; tests: BookingTest[]; }

@Component({
  selector: 'app-patient-history',
  standalone: false,
  template: `
    <div [attr.inert]="reportFor ? '' : null">
      <app-breadcrumb title="Patient History" section="Patient Management" subtitle="Every visit of one patient, with the reports."></app-breadcrumb>
      <div class="lims-card settings-card mb-3">
        <app-patient-picker *ngIf="!patient" [isActive]="null" (chosen)="show($event)"></app-patient-picker>
        <div class="chosen" *ngIf="patient">
          <div><strong>{{ patient.name }}</strong><small>{{ patient.code }} · {{ facts(patient) }} · {{ mobileText(patient.mobileNo) }}</small></div>
          <button type="button" class="add-link" (click)="patient = null">Change</button>
        </div>
      </div>
      <ng-container *ngIf="patient">
        <div class="toolbar" *ngIf="items.length"><span class="count" role="status">{{ total | number }} {{ total === 1 ? 'visit' : 'visits' }}</span><app-view-switch></app-view-switch></div>
        <app-list-state nouns="visits" icon="fa-solid fa-clock-rotate-left" emptyText="This patient has no bookings." [loading]="loading" [failed]="loadFailed" [count]="items.length" (retry)="load()"></app-list-state>
        <!-- The same buttons on a card and in a row -->
        <ng-template #actions let-visit>
          <span class="main-actions" *ngIf="visit.hasReport && canSeeReports"><button type="button" class="btn btn-lims-outline" [attr.aria-label]="'View report of ' + visit.bookingCode" (click)="reportFor = visit.bookingId">View report</button></span>
        </ng-template>
        <ul class="tiles is-roomy" *ngIf="items.length && !layout.isList()">
          <li class="tile" *ngFor="let visit of items">
            <span class="tile-icon" style="background-color: #1264c8"><i class="fa-solid fa-calendar-check" aria-hidden="true"></i></span>
            <div class="tile-text"><h2>{{ visit.bookingDate | date: 'd MMM y' }}</h2><span class="code">{{ visit.bookingCode }} · {{ visit.doctorName ? 'Dr. ' + visit.doctorName : 'Self' }}</span></div>
            <ul class="steps"><li *ngFor="let test of visit.tests"><span>{{ test.testName }}</span><app-status [status]="test.status"></app-status></li></ul>
            <div class="tile-foot">
              <span class="foot-left"><app-status [status]="visit.status"></app-status></span>
              <ng-container *ngTemplateOutlet="actions; context: { $implicit: visit }"></ng-container>
            </div>
          </li>
        </ul>
        <div class="lims-card table-card" *ngIf="items.length && layout.isList()">
          <div class="lims-table-wrap" tabindex="0" role="region" aria-label="Visits">
            <table class="lims-table is-list">
              <thead><tr><th scope="col">Date</th><th scope="col">Booking</th><th scope="col">Doctor</th><th scope="col">Tests</th><th scope="col">Status</th><th scope="col">Action</th></tr></thead>
              <tbody>
                <tr *ngFor="let visit of items">
                  <td class="text-nowrap"><strong>{{ visit.bookingDate | date: 'd MMM y' }}</strong></td>
                  <td class="text-nowrap">{{ visit.bookingCode }}</td>
                  <td>{{ visit.doctorName ? 'Dr. ' + visit.doctorName : 'Self' }}</td>
                  <td><span class="line" *ngFor="let test of visit.tests">{{ test.testName }} <app-status [status]="test.status"></app-status></span></td>
                  <td><app-status [status]="visit.status"></app-status></td>
                  <td><ng-container *ngTemplateOutlet="actions; context: { $implicit: visit }"></ng-container></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <app-list-pager [list]="this"></app-list-pager>
      </ng-container>
    </div>
    <app-report-dialog *ngIf="reportFor" [bookingId]="reportFor" (closed)="reportFor = ''"></app-report-dialog>
  `,
  styleUrl: '../../shared/catalog/catalog.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class PatientHistoryComponent extends ServerList<Visit> {
  readonly facts = patientFacts;
  readonly mobileText = mobileText;
  readonly canSeeReports: boolean;
  patient: PatientBrief | null = null;
  reportFor = '';

  constructor(private readonly api: ApiService, menu: SidebarMenuService) {
    super();
    this.canSeeReports = menu.canOpen('/reports/list');
  }

  /** There is nothing to load until a patient is chosen. */
  override ngOnInit(): void {}

  show(patient: PatientBrief): void {
    this.patient = patient;
    this.items = [];
    this.load(1);
  }

  protected fetchPart(_text: string | null, skip: number, take: number): Observable<Part<Visit>> {
    return this.api.get<ApiResponse<{ visits: Visit[]; totalCount: number }>>(`analytics/patients/${this.patient!.id}/history`, { skip, take }).pipe(
      unwrap(), map(({ visits, totalCount }) => ({ data: visits, totalCount })));
  }
}
