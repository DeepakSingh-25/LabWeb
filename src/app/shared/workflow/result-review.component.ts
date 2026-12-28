import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { OrderDialog } from './order-dialog';
import { patientFacts } from './people';

type Answer = 'accept' | 'return' | 'retest';

/** The results of one test, to verify or approve them, send them back, or have the test done again. */
@Component({
  selector: 'app-result-review',
  standalone: false,
  template: `
    <app-dialog [title]="order.testName" [subtitle]="order.patient.name + ', ' + facts(order.patient) + ' · ' + order.code"
      icon="fa-solid fa-clipboard-check" [busy]="busy" (closed)="closed.emit()">
      <p *ngIf="failed" class="picker-note" role="alert">The results could not be loaded. <button type="button" class="add-link" (click)="load()">Try again</button></p>
      <p *ngIf="!detail && !failed" class="picker-note" role="status">Loading the results…</p>
      <ng-container *ngIf="detail as test">
        <div class="result-line" *ngFor="let line of test.lines">
          <span class="result-name">{{ line.name }}<small>{{ line.rangeText ? 'Normal ' + line.rangeText : 'No normal range' }}</small></span>
          <span class="result-value"><span>{{ line.value || '–' }} <small>{{ line.unit }}</small></span> <app-status *ngIf="line.flag" [status]="line.flag"></app-status></span>
        </div>
        <p *ngIf="test.retestReason" class="note-box mt-2"><strong>Retest asked:</strong> {{ test.retestReason }}</p>
        <p *ngIf="test.remarks" class="note-box mt-2"><strong>Remarks:</strong> {{ test.remarks }}</p>
        <p class="hint">Entered by {{ test.order.enteredBy }}, {{ test.order.enteredOn | date: 'd MMM y, h:mm a' }}<ng-container *ngIf="test.order.verifiedBy">. Verified by {{ test.order.verifiedBy }}, {{ test.order.verifiedOn | date: 'd MMM y, h:mm a' }}</ng-container></p>

        <details *ngFor="let old of test.past" class="note-box mt-2">
          <summary>Results of attempt {{ old.attempt }}</summary>
          <div class="result-line" *ngFor="let line of old.results">
            <span class="result-name">{{ line.name }}</span>
            <span class="result-value">{{ line.value }} <app-status *ngIf="line.flag" [status]="line.flag"></app-status></span>
          </div>
        </details>

        <ng-container *ngIf="!readOnly">
          <label class="lims-form-label mt-3" for="review-answer">Your answer</label>
          <select id="review-answer" class="form-select lims-select w-100" [(ngModel)]="answer">
            <option value="accept">{{ isApproval ? 'Approve the report' : 'The results are right' }}</option>
            <option value="return">Send back to correct the entry</option>
            <option value="retest">Do the test again</option>
          </select>
          <label *ngIf="answer === 'retest'" class="switch-row">
            <input type="checkbox" [(ngModel)]="newSample"><span><strong>Take a new sample</strong><small>Leave this off to test the same sample again.</small></span>
          </label>
          <label class="lims-form-label mt-3" for="review-remarks">{{ answer === 'accept' ? 'Remarks (optional)' : 'What is wrong? (needed)' }}</label>
          <textarea id="review-remarks" rows="2" maxlength="300" class="form-control lims-input" [(ngModel)]="remarks"></textarea>
        </ng-container>
      </ng-container>
      <button footer type="button" class="btn btn-lims-outline" [disabled]="busy" (click)="closed.emit()">{{ readOnly ? 'Close' : 'Cancel' }}</button>
      <button *ngIf="!readOnly" footer type="button" class="btn btn-lims-primary" [disabled]="busy || !detail || !ready" (click)="save()">{{ busy ? 'Saving…' : label }}</button>
    </app-dialog>
  `,
  styleUrl: '../catalog/catalog.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class ResultReviewComponent extends OrderDialog {
  @Input() readOnly = false;
  readonly facts = patientFacts;
  answer: Answer = 'accept';
  remarks = '';
  newSample = false;

  get isApproval(): boolean { return this.order.status === 'To approve'; }
  get ready(): boolean { return this.answer === 'accept' || !!this.remarks.trim(); }
  get label(): string {
    return { accept: this.isApproval ? 'Approve' : 'Verify', return: 'Send back', retest: 'Ask for a retest' }[this.answer];
  }

  save(): void {
    if (!this.ready) return;
    const { answer } = this;
    this.send(this.workflow.review(this.order.id, answer, this.remarks.trim() || null, answer === 'retest' && this.newSample), order => {
      if (answer === 'return') return `${order.testName} went back to Result Entry.`;
      if (answer === 'retest') return `A retest of ${order.testName} was asked for.`;
      return order.status === 'Approved' ? `The report of ${order.testName} is ready.` : `${order.testName} was verified and waits for approval.`;
    });
  }
}
