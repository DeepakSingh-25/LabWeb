import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { WorkflowModule } from '../../shared/workflow/workflow.module';
import { LaboratoryComponent } from './laboratory.component';
import { ResultEntryComponent } from './result-entry.component';
import { RetestsComponent } from './retests.component';

@NgModule({
  declarations: [LaboratoryComponent, ResultEntryComponent, RetestsComponent],
  imports: [
    WorkflowModule,
    RouterModule.forChild([
      { path: 'worklist', component: LaboratoryComponent, data: { stage: 'worklist' } },
      { path: 'result-entry', component: LaboratoryComponent, data: { stage: 'entry' } },
      { path: 'verification', component: LaboratoryComponent, data: { stage: 'verification' } },
      { path: 'retest', component: RetestsComponent }
    ])
  ]
})
export class LaboratoryModule {}
