import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { code128 } from './code128';

@Component({
  selector: 'app-barcode',
  standalone: false,
  template: `<svg [attr.viewBox]="'0 0 ' + width + ' 1'" preserveAspectRatio="none" shape-rendering="crispEdges" role="img" [attr.aria-label]="'Barcode ' + code"><path [attr.d]="path"></path></svg>`,
  styles: [':host { display: block; } svg { display: block; width: 100%; height: 100%; } path { fill: #000; }'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class BarcodeComponent {
  code = '';
  path = '';
  width = 1;

  @Input({ required: true, alias: 'code' }) set text(text: string) {
    this.code = text;
    ({ path: this.path, width: this.width } = code128(text));
  }
}
