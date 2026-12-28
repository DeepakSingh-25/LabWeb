import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { HEAD_CSS } from './print-sheet';
import { Letterhead } from './workflow.models';

/** The lab's name and address on top of a printed sheet. */
@Component({
  selector: 'app-letterhead',
  standalone: false,
  template: `
    <header class="sheet-head">
      <img *ngIf="showLogo && lab.logo" [src]="lab.logo" alt="">
      <div>
        <h1>{{ lab.name }}</h1>
        <p *ngIf="lab.accreditation">{{ lab.accreditation }}</p>
        <p *ngIf="lab.address">{{ lab.address }}</p>
        <p>{{ contact }}</p>
      </div>
    </header>
  `,
  styles: [HEAD_CSS],
  changeDetection: ChangeDetectionStrategy.Eager
})
export class LetterheadComponent {
  @Input({ required: true }) lab!: Letterhead;
  @Input() showLogo = true;

  get contact(): string {
    const { phone, email, website, gstin } = this.lab;
    return [phone && `Phone ${phone}`, email, website, `GSTIN ${gstin}`].filter(Boolean).join('  |  ');
  }
}
