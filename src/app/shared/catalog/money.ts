/** An amount the API takes for a price: up to 9999999.99. */
export const PRICE_PATTERN = /^\s*\d{1,7}(\.\d{1,2})?\s*$/;

/** ₹350, but ₹350.50 */
export const rupees = (amount: number): string => amount.toLocaleString('en-IN', {
  style: 'currency', currency: 'INR', minimumFractionDigits: Number.isInteger(amount) ? 0 : 2, maximumFractionDigits: 2
});
