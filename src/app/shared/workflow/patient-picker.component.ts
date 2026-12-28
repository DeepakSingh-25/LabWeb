import { ChangeDetectionStrategy, ChangeDetectorRef, Component, EventEmitter, Input, OnDestroy, Output } from '@angular/core';
import { Subject, finalize, takeUntil } from 'rxjs';
import { PatientService } from '../../features/patients/patient.service';
import { mobileText } from '../catalog/mobile';
import { patientFacts } from './people';
import { PatientBrief } from './workflow.models';

const SEARCH_DELAY_MS = 300;

/** Finds one patient by name, mobile number or ID. */
@Component({
  selector: 'app-patient-picker',
  standalone: false,
  template: `
    <label class="lims-form-label" for="patient-search">Patient<span *ngIf="needed" class="needed" aria-hidden="true"> *</span></label>
    <input id="patient-search" type="search" class="form-control lims-input" placeholder="Search name, mobile or patient ID" maxlength="100"
      [(ngModel)]="text" [ngModelOptions]="{ standalone: true }" (ngModelChange)="search()" (keydown.enter)="$event.preventDefault()"
      aria-describedby="patient-search-error" [attr.aria-invalid]="!!error">
    <ul class="picker-list" *ngIf="found.length">
      <li *ngFor="let person of found">
        <button type="button" class="pick" (click)="chosen.emit(person)">
          <span>{{ person.name }} <small>{{ person.code }} · {{ facts(person) }}</small></span>
          <small>{{ mobileText(person.mobileNo) }}</small>
        </button>
      </li>
    </ul>
    <p class="hint" role="status" *ngIf="state">
      <ng-container *ngIf="state === 'busy'">Searching…</ng-container>
      <ng-container *ngIf="state === 'failed'">The search did not work. Try again.</ng-container>
      <ng-container *ngIf="state === 'none'">No patient found. <a *ngIf="canAdd" class="fact-link" routerLink="/patients/list" [queryParams]="{ action: 'new' }">Add a new patient</a></ng-container>
    </p>
    <span id="patient-search-error" class="lims-form-error" aria-live="polite">{{ error }}</span>
  `,
  styleUrl: '../catalog/catalog.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class PatientPickerComponent implements OnDestroy {
  @Input() error = '';
  @Input() needed = false;
  @Input() canAdd = false;
  /** Null: also the ones set to Inactive. */
  @Input() isActive: boolean | null = true;
  @Output() readonly chosen = new EventEmitter<PatientBrief>();

  readonly facts = patientFacts;
  readonly mobileText = mobileText;
  text = '';
  found: PatientBrief[] = [];
  state: '' | 'busy' | 'none' | 'failed' = '';
  private readonly superseded = new Subject<void>();
  private timer?: ReturnType<typeof setTimeout>;

  constructor(private readonly patients: PatientService, private readonly view: ChangeDetectorRef) {}

  ngOnDestroy(): void {
    clearTimeout(this.timer);
    this.superseded.next();
  }

  search(): void {
    clearTimeout(this.timer);
    this.superseded.next();
    const text = this.text.trim();
    if (text.length < 2) {
      this.found = [];
      this.state = '';
      return;
    }
    this.state = 'busy';
    this.timer = setTimeout(() => {
      this.patients.search({ text, isActive: this.isActive, skip: 0, take: 8 }).pipe(
        takeUntil(this.superseded), finalize(() => this.view.markForCheck())
      ).subscribe({
        next: ({ data }) => {
          this.found = data;
          this.state = data.length ? '' : 'none';
        },
        error: () => {
          this.found = [];
          this.state = 'failed';
        }
      });
    }, SEARCH_DELAY_MS);
  }
}
