import { ChangeDetectionStrategy, Component } from '@angular/core';
import { patientFacts } from '../../shared/workflow/people';
import { LabOrderDetail } from '../../shared/workflow/workflow.models';
import { OrderDialog } from '../../shared/workflow/order-dialog';

@Component({
  selector: 'app-result-entry',
  standalone: false,
  template: `
    <app-dialog [title]="order.testName" [subtitle]="order.patient.name + ', ' + facts(order.patient) + ' · ' + (order.sampleCode || order.code)"
      icon="fa-solid fa-microscope" [busy]="busy" (closed)="closed.emit()">
      <p *ngIf="failed" class="picker-note" role="alert">The test could not be loaded. <button type="button" class="add-link" (click)="load()">Try again</button></p>
      <p *ngIf="!detail && !failed" class="picker-note" role="status">Loading the test…</p>
      <form *ngIf="detail as test" id="result-form" (ngSubmit)="save(true)" autocomplete="off">
        <p *ngIf="test.verifierRemarks" class="note-box mb-2"><strong>Sent back:</strong> {{ test.verifierRemarks }}</p>
        <p *ngIf="test.retestReason" class="note-box mb-2"><strong>Retest asked:</strong> {{ test.retestReason }}</p>
        <div class="result-line" *ngFor="let line of test.lines; let i = index">
          <label [for]="'result-' + i">{{ line.name }}<small>{{ line.rangeText ? 'Normal ' + line.rangeText : 'No normal range' }}{{ line.unit ? ' · ' + line.unit : '' }}</small></label>
          <input [id]="'result-' + i" [name]="'result-' + i" type="text" maxlength="100" class="form-control lims-input" [(ngModel)]="values[i]"
            [attr.aria-invalid]="submitted && !values[i].trim()" (keydown.enter)="next($event, i)">
        </div>
        <label class="lims-form-label mt-3" for="result-remarks">Remarks (optional)</label>
        <textarea id="result-remarks" name="remarks" rows="2" maxlength="500" class="form-control lims-input" [(ngModel)]="remarks"></textarea>
        <span class="lims-form-error" role="alert">{{ submitted && missing ? 'Enter every result before you send it, or save it as a draft.' : '' }}</span>
      </form>
      <button footer type="button" class="btn btn-lims-outline" [disabled]="busy || !detail" (click)="save(false)">Save draft</button>
      <button footer type="submit" form="result-form" class="btn btn-lims-primary" [disabled]="busy || !detail">{{ busy ? 'Saving…' : 'Send for verification' }}</button>
    </app-dialog>
  `,
  styleUrl: '../../shared/catalog/catalog.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class ResultEntryComponent extends OrderDialog {
  readonly facts = patientFacts;
  values: string[] = [];
  remarks = '';
  submitted = false;

  protected override loaded(detail: LabOrderDetail): void {
    this.values = detail.lines.map(line => line.value ?? '');
    this.remarks = detail.remarks ?? '';
  }

  get missing(): boolean {
    return this.values.some(value => !value.trim());
  }

  /** Enter goes to the next result, so one early Enter doesn't send a half-filled form. */
  next(event: Event, index: number): void {
    const field = document.getElementById(`result-${index + 1}`);
    if (!field) return;
    event.preventDefault();
    field.focus();
  }

  save(submit: boolean): void {
    if (!this.detail) return;
    this.submitted = submit;
    if (submit && this.missing) return;
    const results = this.detail.lines.map((line, index) => ({ parameterId: line.parameterId, value: this.values[index].trim() }));
    this.send(this.workflow.saveResults(this.order.id, results, this.remarks.trim() || null, submit), order =>
      submit ? `${order.testName} of ${order.patient.name} was sent for verification.` : `The draft of ${order.testName} was saved.`);
  }
}
