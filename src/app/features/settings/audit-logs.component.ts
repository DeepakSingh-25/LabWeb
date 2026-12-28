import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Observable } from 'rxjs';
import { Part } from '../../shared/catalog/api-data';
import { PagedList } from '../../shared/catalog/paged-list';
import { TABLE_SIZES } from '../../shared/catalog/server-list';
import { AuditLog, SettingsService } from './settings.service';

@Component({
  selector: 'app-audit-logs',
  standalone: false,
  template: `
    <app-breadcrumb title="Audit Logs" section="Settings" subtitle="Who changed what, and when. It writes itself and can't be edited."></app-breadcrumb>
    <div class="toolbar">
      <input type="search" class="form-control lims-input" placeholder="Search person or record" maxlength="100" aria-label="Search the audit log" [(ngModel)]="searchTerm" (ngModelChange)="filtersChanged()">
      <select class="form-select lims-select" aria-label="Module" [(ngModel)]="module" (ngModelChange)="filtersChanged()">
        <option value="">All modules</option>
        <option *ngFor="let name of modules" [value]="name">{{ name }}</option>
      </select>
      <label class="date-label">From <input type="date" class="form-control lims-input" [(ngModel)]="from" (ngModelChange)="filtersChanged()"></label>
      <label class="date-label">To <input type="date" class="form-control lims-input" [(ngModel)]="to" (ngModelChange)="filtersChanged()"></label>
      <span class="count" role="status">
        <ng-container *ngIf="!loading && items.length">{{ total | number }} {{ total === 1 ? 'entry' : 'entries' }}</ng-container>
        <ng-container *ngIf="loading && items.length">Loading…</ng-container>
      </span>
    </div>
    <app-list-state nouns="entries" icon="fa-solid fa-shield-cat" emptyText="Every change from now on is written down here."
      [loading]="loading" [failed]="loadFailed" [narrowed]="narrowed" [count]="items.length" (retry)="load()" (clear)="clearFilters()"></app-list-state>
    <div class="lims-card table-card" *ngIf="items.length">
      <div class="lims-table-wrap" tabindex="0" role="region" aria-label="Audit log">
        <table class="lims-table">
          <thead><tr><th>Time</th><th>Person</th><th>Module</th><th>Action</th><th>Record</th><th>What changed</th></tr></thead>
          <tbody>
            <tr *ngFor="let log of items; trackBy: trackById">
              <td class="text-nowrap">{{ log.at | date: 'd MMM y, h:mm a' }}</td>
              <td>{{ log.userName }}<div class="muted">{{ log.role }}</div></td>
              <td>{{ log.module }}</td>
              <td><app-status [status]="log.action"></app-status></td>
              <td>{{ log.record }}</td>
              <td class="details">{{ log.details || '–' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
    <app-list-pager [list]="this"></app-list-pager>
  `,
  styleUrl: '../../shared/catalog/catalog.css',
  styles: ['.details { min-width: 220px; max-width: 420px; white-space: pre-line; overflow-wrap: anywhere; }'],
  changeDetection: ChangeDetectionStrategy.Eager
})
export class AuditLogsComponent extends PagedList<AuditLog> {
  override pageSizes = TABLE_SIZES;
  override pageSize = 25;
  /** As the API names them. */
  readonly modules = [
    'Bookings', 'Payments', 'Refunds', 'Samples', 'Laboratory', 'Results', 'Retests', 'Patients', 'Doctors', 'Test categories', 'Tests',
    'Test parameters', 'Reference ranges', 'Packages', 'Report templates', 'Inventory items', 'Suppliers', 'Stock', 'Purchase orders', 'Staff', 'Settings'
  ];
  module = '';
  from = '';
  to = '';

  constructor(private readonly settings: SettingsService) {
    super();
  }

  protected override get filtered(): boolean { return !!(this.module || this.from || this.to); }
  protected override resetFilters(): void { this.module = this.from = this.to = ''; }

  protected fetchPart(text: string | null, skip: number, take: number): Observable<Part<AuditLog>> {
    return this.settings.auditLogs({ text, skip, take, module: this.module || null, from: this.from || null, to: this.to || null });
  }
}
