import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Observable, map } from 'rxjs';
import { Part } from '../../shared/catalog/api-data';
import { colorFor, initialsOf } from '../../shared/catalog/catalog-colors';
import { mobileText } from '../../shared/catalog/mobile';
import { PagedList } from '../../shared/catalog/paged-list';
import { AuthService } from '../../core/services/auth.service';
import { patientFacts } from '../../shared/workflow/people';
import { WaitingSample } from '../../shared/workflow/workflow.models';
import { WorkflowService } from '../../shared/workflow/workflow.service';
import { isoDate } from '../patients/patient-age';

type Waiting = WaitingSample & { id: string };

/** The bookings whose samples are still to be taken. */
@Component({
  selector: 'app-sample-collection',
  standalone: false,
  templateUrl: './sample-collection.component.html',
  styleUrl: '../../shared/catalog/catalog.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class SampleCollectionComponent extends PagedList<Waiting> {
  readonly colorFor = colorFor;
  readonly initialsOf = initialsOf;
  readonly mobileText = mobileText;
  readonly facts = patientFacts;

  chosen = new Set<string>();
  collectedAt = '';
  collectedBy = '';
  isHomeCollection = false;
  notes = '';
  problem = '';

  constructor(private readonly workflow: WorkflowService, private readonly auth: AuthService) {
    super();
  }

  protected fetchPart(text: string | null, skip: number, take: number): Observable<Part<Waiting>> {
    return this.workflow.waitingSamples({ text, skip, take }).pipe(
      map(part => ({ ...part, data: part.data.map(waiting => ({ ...waiting, id: waiting.bookingId })) })));
  }

  names(waiting: Waiting): string {
    return waiting.tests.map(test => test.testName).join(', ');
  }

  /** "Blood · EDTA tube, Urine" */
  tubes(waiting: Waiting): string {
    return [...new Set(waiting.tests.map(test => [test.sampleType, test.container].filter(Boolean).join(' · ')))].join(', ');
  }

  collect(waiting: Waiting): void {
    const now = new Date();
    this.chosen = new Set(waiting.tests.map(test => test.id));
    this.collectedAt = `${isoDate(now)}T${now.toTimeString().slice(0, 5)}`;
    this.collectedBy = this.auth.currentUser?.fullName ?? '';
    this.isHomeCollection = waiting.isHomeCollection;
    this.notes = '';
    this.problem = '';
    this.open('collect', waiting);
  }

  toggle(id: string): void {
    if (!this.chosen.delete(id)) this.chosen.add(id);
  }

  save(): void {
    const at = new Date(this.collectedAt);
    this.problem = !this.chosen.size ? 'Choose at least one test.'
      : !this.collectedBy.trim() ? 'Enter who took the sample.'
      : isNaN(+at) || +at > Date.now() ? 'Enter a time that has already passed.' : '';
    if (this.problem || !this.current) return;
    this.run(this.workflow.collect({
      bookingId: this.current.bookingId, orderIds: [...this.chosen], collectedOn: at.toISOString(), collectedBy: this.collectedBy.trim(),
      isHomeCollection: this.isHomeCollection, notes: this.notes.trim() || null
    }), samples => `${samples.map(sample => sample.code).join(', ')} collected. Print the labels in Barcode Printing.`);
  }
}
