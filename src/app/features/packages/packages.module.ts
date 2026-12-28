import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';
import { PackagesComponent } from './packages.component';

const routes: Routes = [
  { path: 'list', component: PackagesComponent }
];

@NgModule({
  declarations: [PackagesComponent],
  imports: [SharedModule, RouterModule.forChild(routes)]
})
export class PackagesModule {}
