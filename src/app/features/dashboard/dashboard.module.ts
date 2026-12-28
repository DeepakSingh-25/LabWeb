import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';
import { DashboardComponent } from './dashboard.component';
import { DonutChartComponent } from './donut-chart.component';

const routes: Routes = [
  { path: '', component: DashboardComponent },
  { path: 'overview', redirectTo: '', pathMatch: 'full' },
  { path: 'analytics', redirectTo: '', pathMatch: 'full' }
];

@NgModule({
  declarations: [DashboardComponent, DonutChartComponent],
  imports: [SharedModule, RouterModule.forChild(routes)]
})
export class DashboardModule {}
