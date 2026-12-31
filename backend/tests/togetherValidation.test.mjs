import test from 'node:test';
import assert from 'node:assert/strict';
import { validDateKey, validCheckin, validMemory, parsePage, MOODS, MEMORY_CATEGORIES } from '../utils/togetherValidation.js';

test('strict ISO date validation rejects impossible, malformed, and out-of-range dates', () => {
  assert.equal(validDateKey('2028-02-29'), true);
  for (const invalid of ['2027-02-29', '2026-02-31', '2026-04-31', '2026-13-01', '2026-1-01', '1899-01-01', '', null, 123, {}]) {
    assert.equal(validDateKey(invalid), false, String(invalid));
  }
});

test('mood and note accept only bounded supported values and strings', () => {
  for (const mood of MOODS) assert.equal(validCheckin({ mood, note: 'hello' }), true);
  assert.equal(validCheckin({ mood: 'great' }), true);
  assert.equal(validCheckin({ mood: 'low', note: 'x'.repeat(281) }), false);
  assert.equal(validCheckin({ mood: 'unknown' }), false);
  assert.equal(validCheckin({ mood: ['great'] }), false);
  assert.equal(validCheckin({ mood: 'good', note: {} }), false);
  assert.equal(validCheckin(null), false);
});

test('memories require title, valid date and category; only bounded notes', () => {
  for (const category of MEMORY_CATEGORIES) {
    assert.equal(validMemory({ title: 'A day', dateKey: '2026-12-31', category }), true);
  }
  assert.equal(validMemory({ title: ' ', dateKey: '2026-12-31', category: 'everyday' }), false);
  assert.equal(validMemory({ title: 'x'.repeat(101), dateKey: '2026-12-31', category: 'everyday' }), false);
  assert.equal(validMemory({ title: 'Test', dateKey: '2026-12-31', category: 'unknown' }), false);
  assert.equal(validMemory({ title: 'Test', dateKey: '2026-12-31', category: 'everyday', note: 'x'.repeat(1501) }), false);
  assert.equal(validMemory({ title: 'Test', dateKey: '2026-12-31', category: 'everyday', note: {} }), false);
});

test('page input is bounded and rejects non-integer values and objects', () => {
  assert.equal(parsePage(undefined), 1);
  assert.equal(parsePage('2'), 2);
  for (const invalid of ['0', '-1', '2.5', '1001', '1foo', [], {}]) assert.equal(parsePage(invalid), null);
});
