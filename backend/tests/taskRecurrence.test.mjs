import test from 'node:test';
import assert from 'node:assert/strict';
import { latestDueOccurrence, nextOccurrence, nextAfterToday, occurrenceId, recurrenceReferenceDate } from '../utils/taskRecurrence.js';
const date = value => new Date(value + 'T00:00:00.000Z');
const key = value => value.toISOString().slice(0,10);
test('daily and weekly intervals use UTC calendar dates', () => {
  assert.equal(key(nextOccurrence(date('2026-12-31'), 'daily')), '2027-01-01');
  assert.equal(key(nextOccurrence(date('2026-12-31'), 'weekly')), '2027-01-07');
});
test('monthly schedules preserve the anchor day after short months and leap years', () => {
  const feb = nextOccurrence(date('2027-01-31'), 'monthly', 31);
  assert.equal(key(feb), '2027-02-28');
  assert.equal(key(nextOccurrence(feb, 'monthly', 31)), '2027-03-31');
  assert.equal(key(nextOccurrence(date('2028-01-31'), 'monthly', 31)), '2028-02-29');
});
test('latest due occurrence skips historical backfill and does not generate future tasks', () => {
  assert.equal(latestDueOccurrence(date('2027-01-01'), date('2026-12-31'), 'daily', 1), null);
  assert.equal(key(latestDueOccurrence(date('2027-01-01'), date('2027-01-20'), 'weekly', 1)), '2027-01-15');
  assert.equal(key(latestDueOccurrence(date('2027-01-31'), date('2027-03-15'), 'monthly', 31)), '2027-02-28');
  assert.equal(key(latestDueOccurrence(date('2027-02-28'), date('2027-03-31'), 'monthly', 31)), '2027-03-31');
  assert.equal(key(nextAfterToday(date('2027-01-31'), 'monthly', 31, date('2027-03-15'))), '2027-03-31');
});
test('stable occurrence id distinguishes series and due dates', () => {
  const a = '526ca663e7fc56df1515ad51', b = '526ca663e7fc56df1515ad52';
  assert.equal(String(occurrenceId(a,date('2027-01-31'))), String(occurrenceId(a,date('2027-01-31'))));
  assert.notEqual(String(occurrenceId(a,date('2027-01-31'))), String(occurrenceId(b,date('2027-01-31'))));
  assert.notEqual(String(occurrenceId(a,date('2027-01-31'))), String(occurrenceId(a,date('2027-02-01'))));
});

test('local calendar keys support IST midnight but reject arbitrary dates', () => {
  const now = new Date('2026-12-31T19:00:00Z');
  assert.equal(key(recurrenceReferenceDate('2027-01-01', now)), '2027-01-01');
  assert.equal(key(recurrenceReferenceDate('2026-12-30', now)), '2026-12-30');
  assert.equal(key(recurrenceReferenceDate('2027-01-03', now)), '2026-12-31');
  assert.equal(key(recurrenceReferenceDate('2026-12-32', now)), '2026-12-31');
});
