import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { WorkflowModule } from '../../shared/workflow/workflow.module';
import { ReportTemplatesComponent } from './report-templates.component';
import { ReportsComponent } from './reports.component';

@NgModule({
  declarations: [ReportTemplatesComponent, ReportsComponent],
  imports: [
    WorkflowModule,
    RouterModule.forChild([
      { path: 'list', component: ReportsComponent, data: { stage: 'reports' } },
      { path: 'pending', component: ReportsComponent, data: { stage: 'approval' } },
      { path: 'approved', component: ReportsComponent, data: { stage: 'approved' } },
      { path: 'templates', component: ReportTemplatesComponent }
    ])
  ]
})
export class ReportsModule {}
