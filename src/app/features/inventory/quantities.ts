import { PRICE_PATTERN } from '../../shared/catalog/money';

/** Quantities follow the same pattern as prices: up to 2 decimals. */
export const QUANTITY_PATTERN = PRICE_PATTERN;
export const isQuantity = (text: string): boolean => QUANTITY_PATTERN.test(text);

/** 1200.5 is shown as "1,200.5". */
export const quantityText = (quantity: number): string => quantity.toLocaleString('en-IN', { maximumFractionDigits: 2 });

export const EXPIRY_WARNING_DAYS = 60;

/** Whole days until the date, from today; negative once it is past. */
export function daysUntil(date: string, today = new Date()): number {
  const [year, month, day] = date.split('-').map(Number);
  return Math.round((Date.UTC(year, month - 1, day) - Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())) / 86_400_000);
}
