import { ChangeDetectionStrategy, Component } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { required } from '../../shared/catalog/catalog-page';
import { emailAddress } from '../../shared/catalog/email';
import { SettingsForm } from './settings-form';
import { SettingsPart } from './settings.service';

/** The API takes 200 KB; this many characters of a data URL are just below it. */
const MAX_LOGO_LENGTH = 200 * 1024;
const text = (max: number) => new FormControl('', { nonNullable: true, validators: [Validators.maxLength(max)] });

@Component({
  selector: 'app-lab-profile',
  standalone: false,
  templateUrl: './lab-profile.component.html',
  styleUrl: '../../shared/catalog/catalog.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class LabProfileComponent extends SettingsForm {
  protected readonly part: SettingsPart = 'profile';
  logoError = '';

  readonly form = new FormGroup({
    labName: new FormControl('', { nonNullable: true, validators: [required, Validators.maxLength(100)] }),
    logo: new FormControl('', { nonNullable: true }),
    accreditation: text(200),
    addressLine1: text(200),
    addressLine2: text(200),
    city: text(100),
    pincode: new FormControl('', { nonNullable: true, validators: [Validators.pattern(/^\s*[1-9]\d{5}\s*$/)] }),
    phone: new FormControl('', { nonNullable: true, validators: [Validators.pattern(/^\s*\+?[\d\s()-]{6,15}\s*$/), Validators.maxLength(15)] }),
    email: new FormControl('', { nonNullable: true, validators: [emailAddress, Validators.maxLength(256)] }),
    website: text(200)
  });

  async chooseLogo(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.logoError = '';
    try {
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) throw new Error();
      this.form.controls.logo.setValue(await this.shrink(file));
      this.form.controls.logo.markAsDirty();
    } catch {
      this.logoError = 'That file could not be used. Choose a PNG, JPG or WebP image.';
    }
    this.view.markForCheck();
  }

  /** A logo is printed small, so a big photo is made smaller first. */
  private async shrink(file: File): Promise<string> {
    const picture = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    for (let side = 480; side >= 120; side /= 2) {
      const scale = Math.min(1, side / Math.max(picture.width, picture.height));
      canvas.width = Math.max(1, Math.round(picture.width * scale));
      canvas.height = Math.max(1, Math.round(picture.height * scale));
      canvas.getContext('2d')!.drawImage(picture, 0, 0, canvas.width, canvas.height);
      const result = canvas.toDataURL('image/png');
      if (result.length < MAX_LOGO_LENGTH) return result;
    }
    throw new Error();
  }
}
