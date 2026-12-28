import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { WorkflowModule } from '../../shared/workflow/workflow.module';
import { PatientHistoryComponent } from './patient-history.component';
import { PatientsComponent } from './patients.component';

const routes: Routes = [
  { path: 'list', component: PatientsComponent },
  { path: 'history', component: PatientHistoryComponent }
];

@NgModule({
  declarations: [PatientHistoryComponent, PatientsComponent],
  imports: [WorkflowModule, RouterModule.forChild(routes)]
})
export class PatientsModule {}
