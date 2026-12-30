// Use the visitor's local calendar, not UTC, for the celebration.
export function newYearSeason(now = new Date()) {
  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();
  if (year === 2026 && month === 11 && day >= 30) return 'upcoming';
  if (year === 2027 && month === 0 && day <= 7) return 'celebration';
  return null;
}
