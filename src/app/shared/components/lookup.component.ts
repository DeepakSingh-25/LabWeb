import {
  ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef, EventEmitter, HostListener, Input, OnChanges, OnDestroy, Output, SimpleChanges, ViewChild,
  forwardRef
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { Subject, finalize, takeUntil } from 'rxjs';
import { LookupItem, LookupKind, LookupService } from '../catalog/lookup.service';

const TAKE = 20;
const SEARCH_DELAY_MS = 300;
const GAP = 4;
const MAX_HEIGHT = 340;
let nextId = 0;

/**
 * A dropdown whose list is on the server: it searches there, and brings the rest while scrolling.
 * The value is the id. `none` is the line for choosing nothing, as in "All categories".
 */
@Component({
  selector: 'app-lookup',
  standalone: false,
  templateUrl: './lookup.component.html',
  styleUrl: './lookup.component.css',
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => LookupComponent), multi: true }],
  changeDetection: ChangeDetectionStrategy.Eager
})
export class LookupComponent implements ControlValueAccessor, OnChanges, OnDestroy {
  @Input({ required: true }) kind!: LookupKind;
  @Input() inputId = `lookup-${++nextId}`;
  /** Read out when no label belongs to it. */
  @Input() label = '';
  @Input() placeholder = 'Select';
  @Input() none = '';
  /** What the value is when nothing is chosen. */
  @Input() noneValue: string | null = '';
  @Input() parentId: string | null = null;
  @Input() includeInactive = false;
  /** Shown when there is nothing to choose from at all. */
  @Input() emptyText = 'Nothing to choose from yet.';
  /** The name of the value, for one the server no longer has. */
  @Input() knownName: string | null = null;
  @Input() prefix = '';
  @Input() invalid = false;
  @Input() describedBy: string | null = null;
  /** The small text beside a name. */
  @Input() detail: (item: LookupItem) => string = item => [item.code, item.hint].filter(Boolean).join(' · ');
  /** Also in the closed field, where the name alone is not enough. */
  @Input() showDetail = false;
  /** The chosen one with all that is known about it; null when nothing is chosen any more. */
  @Output() readonly itemChange = new EventEmitter<LookupItem | null>();
  /** The value is of something that has been deleted. */
  @Output() readonly missing = new EventEmitter<void>();

  @ViewChild('trigger') private readonly trigger!: ElementRef<HTMLButtonElement>;
  @ViewChild('panel') private readonly panel!: ElementRef<HTMLElement>;
  @ViewChild('search') private readonly search!: ElementRef<HTMLInputElement>;

  value: string | null = '';
  item: LookupItem | null = null;
  disabled = false;
  open = false;
  text = '';
  options: LookupItem[] = [];
  total = 0;
  state: 'busy' | 'ready' | 'failed' = 'busy';
  /** Which line the arrow keys are on; -1 is the one for choosing nothing. */
  active = 0;

  private changed: (value: string | null) => void = () => undefined;
  private touched: () => void = () => undefined;
  private readonly superseded = new Subject<void>();
  private readonly renamed = new Subject<void>();
  private timer?: ReturnType<typeof setTimeout>;

  constructor(private readonly lookups: LookupService, private readonly view: ChangeDetectorRef, private readonly host: ElementRef<HTMLElement>) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['parentId'] && !changes['parentId'].firstChange && this.open) this.close();
  }

  ngOnDestroy(): void {
    document.removeEventListener('scroll', this.onScroll, true);
    clearTimeout(this.timer);
    this.superseded.next();
    this.renamed.next();
  }

  // ----- the form -----
  writeValue(value: string | null): void {
    this.value = value ?? this.noneValue;
    if (value && value === this.item?.id) return;
    this.renamed.next();
    this.item = null;
    if (value) this.name(value);
    this.view.markForCheck();
  }
  registerOnChange(changed: (value: string | null) => void): void { this.changed = changed; }
  registerOnTouched(touched: () => void): void { this.touched = touched; }
  setDisabledState(disabled: boolean): void {
    this.disabled = disabled;
    this.view.markForCheck();
  }

  /** What the closed dropdown says; empty while the name is still on its way. */
  get shown(): string {
    if (!this.value) return this.none || this.placeholder;
    const name = this.item?.name ?? this.knownName;
    const detail = this.showDetail && this.item ? this.detail(this.item) : '';
    return name ? `${this.prefix}${name}${detail ? ` (${detail})` : ''}` : '…';
  }

  get more(): number { return this.total - this.options.length; }

  // ----- the list -----
  toggle(): void {
    if (this.open) this.close();
    else if (!this.disabled) this.show();
  }

  show(): void {
    this.open = true;
    this.text = '';
    this.options = [];
    this.total = 0;
    this.active = 0;
    this.find();
    // Above everything, also out of a dialog that would cut it off
    this.panel.nativeElement.showPopover();
    this.place();
    this.search.nativeElement.focus();
    document.addEventListener('scroll', this.onScroll, true);
  }

  close(back = false): void {
    if (!this.open) return;
    this.open = false;
    document.removeEventListener('scroll', this.onScroll, true);
    clearTimeout(this.timer);
    this.superseded.next();
    this.panel.nativeElement.hidePopover();
    this.touched();
    if (back) this.trigger.nativeElement.focus();
  }

  typed(): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.find();
      this.view.markForCheck();
    }, SEARCH_DELAY_MS);
  }

  find(skip = 0): void {
    clearTimeout(this.timer);
    this.superseded.next();
    this.state = 'busy';
    this.lookups.find(this.kind, { text: this.text.trim() || null, parentId: this.parentId || null, includeInactive: this.includeInactive, skip, take: TAKE })
      .pipe(takeUntil(this.superseded), finalize(() => this.view.markForCheck()))
      .subscribe({
        next: ({ data, totalCount }) => {
          const known = new Set(skip ? this.options.map(option => option.id) : []);
          this.options = skip ? [...this.options, ...data.filter(option => !known.has(option.id))] : data;
          this.total = data.length ? totalCount : this.options.length;
          this.state = 'ready';
          if (!skip) this.active = this.none && !this.value && !this.text ? -1 : Math.max(0, this.options.findIndex(option => option.id === this.value));
        },
        error: () => { this.state = 'failed'; }
      });
  }

  scrolled(list: HTMLElement): void {
    if (this.state === 'ready' && this.more && list.scrollTop + list.clientHeight > list.scrollHeight - 60) this.find(this.options.length);
  }

  choose(item: LookupItem | null): void {
    this.renamed.next();
    this.item = item;
    this.value = item?.id ?? this.noneValue;
    this.changed(this.value);
    this.itemChange.emit(item);
    this.close(true);
  }

  onKey(event: KeyboardEvent): void {
    switch (event.key) {
      case 'ArrowDown': this.move(1); break;
      case 'ArrowUp': this.move(-1); break;
      case 'Enter':
        if (this.active < 0) this.choose(null);
        else if (this.options[this.active]) this.choose(this.options[this.active]);
        break;
      // Only the list closes, not the dialog it is in
      case 'Escape': event.stopPropagation(); this.close(true); break;
      case 'Tab': this.close(true); return;
      default: return;
    }
    event.preventDefault();
  }

  onTriggerKey(event: KeyboardEvent): void {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    if (!this.open && !this.disabled) this.show();
  }

  optionId(index: number): string { return `${this.inputId}-option-${index}`; }
  trackById(_index: number, item: LookupItem): string { return item.id; }

  @HostListener('document:pointerdown', ['$event.target'])
  onPointer(target: EventTarget | null): void {
    if (this.open && !this.host.nativeElement.contains(target as Node)) this.close();
  }

  @HostListener('window:resize')
  onResize(): void {
    if (this.open) this.place();
  }

  /** The field moves with the page or the dialog; the list follows it. */
  private readonly onScroll = (event: Event): void => {
    if (!this.panel.nativeElement.contains(event.target as Node)) this.place();
  };

  private move(step: number): void {
    const first = this.none ? -1 : 0;
    this.active = Math.min(this.options.length - 1, Math.max(first, this.active + step));
    if (this.active === this.options.length - 1 && this.more && this.state === 'ready') this.find(this.options.length);
    this.panel.nativeElement.querySelector(`[data-index="${this.active}"]`)?.scrollIntoView({ block: 'nearest' });
  }

  /** Under the field, or above it when there is more room. */
  private place(): void {
    const field = this.trigger.nativeElement.getBoundingClientRect();
    const { style } = this.panel.nativeElement;
    const width = Math.min(Math.max(field.width, 280), innerWidth - 16);
    const under = innerHeight - field.bottom - GAP - 8;
    const over = field.top - GAP - 8;
    const above = under < 240 && over > under;
    style.width = `${width}px`;
    style.left = `${Math.max(8, Math.min(field.left, innerWidth - width - 8))}px`;
    style.maxHeight = `${Math.min(MAX_HEIGHT, above ? over : under)}px`;
    style.top = above ? 'auto' : `${field.bottom + GAP}px`;
    style.bottom = above ? `${innerHeight - field.top + GAP}px` : 'auto';
  }

  /** An id alone, from a form or a link: asks the server what it is called. */
  private name(id: string): void {
    this.lookups.find(this.kind, { id, take: 1 }).pipe(takeUntil(this.renamed), finalize(() => this.view.markForCheck())).subscribe({
      next: ({ data }) => {
        this.item = data[0] ?? null;
        if (this.item) this.itemChange.emit(this.item);
        else this.missing.emit();
      },
      // The value itself is still right
      error: () => undefined
    });
  }
}
