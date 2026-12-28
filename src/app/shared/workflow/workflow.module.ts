import { NgModule } from '@angular/core';
import { SharedModule } from '../shared.module';
import { InvoiceDialogComponent } from './invoice-dialog.component';
import { LetterheadComponent } from './letterhead.component';
import { PatientPickerComponent } from './patient-picker.component';
import { PaymentDialogComponent } from './payment-dialog.component';
import { ReportDialogComponent } from './report-dialog.component';
import { ResultReviewComponent } from './result-review.component';

/** What the booking, billing and report pages share. */
@NgModule({
  declarations: [InvoiceDialogComponent, LetterheadComponent, PatientPickerComponent, PaymentDialogComponent, ReportDialogComponent, ResultReviewComponent],
  imports: [SharedModule],
  exports: [SharedModule, InvoiceDialogComponent, LetterheadComponent, PatientPickerComponent, PaymentDialogComponent, ReportDialogComponent, ResultReviewComponent]
})
export class WorkflowModule {}
