import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Observable } from 'rxjs';
import { UserRole } from '../../core/models/lims.models';
import { Part } from '../../shared/catalog/api-data';
import { colorFor } from '../../shared/catalog/catalog-colors';
import { PagedList } from '../../shared/catalog/paged-list';
import { patientFacts } from '../../shared/workflow/people';
import { LabOrder, PRIORITIES } from '../../shared/workflow/workflow.models';
import { OrderStage, WorkflowService } from '../../shared/workflow/workflow.service';

const PAGES: Record<string, { title: string; subtitle: string; emptyTitle: string; empty: string }> = {
  worklist: {
    title: 'Test Worklist', subtitle: 'Every test being worked on, urgent ones first.',
    emptyTitle: 'No open tests', empty: 'Tests show here once their sample is collected.'
  },
  entry: {
    title: 'Result Entry', subtitle: 'Tests whose sample is in the lab and whose results are missing.',
    emptyTitle: 'No results to enter', empty: 'Accept a sample in Sample Tracking and its tests show here.'
  },
  verification: {
    title: 'Result Verification', subtitle: 'Entered results waiting for a second pair of eyes.',
    emptyTitle: 'Nothing to verify', empty: 'Results show here once a technician sends them.'
  }
};

@Component({
  selector: 'app-laboratory',
  standalone: false,
  templateUrl: './laboratory.component.html',
  styleUrl: '../../shared/catalog/catalog.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class LaboratoryComponent extends PagedList<LabOrder> {
  readonly colorFor = colorFor;
  readonly facts = patientFacts;
  readonly priorities = PRIORITIES;
  readonly stage: OrderStage;
  readonly wording: (typeof PAGES)[string];

  technicianId: string | null = null;
  priority = PRIORITIES[0];

  constructor(private readonly workflow: WorkflowService, route: ActivatedRoute) {
    super();
    this.stage = route.snapshot.data?.['stage'] ?? 'worklist';
    this.wording = PAGES[this.stage];
  }

  get canReview(): boolean { return this.can(UserRole.LabAdmin, UserRole.Pathologist); }

  protected fetchPart(text: string | null, skip: number, take: number): Observable<Part<LabOrder>> {
    return this.workflow.orders({ text, skip, take, stage: this.stage });
  }

  isOverdue(order: LabOrder): boolean {
    return !!order.dueOn && +new Date(order.dueOn) < Date.now();
  }

  isForEntry(order: LabOrder): boolean {
    return ['Ready to test', 'Draft'].includes(order.status);
  }

  assign(order: LabOrder): void {
    this.technicianId = order.technicianId;
    this.priority = order.priority;
    this.open('assign', order);
  }

  saveAssignment(): void {
    if (this.current) this.run(this.workflow.assign(this.current.id, this.technicianId, this.priority), saved =>
      `${saved.testName} is ${saved.technicianName ? `with ${saved.technicianName}` : 'not assigned to anyone'}, priority ${saved.priority}.`);
  }
}
