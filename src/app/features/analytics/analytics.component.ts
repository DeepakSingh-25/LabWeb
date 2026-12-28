import { ChangeDetectionStrategy, Component } from '@angular/core';
import { formatDate, formatNumber } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { Observable, finalize, map } from 'rxjs';
import { ApiResponse } from '../../core/models/lims.models';
import { ApiService } from '../../core/services/api.service';
import { Part, unwrap } from '../../shared/catalog/api-data';
import { rupees } from '../../shared/catalog/money';
import { ServerList, TABLE_SIZES } from '../../shared/catalog/server-list';
import { isoDate } from '../patients/patient-age';
import { Column, REPORTS, ReportPage, Row, toCsv } from './report-table';

/** One page of the figures, and the sums of all of them. */
interface Figures extends Part<Row> { total: Row | null; }

/** A table of figures between two dates; the route's `report` says which one. */
@Component({
  selector: 'app-analytics',
  standalone: false,
  template: `
    <app-breadcrumb [title]="report.title" [section]="report.section" [subtitle]="report.subtitle">
      <button type="button" class="btn btn-lims-outline d-inline-flex align-items-center gap-2" [disabled]="!items.length || downloading" (click)="download()"><i class="fa-solid fa-download" aria-hidden="true"></i> {{ downloading ? 'Preparing…' : 'Download for Excel' }}</button>
    </app-breadcrumb>
    <form class="toolbar" (ngSubmit)="apply()">
      <label class="date-label">From <input type="date" name="from" class="form-control lims-input" [max]="to" [(ngModel)]="from"></label>
      <label class="date-label">To <input type="date" name="to" class="form-control lims-input" [min]="from" [(ngModel)]="to"></label>
      <select *ngIf="report.byMonth" name="group" class="form-select lims-select" aria-label="Put together by" [(ngModel)]="byMonth"><option [ngValue]="false">Day by day</option><option [ngValue]="true">Month by month</option></select>
      <button type="submit" class="btn btn-lims-primary" [disabled]="loading || !from || !to || from > to">Show</button>
      <span class="count" role="status">{{ loading ? 'Loading…' : from > to ? 'The first date is after the second.' : '' }}</span>
    </form>
    <app-list-state nouns="figures" [icon]="report.icon" [loading]="loading" [failed]="loadFailed" [count]="items.length" emptyTitle="Nothing to show" [emptyText]="report.empty" (retry)="load()"></app-list-state>
    <div class="lims-card table-card" *ngIf="items.length">
      <div class="lims-table-wrap" tabindex="0" role="region" [attr.aria-label]="report.title">
        <table class="lims-table">
          <thead><tr><th *ngFor="let column of columns" scope="col" [class.num]="isNumber(column)">{{ column.label }}</th><th *ngIf="report.warn" scope="col">Note</th></tr></thead>
          <tbody>
            <tr *ngFor="let row of items">
              <td *ngFor="let column of columns" [class.num]="isNumber(column)">{{ show(row[column.key], column) }}</td>
              <td *ngIf="report.warn"><app-status *ngFor="let warning of report.warn(row)" class="me-1" [status]="warning"></app-status></td>
            </tr>
            <tr *ngIf="total > 1">
              <td *ngFor="let column of columns; let first = first" [class.num]="isNumber(column)"><strong>{{ first ? 'Total' : column.total ? show(sums?.[column.key] ?? null, column) : '' }}</strong></td>
              <td *ngIf="report.warn"></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
    <app-list-pager [list]="this"></app-list-pager>
    <p class="note mt-2" *ngIf="items.length && report.note">{{ report.note }}</p>
  `,
  styleUrl: '../../shared/catalog/catalog.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class AnalyticsComponent extends ServerList<Row> {
  readonly report: ReportPage;
  override pageSizes = TABLE_SIZES;
  override pageSize = 25;
  /** The totals of every page together, worked out by the API. */
  sums: Row | null = null;
  columns: Column[] = [];
  downloading = false;
  from: string;
  to = isoDate(new Date());
  byMonth = false;
  /** What the rows on screen are of, while the fields may already say something else. */
  private query: { from: string; to: string; byMonth?: boolean };

  constructor(private readonly api: ApiService, route: ActivatedRoute) {
    super();
    this.report = REPORTS[route.snapshot.data?.['report']];
    const start = new Date();
    start.setDate(start.getDate() - 29);
    this.from = isoDate(start);
    this.query = { from: this.from, to: this.to };
  }

  apply(): void {
    this.query = { from: this.from, to: this.to, ...(this.report.byMonth && this.byMonth ? { byMonth: true } : {}) };
    this.load(1);
  }

  protected fetchPart(_text: string | null, skip: number, take: number): Observable<Part<Row>> {
    return this.figures({ skip, take }).pipe(map(figures => {
      this.sums = figures.total;
      // Money is left out for the roles that may not see it
      this.columns = this.report.columns.filter(column => column.kind !== 'money' || (figures.total?.[column.key] ?? null) !== null);
      return figures;
    }));
  }

  isNumber(column: Column): boolean {
    return ['money', 'number', 'hours'].includes(column.kind ?? '');
  }

  show(value: Row[string], column: Column): string {
    if (value === null || value === undefined || value === '') return '–';
    switch (column.kind) {
      case 'money': return rupees(+value);
      case 'number': return (+value).toLocaleString('en-IN', { maximumFractionDigits: 2 });
      case 'hours': return +value < 48 ? `${formatNumber(+value, 'en-US', '1.0-1')} hours` : `${formatNumber(+value / 24, 'en-US', '1.0-1')} days`;
      case 'date': return formatDate(String(value), 'd MMM y', 'en-US');
      case 'period': return formatDate(String(value), this.query.byMonth ? 'MMM y' : 'd MMM y', 'en-US');
      default: return column.key === 'doctorName' ? `Dr. ${value}` : String(value);
    }
  }

  /** Every page of what is on screen, in one file. */
  download(): void {
    if (this.downloading) return;
    const { from, to } = this.query;
    this.downloading = true;
    this.figures({}).pipe(finalize(() => { this.downloading = false; this.view.markForCheck(); })).subscribe({
      next: ({ data }) => {
        // The mark in front tells Excel that the file is UTF-8
        const link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob(['\uFEFF', toCsv(this.columns, data)], { type: 'text/csv;charset=utf-8' }));
        link.download = `${this.report.title.toLowerCase().replace(/ /g, '-')}-${from}-to-${to}.csv`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      },
      error: () => this.toast.error('The file could not be made. Try again.', 'Not downloaded')
    });
  }

  /** Without a page, all the rows. */
  private figures(page: { skip?: number; take?: number }): Observable<Figures> {
    return this.api.get<ApiResponse<Figures>>(this.report.path, { ...this.query, ...page }).pipe(unwrap());
  }
}
