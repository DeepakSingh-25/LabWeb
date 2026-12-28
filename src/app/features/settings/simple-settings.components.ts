import { ChangeDetectionStrategy, Component } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { required } from '../../shared/catalog/catalog-page';
import { SettingsForm } from './settings-form';
import { SettingsPart } from './settings.service';

const yes = () => new FormControl(false, { nonNullable: true });
const note = () => new FormControl('', { nonNullable: true, validators: [Validators.maxLength(500)] });

@Component({
  selector: 'app-general-settings',
  standalone: false,
  template: `
    <app-breadcrumb title="General Settings" section="Settings" subtitle="Tax and the note on invoices."></app-breadcrumb>
    <app-list-state nouns="settings" [loading]="!settings && !loadFailed" [failed]="loadFailed" [count]="settings ? 1 : 0" (retry)="load()"></app-list-state>
    <div class="lims-card settings-card" *ngIf="settings">
      <form class="row g-3" [formGroup]="form" (ngSubmit)="save()" autocomplete="off">
        <app-field class="col-md-6" label="Tax on bills (%)" for="general-tax" [error]="hasError('taxPercent') ? 'Enter a number from 0 to 100, like 5 or 12.5.' : ''">
          <input id="general-tax" type="text" inputmode="decimal" class="form-control lims-input" formControlName="taxPercent" aria-describedby="general-tax-error general-tax-hint" [attr.aria-invalid]="hasError('taxPercent')">
          <p id="general-tax-hint" class="hint">Enter 0 for no tax. Bookings already made keep their tax.</p>
        </app-field>
        <app-field class="col-12" label="Note at the bottom of invoices" for="general-note" [optional]="true" [error]="hasError('invoiceNote') ? 'Use 500 characters or fewer.' : ''">
          <textarea id="general-note" rows="3" class="form-control lims-input" placeholder="Thank you for choosing us." formControlName="invoiceNote" aria-describedby="general-note-error"></textarea>
        </app-field>
        <p class="note-box col-12">Money is in Indian rupees and times are Indian time. Numbers like BK-1001, INV-1001 and RPT-1001 are given by themselves.</p>
        <div class="col-12"><button type="submit" class="btn btn-lims-primary" [disabled]="saving">{{ saving ? 'Saving…' : 'Save settings' }}</button></div>
      </form>
    </div>
  `,
  styleUrl: '../../shared/catalog/catalog.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class GeneralSettingsComponent extends SettingsForm {
  protected readonly part: SettingsPart = 'general';
  readonly form = new FormGroup({
    taxPercent: new FormControl('', { nonNullable: true, validators: [required, Validators.pattern(/^\s*(100(\.0{1,2})?|\d{1,2}(\.\d{1,2})?)\s*$/)] }),
    invoiceNote: note()
  });

  protected override input() {
    return { ...super.input(), taxPercent: +this.form.controls.taxPercent.value };
  }
}

@Component({
  selector: 'app-report-settings',
  standalone: false,
  template: `
    <app-breadcrumb title="Report Configuration" section="Settings" subtitle="Who has to approve a report, and what is printed on it."></app-breadcrumb>
    <app-list-state nouns="settings" [loading]="!settings && !loadFailed" [failed]="loadFailed" [count]="settings ? 1 : 0" (retry)="load()"></app-list-state>
    <div class="lims-card settings-card" *ngIf="settings">
      <form [formGroup]="form" (ngSubmit)="save()" autocomplete="off">
        <label class="switch-row"><input type="checkbox" formControlName="requireApproval"><span><strong>A separate approval after verification</strong><small>Off: a report is ready as soon as its results are verified.</small></span></label>
        <label class="switch-row"><input type="checkbox" formControlName="showRanges"><span><strong>Print the normal ranges</strong><small>Adds a column with the range for the patient's age and gender.</small></span></label>
        <label class="switch-row"><input type="checkbox" formControlName="highlightAbnormal"><span><strong>Mark results outside the range</strong><small>Prints them bold, with High or Low beside them.</small></span></label>
        <app-field class="mt-3" label="Note at the bottom of every report" for="report-note" [optional]="true" [error]="hasError('reportNote') ? 'Use 500 characters or fewer.' : ''">
          <textarea id="report-note" rows="3" class="form-control lims-input" formControlName="reportNote" aria-describedby="report-note-error"></textarea>
        </app-field>
        <p class="hint">The header, footer and signature are set in <a class="fact-link" routerLink="/reports/templates">Report Templates</a>.</p>
        <button type="submit" class="btn btn-lims-primary mt-3" [disabled]="saving">{{ saving ? 'Saving…' : 'Save settings' }}</button>
      </form>
    </div>
  `,
  styleUrl: '../../shared/catalog/catalog.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class ReportSettingsComponent extends SettingsForm {
  protected readonly part: SettingsPart = 'reports';
  readonly form = new FormGroup({ requireApproval: yes(), showRanges: yes(), highlightAbnormal: yes(), reportNote: note() });
}

@Component({
  selector: 'app-notification-settings',
  standalone: false,
  template: `
    <app-breadcrumb title="Notification Settings" section="Settings" subtitle="Which emails the lab sends by itself."></app-breadcrumb>
    <app-list-state nouns="settings" [loading]="!settings && !loadFailed" [failed]="loadFailed" [count]="settings ? 1 : 0" (retry)="load()"></app-list-state>
    <div class="lims-card settings-card" *ngIf="settings">
      <form [formGroup]="form" (ngSubmit)="save()">
        <label class="switch-row"><input type="checkbox" formControlName="emailBooking"><span><strong>Booking confirmation</strong><small>To the patient, when a booking is saved.</small></span></label>
        <label class="switch-row"><input type="checkbox" formControlName="emailReport"><span><strong>Report ready</strong><small>To the patient, when all tests of the booking are approved. It has no results in it.</small></span></label>
        <label class="switch-row"><input type="checkbox" formControlName="emailCritical"><span><strong>Critical result</strong><small>To the owner and the pathologists, when a critical result is entered.</small></span></label>
        <p class="hint">Patients without an email address get nothing. SMS and WhatsApp are not connected.</p>
        <button type="submit" class="btn btn-lims-primary mt-3" [disabled]="saving">{{ saving ? 'Saving…' : 'Save settings' }}</button>
      </form>
    </div>
  `,
  styleUrl: '../../shared/catalog/catalog.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class NotificationSettingsComponent extends SettingsForm {
  protected readonly part: SettingsPart = 'notifications';
  readonly form = new FormGroup({ emailBooking: yes(), emailReport: yes(), emailCritical: yes() });
}
