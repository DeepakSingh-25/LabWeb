import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';
import { LabTestsComponent } from './lab-tests.component';
import { TestParametersComponent } from './test-parameters.component';
import { ReferenceRangesComponent } from './reference-ranges.component';
import { TestCategoriesComponent } from './test-categories.component';

const routes: Routes = [
  { path: 'categories', component: TestCategoriesComponent },
  { path: 'master', component: LabTestsComponent },
  { path: 'parameters', component: TestParametersComponent },
  { path: 'reference-ranges', component: ReferenceRangesComponent }
];

@NgModule({
  declarations: [LabTestsComponent, ReferenceRangesComponent, TestCategoriesComponent, TestParametersComponent],
  imports: [SharedModule, RouterModule.forChild(routes)]
})
export class TestsModule {}
