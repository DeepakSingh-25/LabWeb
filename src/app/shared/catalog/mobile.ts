import { AbstractControl, ValidationErrors } from '@angular/forms';

/** The 10 digits of an Indian mobile number, also from "+91 98765 43210" or "098765-43210". */
export const mobileDigits = (text: string): string =>
  text.replace(/[\s()-]/g, '').replace(/^(\+91|91(?=\d{10}$)|0(?=\d{10}$))/, '');

export const mobileNumber = (control: AbstractControl): ValidationErrors | null => {
  const text = String(control.value ?? '');
  return !text.trim() || /^[6-9]\d{9}$/.test(mobileDigits(text)) ? null : { mobile: true };
};

export const mobileText = (digits: string): string => digits.replace(/^(\d{5})(\d{5})$/, '$1 $2');
