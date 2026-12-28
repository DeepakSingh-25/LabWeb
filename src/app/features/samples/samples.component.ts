import { ChangeDetectionStrategy, Component, ElementRef, ViewChild } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Observable } from 'rxjs';
import { Part } from '../../shared/catalog/api-data';
import { colorFor } from '../../shared/catalog/catalog-colors';
import { PagedList } from '../../shared/catalog/paged-list';
import { patientFacts } from '../../shared/workflow/people';
import { printElement } from '../../shared/workflow/print-sheet';
import { REJECTION_REASONS, Sample } from '../../shared/workflow/workflow.models';
import { WorkflowService } from '../../shared/workflow/workflow.service';

/** One label a page, for a 50 × 25 mm roll. */
const LABEL_CSS = `
.labels { font: 7.5pt/1.2 Arial, sans-serif; color: #000; }
.label { box-sizing: border-box; width: 46mm; height: 21mm; overflow: hidden; break-after: page; }
.label:last-child { break-after: auto; }
.label strong, .label span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.label app-barcode, .label svg { display: block; width: 100%; height: 8.4mm; }
.label .code { text-align: center; letter-spacing: 1px; }
`;

type Mode = 'tracking' | 'rejection' | 'barcode';

const PAGES: Record<Mode, { title: string; subtitle: string; empty: string }> = {
  tracking: { title: 'Sample Tracking', subtitle: 'Where every sample is, newest first. Accept the ones that reach the lab.', empty: 'Samples show here once they are collected.' },
  rejection: { title: 'Sample Rejection', subtitle: 'Samples that could not be used. Their tests went back to Sample Collection.', empty: 'No sample has been rejected. You can reject one in Sample Tracking.' },
  barcode: { title: 'Barcode Printing', subtitle: 'Print labels for the tubes, on a 50 × 25 mm label roll.', empty: 'Collect a sample first; its label can be printed here.' }
};

@Component({
  selector: 'app-samples',
  standalone: false,
  templateUrl: './samples.component.html',
  styleUrl: '../../shared/catalog/catalog.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class SamplesComponent extends PagedList<Sample> {
  readonly colorFor = colorFor;
  readonly facts = patientFacts;
  readonly reasons = REJECTION_REASONS;
  readonly mode: Mode;
  readonly wording: (typeof PAGES)[Mode];
  readonly picked = new Map<string, Sample>();
  status = '';
  reason = REJECTION_REASONS[0];
  remarks = '';

  @ViewChild('labels') private labels?: ElementRef<HTMLElement>;

  constructor(private readonly workflow: WorkflowService, route: ActivatedRoute) {
    super();
    this.mode = route.snapshot.data?.['mode'] ?? 'tracking';
    this.wording = PAGES[this.mode];
  }

  protected override get filtered(): boolean { return !!this.status; }
  protected override resetFilters(): void { this.status = ''; }

  protected fetchPart(text: string | null, skip: number, take: number): Observable<Part<Sample>> {
    return this.workflow.samples({ text, skip, take, status: this.mode === 'rejection' ? 'Rejected' : this.status || null });
  }

  receive(sample: Sample): void {
    this.run(this.workflow.receive(sample.id), `${sample.code} is in the lab.`);
  }

  askReject(sample: Sample): void {
    this.reason = this.reasons[0];
    this.remarks = '';
    this.open('reject', sample);
  }

  get canReject(): boolean {
    return this.reason !== 'Other' || !!this.remarks.trim();
  }

  reject(): void {
    if (!this.current || !this.canReject) return;
    this.run(this.workflow.reject(this.current.id, this.reason, this.remarks.trim() || null),
      `${this.current.code} was rejected. Its tests are waiting for a new sample.`);
  }

  // ----- labels -----
  toggle(sample: Sample): void {
    if (!this.picked.delete(sample.id)) this.picked.set(sample.id, sample);
  }

  get toPrint(): Sample[] {
    return [...this.picked.values()];
  }

  print(): void {
    if (this.labels && this.picked.size) printElement(this.labels.nativeElement, `${LABEL_CSS} @page { size: 50mm 25mm; margin: 2mm; }`);
  }
}
