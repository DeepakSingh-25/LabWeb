import { ChangeDetectorRef, Directive, OnInit, inject } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { finalize } from 'rxjs';
import { ToastService } from '../../core/services/toast.service';
import { isOffline } from '../../shared/catalog/api-data';
import { LabSettings, SettingsPart, SettingsService } from './settings.service';

/** What the settings pages share: load everything, show one part of it, save that part. */
@Directive()
export abstract class SettingsForm implements OnInit {
  settings: LabSettings | null = null;
  loadFailed = false;
  saving = false;

  abstract readonly form: FormGroup;
  protected abstract readonly part: SettingsPart;

  protected readonly view = inject(ChangeDetectorRef);
  protected readonly toast = inject(ToastService);
  private readonly service = inject(SettingsService);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loadFailed = false;
    this.service.get().pipe(finalize(() => this.view.markForCheck())).subscribe({
      next: settings => this.show(settings),
      error: () => { this.loadFailed = true; }
    });
  }

  /** What is sent: texts without spaces around them, and null for the empty ones. */
  protected input(): Partial<LabSettings> {
    return Object.fromEntries(Object.entries(this.form.getRawValue()).map(([key, value]) =>
      [key, typeof value === 'string' ? value.trim() || null : value]));
  }

  save(): void {
    if (this.saving) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving = true;
    this.service.save(this.part, this.input()).pipe(finalize(() => { this.saving = false; this.view.markForCheck(); })).subscribe({
      next: settings => {
        this.show(settings);
        this.toast.success('Your settings were saved.', 'Saved');
      },
      error: error => { if (isOffline(error)) this.toast.error('Could not reach the server. Check your connection and try again.', 'Not saved'); }
    });
  }

  hasError(key: string): boolean {
    const control = this.form.get(key);
    return !!control?.touched && control.invalid;
  }

  private show(settings: LabSettings): void {
    this.settings = settings;
    const known = settings as unknown as Record<string, unknown>;
    this.form.reset(Object.fromEntries(Object.keys(this.form.controls).map(key => [key, known[key] ?? ''])));
  }
}
