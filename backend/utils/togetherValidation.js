export const MOODS = ['great', 'good', 'okay', 'tired', 'low'];
export const MEMORY_CATEGORIES = ['milestone', 'anniversary', 'adventure', 'everyday'];

export const validDateKey = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  if (value < '1900-01-01' || value > '2100-12-31') return false;
  const date = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

const validText = (value, max, required = false) =>
  typeof value === 'string' && value.trim().length <= max && (!required || value.trim().length > 0);

export const validCheckin = (body = {}) =>
  body !== null && MOODS.includes(body.mood) &&
  (body.note === undefined || validText(body.note, 280));

export const validMemory = (body = {}) =>
  body !== null && validText(body.title, 100, true) && validDateKey(body.dateKey) &&
  MEMORY_CATEGORIES.includes(body.category) &&
  (body.note === undefined || validText(body.note, 1500));

export const parsePage = (value) => {
  if (value === undefined) return 1;
  if (typeof value !== 'string' || !/^\d{1,4}$/.test(value)) return null;
  const page = Number(value);
  return page >= 1 && page <= 1000 ? page : null;
};
