import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

/** A label above its field and the message below it. The field takes aria-describedby="<for>-error". */
@Component({
  selector: 'app-field',
  standalone: false,
  template: `
    <label class="lims-form-label" [for]="for">{{ label }}<span *ngIf="needed" class="needed" aria-hidden="true"> *</span><ng-container *ngIf="optional"> (optional)</ng-container></label>
    <ng-content></ng-content>
    <span [id]="for + '-error'" class="lims-form-error" aria-live="polite">{{ error }}</span>
  `,
  styles: [':host { display: block; } .needed { color: var(--lims-danger); }'],
  changeDetection: ChangeDetectionStrategy.Eager
})
export class FieldComponent {
  @Input({ required: true }) label = '';
  @Input({ required: true }) for = '';
  @Input() needed = false;
  @Input() optional = false;
  @Input() error = '';
}
