import { NgModule } from '@angular/core';
import { SharedModule } from '../../shared/shared.module';
import { AnalyticsComponent } from './analytics.component';

/** The table of figures by itself, for the pages outside /analytics that show one. */
@NgModule({
  declarations: [AnalyticsComponent],
  imports: [SharedModule],
  exports: [AnalyticsComponent]
})
export class AnalyticsTableModule {}
