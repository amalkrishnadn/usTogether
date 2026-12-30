import test from 'node:test';
import assert from 'node:assert/strict';
import { newYearSeason } from '../src/utils/newYearSeason.js';

test('season starts December 30 local time', () => {
  assert.equal(newYearSeason(new Date(2026, 11, 29, 23, 59)), null);
  assert.equal(newYearSeason(new Date(2026, 11, 30)), 'upcoming');
  assert.equal(newYearSeason(new Date(2026, 11, 31, 23, 59)), 'upcoming');
});
test('new year welcome changes on January 1 and expires Jan 8', () => {
  assert.equal(newYearSeason(new Date(2027, 0, 1)), 'celebration');
  assert.equal(newYearSeason(new Date(2027, 0, 7, 23, 59)), 'celebration');
  assert.equal(newYearSeason(new Date(2027, 0, 8)), null);
  assert.equal(newYearSeason(new Date(2027, 11, 31)), null);
});
