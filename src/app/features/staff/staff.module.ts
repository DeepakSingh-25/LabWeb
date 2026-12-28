import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';
import { RolesComponent } from './roles.component';
import { StaffComponent } from './staff.component';

@NgModule({
  declarations: [RolesComponent, StaffComponent],
  imports: [
    SharedModule,
    RouterModule.forChild([
      { path: 'list', component: StaffComponent },
      { path: 'roles', component: RolesComponent }
    ])
  ]
})
export class StaffModule {}
