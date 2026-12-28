import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-toast-container',
  standalone: false,
  templateUrl: './toast-container.component.html',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class ToastContainerComponent {
  constructor(readonly toastService: ToastService) {}
}
