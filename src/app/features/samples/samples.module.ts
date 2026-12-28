import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';
import { BarcodeComponent } from './barcode.component';
import { SampleCollectionComponent } from './sample-collection.component';
import { SamplesComponent } from './samples.component';

@NgModule({
  declarations: [BarcodeComponent, SampleCollectionComponent, SamplesComponent],
  imports: [
    SharedModule,
    RouterModule.forChild([
      { path: 'collection', component: SampleCollectionComponent },
      { path: 'tracking', component: SamplesComponent, data: { mode: 'tracking' } },
      { path: 'rejection', component: SamplesComponent, data: { mode: 'rejection' } },
      { path: 'barcode', component: SamplesComponent, data: { mode: 'barcode' } }
    ])
  ]
})
export class SamplesModule {}
