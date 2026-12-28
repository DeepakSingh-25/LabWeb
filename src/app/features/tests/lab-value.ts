import { ValidatorFn, Validators } from '@angular/forms';

/** A result or limit, with the bounds the API has: 8 digits, 4 decimals, minus allowed (Base Excess). */
export const labValue: ValidatorFn = Validators.pattern(/^\s*-?\d{1,8}(\.\d{1,4})?\s*$/);

export const toNumber = (text: string): number | null => text.trim() ? Number(text) : null;

/** 10,00,000 rather than 1000000. */
export const valueText = (value: number): string => value.toLocaleString('en-IN', { maximumFractionDigits: 4 });
