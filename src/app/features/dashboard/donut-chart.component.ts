import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

export type DonutTone = 'blue' | 'amber' | 'green' | 'violet' | 'magenta' | 'slate' | 'grey';
export interface DonutPart { label: string; value: number; tone: DonutTone; }

interface Slice {
  tone: DonutTone;
  full: string;
  lines: string[];
  value: string;
  share: string;
  dash: string;
  offset: number;
  leader: string;
  textX: number;
  anchor: 'start' | 'end';
  y: number;
  right: boolean;
}

/* Drawing units: the SVG scales to its card, so none of these are pixels. */
const WIDTH = 376;
const HEIGHT = 250;
const CX = WIDTH / 2;
const CY = HEIGHT / 2;
const RING = 57;
const RING_WIDTH = 23;
const OUTER = RING + RING_WIDTH / 2;
const NAME_LINE = 15;
const NAME_CHARS = 13;

/** Donut whose slices are named by a line and a label beside them, so no separate colour key is needed. */
@Component({
  selector: 'app-donut-chart',
  standalone: false,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './donut-chart.component.css',
  template: `
    <svg [attr.viewBox]="viewBox" role="img" [attr.aria-label]="description">
      <g class="ring">
        <circle *ngFor="let s of slices" [attr.class]="'tone-' + s.tone" [attr.cx]="cx" [attr.cy]="cy" [attr.r]="ring"
          [attr.stroke-width]="ringWidth" pathLength="100" [attr.stroke-dasharray]="s.dash" [attr.stroke-dashoffset]="s.offset"
          [attr.transform]="turn"><svg:title>{{ s.full }}</svg:title></circle>
      </g>
      <g *ngFor="let s of slices" [attr.class]="'label tone-' + s.tone">
        <svg:title>{{ s.full }}</svg:title>
        <polyline [attr.points]="s.leader" />
        <text *ngFor="let line of s.lines; let i = index" class="name" [attr.x]="s.textX" [attr.text-anchor]="s.anchor"
          [attr.y]="s.y - 4 - (s.lines.length - 1 - i) * nameLine">{{ line }}</text>
        <text class="value" [attr.x]="s.textX" [attr.y]="s.y + 18" [attr.text-anchor]="s.anchor">{{ s.value }}<tspan class="share" dx="5">{{ s.share }}</tspan></text>
      </g>
    </svg>`
})
export class DonutChartComponent {
  readonly viewBox = `0 0 ${WIDTH} ${HEIGHT}`;
  readonly cx = CX;
  readonly cy = CY;
  readonly ring = RING;
  readonly ringWidth = RING_WIDTH;
  readonly nameLine = NAME_LINE;
  /** SVG measures from three o'clock; the slices are measured from twelve. */
  readonly turn = `rotate(-90 ${CX} ${CY})`;

  slices: Slice[] = [];
  description = '';

  @Input() set parts(parts: DonutPart[]) {
    const shown = parts.filter(part => part.value > 0);
    const total = shown.reduce((sum, part) => sum + part.value, 0);
    // Turn the ring so the largest slice faces right. Small slices then face left, where their labels have room
    // and their lines don't run across the ring.
    const largest = shown.reduce((best, part, i) => part.value > shown[best].value ? i : best, 0);
    const before = shown.slice(0, largest).reduce((sum, part) => sum + part.value, 0);
    let start = total ? 25 - ((before + shown[largest].value / 2) / total) * 100 : 0;

    this.slices = shown.map(part => {
      const percent = (part.value / total) * 100;
      const angle = ((start + percent / 2) / 100) * 2 * Math.PI;
      const right = Math.sin(angle) >= 0;
      const side = right ? 1 : -1;
      const value = part.value.toLocaleString('en-IN');
      const share = `${percent < 1 ? '<1' : Math.round(percent)}%`;
      const gap = shown.length > 1 ? Math.min(0.6, percent / 2) : 0;
      const slice: Slice = {
        tone: part.tone,
        full: `${part.label}: ${value} (${share})`,
        lines: this.wrap(part.label),
        value,
        share,
        dash: `${percent - gap} ${100 - percent + gap}`,
        offset: -(start + gap / 2),
        leader: `${CX + Math.sin(angle) * (OUTER + 2)},${CY - Math.cos(angle) * (OUTER + 2)}`,
        textX: CX + side * (OUTER + 23),
        anchor: right ? 'start' : 'end',
        y: CY - Math.cos(angle) * (OUTER + 12),
        right
      };
      start += percent;
      return slice;
    });

    this.spread(this.slices.filter(slice => slice.right));
    this.spread(this.slices.filter(slice => !slice.right));
    this.slices.forEach(slice => {
      const side = slice.right ? 1 : -1;
      slice.leader += ` ${CX + side * (OUTER + 9)},${slice.y} ${CX + side * (OUTER + 19)},${slice.y}`;
    });
    this.description = this.slices.map(slice => slice.full).join(', ');
  }

  /** Move the labels on one side apart, in the order of their slices, until none overlap, keeping them inside the drawing. */
  private spread(column: Slice[]): void {
    const above = (slice: Slice) => 4 + slice.lines.length * NAME_LINE;
    const below = 26;
    column.sort((a, b) => a.y - b.y);
    for (let pass = 0; pass < 60; pass++) {
      for (let i = 1; i < column.length; i++) {
        const overlap = column[i - 1].y + below + above(column[i]) - column[i].y;
        if (overlap > 0) {
          column[i - 1].y -= overlap / 2;
          column[i].y += overlap / 2;
        }
      }
      column.forEach(slice => slice.y = Math.min(Math.max(slice.y, above(slice)), HEIGHT - below));
    }
  }

  /** Up to two lines; the full name is always in the tooltip and the description. */
  private wrap(label: string): string[] {
    const lines: string[] = [];
    for (const word of label.trim().split(/\s+/)) {
      const last = lines.length - 1;
      if (last >= 0 && `${lines[last]} ${word}`.length <= NAME_CHARS) lines[last] += ` ${word}`;
      else lines.push(word);
    }
    const kept = lines.slice(0, 2).map(line => line.length > NAME_CHARS ? `${line.slice(0, NAME_CHARS - 1)}…` : line);
    if (lines.length > 2 && !kept[1].endsWith('…')) kept[1] = `${kept[1].slice(0, NAME_CHARS - 1)}…`;
    return kept;
  }
}
