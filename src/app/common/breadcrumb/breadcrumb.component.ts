import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

@Component({
  selector: 'app-breadcrumb',
  standalone: false,
  templateUrl: './breadcrumb.component.html',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class BreadcrumbComponent {
  @Input() title = '';
  @Input() section = '';
  @Input() subtitle = '';
}
