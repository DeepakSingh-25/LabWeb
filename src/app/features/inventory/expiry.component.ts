import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Observable } from 'rxjs';
import { Part } from '../../shared/catalog/api-data';
import { ServerList, TABLE_SIZES } from '../../shared/catalog/server-list';
import { isoDate } from '../patients/patient-age';
import { InventoryService, StockBatch } from './inventory.service';
import { EXPIRY_WARNING_DAYS, daysUntil, quantityText } from './quantities';

@Component({
  selector: 'app-expiry',
  standalone: false,
  template: `
    <app-breadcrumb title="Expiry Tracking" section="Inventory Management" subtitle="Batches in store, the ones that expire first on top."></app-breadcrumb>
    <div class="toolbar">
      <input type="search" class="form-control lims-input" placeholder="Search item or batch" aria-label="Search batches" [(ngModel)]="searchTerm" (ngModelChange)="filtersChanged()">
      <select class="form-select lims-select" aria-label="Expiry" [(ngModel)]="filter" (ngModelChange)="filtersChanged()"><option value="">All batches</option><option value="Expired">Expired</option><option value="Expires soon">Expires within {{ warningDays }} days</option></select>
      <span class="count" role="status"><ng-container *ngIf="!loading && items.length">{{ total | number }} {{ total === 1 ? 'batch' : 'batches' }}{{ narrowed ? ' found' : '' }}</ng-container><ng-container *ngIf="loading && items.length">Loading…</ng-container></span>
    </div>
    <app-list-state nouns="batches" icon="fa-solid fa-calendar-xmark" emptyText="Batches show here once goods come into stock." [loading]="loading" [failed]="loadFailed" [narrowed]="narrowed"
      [count]="items.length" (retry)="load()" (clear)="clearFilters()"></app-list-state>
    <div class="lims-card table-card" *ngIf="items.length">
      <div class="lims-table-wrap" tabindex="0" role="region" aria-label="Batches">
        <table class="lims-table">
          <thead><tr><th>Item</th><th>Batch</th><th class="num">In store</th><th>Expires on</th><th>Status</th></tr></thead>
          <tbody>
            <tr *ngFor="let batch of items; trackBy: trackById">
              <td>{{ batch.itemName }}<div class="muted">{{ batch.itemCode }}</div></td>
              <td>{{ batch.batchNumber }}</td>
              <td class="num">{{ quantityText(batch.quantity) }} {{ batch.unit }}</td>
              <td>{{ batch.expiryDate ? (batch.expiryDate | date: 'd MMM y') : 'No date' }}<div class="muted" *ngIf="batch.expiryDate">{{ daysText(batch.expiryDate) }}</div></td>
              <td><app-status [status]="status(batch)"></app-status></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
    <app-list-pager [list]="this"></app-list-pager>
    <p class="note mt-2" *ngIf="items.length">Take expired goods out in <a class="fact-link" routerLink="/inventory/stock">Stock Management</a> with the reason Expired.</p>
  `,
  styleUrl: '../../shared/catalog/catalog.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class ExpiryComponent extends ServerList<StockBatch> {
  readonly warningDays = EXPIRY_WARNING_DAYS;
  readonly quantityText = quantityText;
  override pageSizes = TABLE_SIZES;
  override pageSize = 25;
  filter = '';

  constructor(private readonly inventory: InventoryService) {
    super();
  }

  protected override get filtered(): boolean { return !!this.filter; }
  protected override resetFilters(): void { this.filter = ''; }

  protected fetchPart(text: string | null, skip: number, take: number): Observable<Part<StockBatch>> {
    const day = (days: number): string => {
      const date = new Date();
      date.setDate(date.getDate() + days);
      return isoDate(date);
    };
    return this.inventory.batches({
      text, skip, take,
      expiresFrom: this.filter === 'Expires soon' ? day(0) : null,
      expiresTo: this.filter === 'Expired' ? day(-1) : this.filter ? day(EXPIRY_WARNING_DAYS) : null
    });
  }

  status(batch: StockBatch): string {
    if (!batch.expiryDate) return 'Good';
    const days = daysUntil(batch.expiryDate);
    return days < 0 ? 'Expired' : days <= EXPIRY_WARNING_DAYS ? 'Expires soon' : 'Good';
  }

  daysText(date: string): string {
    const days = daysUntil(date);
    if (days === 0) return 'Today';
    return days > 0 ? `In ${days} ${days === 1 ? 'day' : 'days'}` : `${-days} ${days === -1 ? 'day' : 'days'} ago`;
  }

  trackById(_index: number, batch: StockBatch): string {
    return batch.id;
  }
}
