import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';
import { AnalyticsTableModule } from '../analytics/analytics-table.module';
import { AnalyticsComponent } from '../analytics/analytics.component';
import { DoctorsComponent } from './doctors.component';

const routes: Routes = [
  { path: 'list', component: DoctorsComponent },
  { path: 'referrals', component: AnalyticsComponent, data: { report: 'referrals' } }
];

@NgModule({
  declarations: [DoctorsComponent],
  imports: [SharedModule, AnalyticsTableModule, RouterModule.forChild(routes)]
})
export class DoctorsModule {}
