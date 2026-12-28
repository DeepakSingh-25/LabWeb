import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { AnalyticsTableModule } from './analytics-table.module';
import { AnalyticsComponent } from './analytics.component';

@NgModule({
  imports: [
    AnalyticsTableModule,
    RouterModule.forChild(['revenue', 'patients', 'tests', 'inventory'].map(report => ({ path: report, component: AnalyticsComponent, data: { report } })))
  ]
})
export class AnalyticsModule {}
