import { ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef, EventEmitter, Input, OnInit, Output, ViewChild } from '@angular/core';
import { finalize } from 'rxjs';
import { patientFactsOn } from './people';
import { SHEET_CSS, printElement } from './print-sheet';
import { Report, ReportTest, ResultLine } from './workflow.models';
import { WorkflowService } from './workflow.service';

const REPORT_CSS = `${SHEET_CSS}
@page small { size: A5; margin: 9mm; }
.sheet.is-a5 { page: small; font-size: 11.5px; }
.sheet-top { margin: 8px 0 0; color: #475569 !important; text-align: center; white-space: pre-line; }
`;

/** The finished report of one test, or of everything that is ready in its booking. */
@Component({
  selector: 'app-report-dialog',
  standalone: false,
  template: `
    <app-dialog title="Report" [subtitle]="report ? report.patient.name + ' · ' + report.bookingCode : ''" icon="fa-solid fa-file-medical" [wide]="true" (closed)="closed.emit()">
      <div *ngIf="orderId" class="mb-3">
        <label class="lims-form-label" for="report-scope">Show</label>
        <select id="report-scope" class="form-select lims-select" [(ngModel)]="whole" (ngModelChange)="load()">
          <option [ngValue]="false">Only this test</option>
          <option [ngValue]="true">All ready tests of this booking</option>
        </select>
      </div>
      <p *ngIf="failed" class="picker-note" role="alert">The report could not be loaded. <button type="button" class="add-link" (click)="load()">Try again</button></p>
      <p *ngIf="!report && !failed" class="picker-note" role="status">Loading the report…</p>
      <p *ngIf="report && !report.pages.length" class="picker-note" role="status">No test of this booking is approved yet.</p>
      <div class="sheet-preview" *ngIf="report as paper" [hidden]="!paper.pages.length" tabindex="0" role="region" aria-label="Report preview">
        <div #sheets>
          <article class="sheet" *ngFor="let page of paper.pages" [class.is-a5]="page.template?.pageSize === 'A5'">
            <app-letterhead [lab]="paper.lab" [showLogo]="page.template?.showLogo ?? true"></app-letterhead>
            <p class="sheet-top" *ngIf="page.template?.headerText">{{ page.template?.headerText }}</p>
            <dl class="sheet-facts">
              <div><dt>Patient</dt><dd>{{ paper.patient.name }}</dd></div>
              <div><dt>Booking</dt><dd>{{ paper.bookingCode }}, {{ paper.bookingDate | date: 'd MMM y' }}</dd></div>
              <div><dt>Age, gender</dt><dd>{{ facts(paper.patient, paper.bookingDate) }}</dd></div>
              <div><dt>Referred by</dt><dd>{{ paper.doctorName ? 'Dr. ' + paper.doctorName : 'Self' }}</dd></div>
              <div><dt>Patient ID</dt><dd>{{ paper.patient.code }}</dd></div>
            </dl>
            <section class="sheet-test" *ngFor="let test of page.tests">
              <h2>{{ test.testName }}</h2>
              <p class="sheet-note">{{ test.reportCode }}<ng-container *ngIf="test.version > 1"> · Corrected report, version {{ test.version }}</ng-container><ng-container *ngIf="test.sampleCode"> · {{ test.sampleType }} {{ test.sampleCode }}, taken {{ test.collectedOn | date: 'd MMM y, h:mm a' }}</ng-container></p>
              <table>
                <thead><tr><th>Test</th><th>Result</th><th>Unit</th><th *ngIf="paper.showRanges">Normal range</th></tr></thead>
                <tbody>
                  <tr *ngFor="let line of test.results">
                    <td>{{ line.name }}</td>
                    <td [class.abnormal]="isMarked(line)">{{ line.value }}{{ isMarked(line) ? ' (' + line.flag + ')' : '' }}</td>
                    <td>{{ line.unit }}</td>
                    <td *ngIf="paper.showRanges">{{ line.rangeText }}</td>
                  </tr>
                </tbody>
              </table>
              <p class="sheet-note" *ngIf="test.remarks"><strong>Remarks:</strong> {{ test.remarks }}</p>
              <p class="sheet-note">Approved {{ test.approvedOn | date: 'd MMM y, h:mm a' }}</p>
            </section>
            <p class="sheet-sign" *ngIf="page.template?.showSignature ?? true">{{ page.template?.signatureText || approvers(page.tests) }}</p>
            <p class="sheet-foot" *ngIf="paper.note || page.template?.footerText">{{ page.template?.footerText }}<br *ngIf="paper.note && page.template?.footerText">{{ paper.note }}</p>
          </article>
        </div>
      </div>
      <button footer type="button" class="btn btn-lims-outline" (click)="closed.emit()">Close</button>
      <button footer type="button" class="btn btn-lims-primary" [disabled]="!report?.pages?.length" (click)="print()">Print or save as PDF</button>
    </app-dialog>
  `,
  styleUrl: '../catalog/catalog.css',
  styles: [REPORT_CSS],
  changeDetection: ChangeDetectionStrategy.Eager
})
export class ReportDialogComponent implements OnInit {
  @Input({ required: true }) bookingId!: string;
  /** Left out: everything that is ready in the booking. */
  @Input() orderId?: string;
  @Output() readonly closed = new EventEmitter<void>();
  @ViewChild('sheets') private sheets?: ElementRef<HTMLElement>;

  readonly facts = patientFactsOn;
  whole = false;
  report: Report | null = null;
  failed = false;
  private loadId = 0;

  constructor(private readonly workflow: WorkflowService, private readonly view: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    const id = ++this.loadId;
    this.report = null;
    this.failed = false;
    this.workflow.report(this.bookingId, this.whole ? undefined : this.orderId).pipe(finalize(() => this.view.markForCheck())).subscribe({
      next: report => { if (id === this.loadId) this.report = report; },
      error: () => { if (id === this.loadId) this.failed = true; }
    });
  }

  isMarked(line: ResultLine): boolean {
    return !!this.report?.highlightAbnormal && !!line.flag && line.flag !== 'Normal';
  }

  approvers(tests: ReportTest[]): string {
    return [...new Set(tests.map(test => test.approvedBy).filter(Boolean))].join(', ');
  }

  print(): void {
    if (this.sheets) printElement(this.sheets.nativeElement, REPORT_CSS);
  }
}
