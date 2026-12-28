import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { WorkflowModule } from '../../shared/workflow/workflow.module';
import { BookingFormComponent } from './booking-form.component';
import { BookingsComponent } from './bookings.component';

@NgModule({
  declarations: [BookingFormComponent, BookingsComponent],
  imports: [
    WorkflowModule,
    RouterModule.forChild([
      { path: 'list', component: BookingsComponent },
      { path: 'pending', component: BookingsComponent, data: { status: 'Pending' } }
    ])
  ]
})
export class BookingsModule {}
