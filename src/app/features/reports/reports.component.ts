import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Observable } from 'rxjs';
import { UserRole } from '../../core/models/lims.models';
import { Part } from '../../shared/catalog/api-data';
import { colorFor } from '../../shared/catalog/catalog-colors';
import { PagedList } from '../../shared/catalog/paged-list';
import { patientFacts } from '../../shared/workflow/people';
import { LabOrder } from '../../shared/workflow/workflow.models';
import { OrderStage, WorkflowService } from '../../shared/workflow/workflow.service';

const PAGES: Record<string, { title: string; subtitle: string; emptyTitle: string; empty: string }> = {
  reports: { title: 'Report List', subtitle: 'Every report that is ready or waits for approval, newest first.', emptyTitle: 'No reports yet', empty: 'A report shows here once its results are verified.' },
  approval: { title: 'Pending Reports', subtitle: 'Verified results that a pathologist still has to approve.', emptyTitle: 'Nothing to approve', empty: 'A report waits here after its results are verified.' },
  approved: { title: 'Approved Reports', subtitle: 'Reports that are ready to print and hand over.', emptyTitle: 'No approved reports yet', empty: 'Reports show here once a pathologist approves them.' }
};

@Component({
  selector: 'app-reports',
  standalone: false,
  templateUrl: './reports.component.html',
  styleUrl: '../../shared/catalog/catalog.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class ReportsComponent extends PagedList<LabOrder> {
  readonly colorFor = colorFor;
  readonly facts = patientFacts;
  readonly stage: OrderStage;
  readonly wording: (typeof PAGES)[string];
  from = '';
  to = '';

  constructor(private readonly workflow: WorkflowService, route: ActivatedRoute) {
    super();
    this.stage = route.snapshot.data?.['stage'] ?? 'reports';
    this.wording = PAGES[this.stage];
  }

  get canApprove(): boolean { return this.can(UserRole.LabAdmin, UserRole.Pathologist); }

  protected override get filtered(): boolean { return !!(this.from || this.to); }
  protected override resetFilters(): void { this.from = this.to = ''; }

  protected fetchPart(text: string | null, skip: number, take: number): Observable<Part<LabOrder>> {
    return this.workflow.reports({ text, skip, take, stage: this.stage, from: this.from || null, to: this.to || null });
  }
}
