import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';
import { AuditLogsComponent } from './audit-logs.component';
import { LabProfileComponent } from './lab-profile.component';
import { GeneralSettingsComponent, NotificationSettingsComponent, ReportSettingsComponent } from './simple-settings.components';

@NgModule({
  declarations: [AuditLogsComponent, GeneralSettingsComponent, LabProfileComponent, NotificationSettingsComponent, ReportSettingsComponent],
  imports: [
    SharedModule,
    RouterModule.forChild([
      { path: 'profile', component: LabProfileComponent },
      { path: 'general', component: GeneralSettingsComponent },
      { path: 'notifications', component: NotificationSettingsComponent },
      { path: 'report-config', component: ReportSettingsComponent },
      { path: 'audit-logs', component: AuditLogsComponent }
    ])
  ]
})
export class SettingsModule {}
