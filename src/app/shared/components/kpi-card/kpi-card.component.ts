import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { KpiMetric } from '../../../core/models/lims.models';

@Component({
  selector: 'app-kpi-card',
  standalone: false,
  templateUrl: './kpi-card.component.html',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class KpiCardComponent {
  @Input({ required: true }) metric!: KpiMetric;
}
