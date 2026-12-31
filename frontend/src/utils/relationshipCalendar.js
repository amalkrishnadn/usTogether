const DAY = 86400000;
export function parseDateKey(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(value + 'T00:00:00.000Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : null;
}
export function dateKeyInZone(value = new Date(), zone = 'UTC') {
  const date = new Date(value);
  if (value == null || !Number.isFinite(date.getTime())) return null;
  try {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
    const part = type => parts.find(p => p.type === type)?.value;
    return part('year') + '-' + part('month') + '-' + part('day');
  } catch { return date.toISOString().slice(0, 10); }
}
export function validRelationshipDate(value, now = new Date()) {
  if (value === null || value === '') return true;
  const parsed = parseDateKey(value);
  // Allow the next UTC calendar day for clients east of UTC; UI limits to local today.
  const max = dateKeyInZone(new Date(now.getTime() + DAY));
  return Boolean(parsed && value >= '1900-01-01' && value <= max);
}
function anniversaryAt(start, offset) {
  const first = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + offset, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(start.getUTCDate(), last));
  return first;
}
export function relationshipCalendar(startKey, todayKey) {
  const start = parseDateKey(startKey), today = parseDateKey(todayKey);
  if (!start || !today || start > today) return null;
  let months = (today.getUTCFullYear() - start.getUTCFullYear()) * 12 + today.getUTCMonth() - start.getUTCMonth();
  if (anniversaryAt(start, months) > today) months--;
  const milestone = months > 0 && anniversaryAt(start, months).getTime() === today.getTime();
  const nextMonth = anniversaryAt(start, months + 1);
  const nextYearNumber = Math.floor(months / 12) + 1;
  const nextYear = anniversaryAt(start, nextYearNumber * 12);
  const key = date => date.toISOString().slice(0, 10);
  const daysUntil = date => Math.round((date - today) / DAY);
  return {
    elapsedDays: Math.round((today - start) / DAY), completedMonths: months,
    celebrationMonths: milestone ? months : 0,
    nextMonthly: { months: months + 1, dateKey: key(nextMonth), days: daysUntil(nextMonth) },
    nextYearly: { years: nextYearNumber, dateKey: key(nextYear), days: daysUntil(nextYear) },
  };
}
export function milestoneLabel(months) {
  if (months > 0 && months % 12 === 0) return `${months / 12}-year anniversary`;
  return `${months}-month anniversary`;
}
