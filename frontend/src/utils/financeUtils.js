export const FINANCE_CATEGORIES = ['Food & groceries', 'Transport', 'Home & bills', 'Dates & dining', 'Health', 'Travel', 'Shopping', 'Other'];
export const MAX_AMOUNT_PAISE = 10000000000;

// Parse decimal rupee strings without floating point rounding errors.
export function parseRupees(raw, allowZero = false) {
  const value = String(raw ?? '').trim();
  if (!/^\d{1,9}(?:\.\d{1,2})?$/.test(value)) return null;
  const [whole, fractional = ''] = value.split('.');
  const paise = Number(whole) * 100 + Number(fractional.padEnd(2, '0'));
  return Number.isSafeInteger(paise) && paise >= (allowZero ? 0 : 1) && paise <= MAX_AMOUNT_PAISE ? paise : null;
}
export const formatRupees = paise => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 2 }).format((paise || 0) / 100);
export const rupeeInput = paise => Number.isSafeInteger(paise) ? (paise / 100).toFixed(2) : '';
export function localDateKey(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}
export function percentage(value, target) {
  return target > 0 ? Math.max(0, Math.min(100, value / target * 100)) : 0;
}
