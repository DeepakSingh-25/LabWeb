import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Observable } from 'rxjs';
import { Part } from '../../shared/catalog/api-data';
import { PagedList } from '../../shared/catalog/paged-list';
import { TABLE_SIZES } from '../../shared/catalog/server-list';
import { Retest } from '../../shared/workflow/workflow.models';
import { WorkflowService } from '../../shared/workflow/workflow.service';

@Component({
  selector: 'app-retests',
  standalone: false,
  template: `
    <app-breadcrumb title="Retest Management" section="Laboratory Management" subtitle="Tests that had to be done again, and why. A retest is asked for in Result Verification."></app-breadcrumb>
    <div class="toolbar">
      <input type="search" class="form-control lims-input" placeholder="Search test, patient or booking" maxlength="100"
        aria-label="Search retests" [(ngModel)]="searchTerm" (ngModelChange)="filtersChanged()">
      <span class="count" role="status">
        <ng-container *ngIf="!loading && items.length">{{ total | number }} {{ total === 1 ? 'retest' : 'retests' }}{{ narrowed ? ' found' : '' }}</ng-container>
        <ng-container *ngIf="loading && items.length">Loading…</ng-container>
      </span>
    </div>
    <app-list-state nouns="retests" icon="fa-solid fa-rotate-left" emptyText="When a result looks wrong, ask for a retest in Result Verification."
      [loading]="loading" [failed]="loadFailed" [narrowed]="narrowed" [count]="items.length" (retry)="load()" (clear)="clearFilters()"></app-list-state>
    <div class="lims-card table-card" *ngIf="items.length">
      <div class="lims-table-wrap" tabindex="0" role="region" aria-label="Retests">
        <table class="lims-table">
          <thead><tr><th>Asked on</th><th>Test</th><th>Patient</th><th>Reason</th><th>Asked by</th><th>Status now</th></tr></thead>
          <tbody>
            <tr *ngFor="let retest of items; trackBy: trackById">
              <td>{{ retest.requestedOn | date: 'd MMM y, h:mm a' }}</td>
              <td>{{ retest.testName }}<div class="muted">{{ retest.orderCode }}</div></td>
              <td>{{ retest.patientName }}<div class="muted">{{ retest.bookingCode }}</div></td>
              <td>{{ retest.reason }}</td>
              <td>{{ retest.requestedBy }}</td>
              <td><app-status [status]="retest.status"></app-status></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
    <app-list-pager [list]="this"></app-list-pager>
  `,
  styleUrl: '../../shared/catalog/catalog.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class RetestsComponent extends PagedList<Retest> {
  override pageSizes = TABLE_SIZES;
  override pageSize = 25;
  constructor(private readonly workflow: WorkflowService) {
    super();
  }

  protected fetchPart(text: string | null, skip: number, take: number): Observable<Part<Retest>> {
    return this.workflow.retests({ text, skip, take });
  }
}
