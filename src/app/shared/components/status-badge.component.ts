import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

type Tone = 'primary' | 'success' | 'warning' | 'danger' | 'info';

/** Every status the API uses, so the same word has the same colour on every page. */
const TONES: Record<string, Tone> = {
  'Pending': 'warning', 'In progress': 'primary', 'Completed': 'success',
  'Awaiting sample': 'warning', 'Sample collected': 'info', 'Ready to test': 'info', 'Draft': 'primary',
  'To verify': 'warning', 'To approve': 'warning', 'Approved': 'success', 'Repeated again': 'info',
  'Collected': 'info', 'Received': 'success', 'Rejected': 'danger',
  'Normal': 'success', 'Low': 'warning', 'High': 'warning', 'Critical Low': 'danger', 'Critical High': 'danger',
  'Urgent': 'warning', 'STAT': 'danger',
  'Ordered': 'info', 'Partly received': 'warning',
  'Paid': 'success', 'Partly paid': 'warning', 'Unpaid': 'danger',
  'Active': 'success', 'In stock': 'success', 'Low stock': 'warning', 'Out of stock': 'danger',
  'Expired': 'danger', 'Expires soon': 'warning', 'Good': 'success', 'Not signed in yet': 'info',
  'Added': 'success', 'Updated': 'primary', 'Deleted': 'danger'
};

@Component({
  selector: 'app-status',
  standalone: false,
  template: `<span class="lims-badge" [ngClass]="tone ? 'lims-tone-' + tone : 'plain'">{{ status }}</span>`,
  styles: [
    '.plain { border: 1px solid var(--lims-border); background: var(--lims-surface-alt); color: var(--lims-text-muted); }',
    // The brand blue is too dark to read on a dark page
    ':host-context([data-theme="dark"]) .lims-tone-info, :host-context([data-theme="dark"]) .lims-tone-primary { color: #93c5fd; }',
    ':host-context([data-theme="dark"]) .lims-tone-danger { color: #fca5a5; }',
    ':host-context([data-theme="dark"]) .lims-tone-success { color: #86efac; }'
  ],
  changeDetection: ChangeDetectionStrategy.Eager
})
export class StatusBadgeComponent {
  @Input() status = '';
  get tone(): Tone | undefined { return TONES[this.status]; }
}
