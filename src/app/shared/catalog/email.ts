import { AbstractControl, FormControl, ValidationErrors, Validators } from '@angular/forms';

/** Spaces around an address that was pasted are no reason to refuse it. */
export const emailAddress = (control: AbstractControl): ValidationErrors | null =>
  Validators.email(new FormControl(String(control.value ?? '').trim()));
