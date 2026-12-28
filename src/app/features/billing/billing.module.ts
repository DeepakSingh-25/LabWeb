import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { WorkflowModule } from '../../shared/workflow/workflow.module';
import { InvoicesComponent } from './invoices.component';
import { PaymentsComponent } from './payments.component';

@NgModule({
  declarations: [InvoicesComponent, PaymentsComponent],
  imports: [
    WorkflowModule,
    RouterModule.forChild([
      { path: 'invoices', component: InvoicesComponent },
      { path: 'outstanding', component: InvoicesComponent, data: { onlyDue: true } },
      { path: 'payments', component: PaymentsComponent },
      { path: 'refunds', component: PaymentsComponent, data: { refunds: true } }
    ])
  ]
})
export class BillingModule {}
