import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRupees, rupeeInput, percentage, localDateKey } from '../src/utils/financeUtils.js';
test('money input uses exact integer paise and rejects invalid decimals', () => {
  assert.equal(parseRupees('0.01'), 1);
  assert.equal(parseRupees('10.03'), 1003);
  assert.equal(parseRupees('0'), null);
  assert.equal(parseRupees('0', true), 0);
  for (const invalid of ['-5', '1e8', '1.001', 'NaN', '', '10,000', '100000000.01']) assert.equal(parseRupees(invalid), null);
  assert.equal(parseRupees('100000000'), 10000000000);
  assert.equal(rupeeInput(12345), '123.45');
});
test('progress bar bounded and local date formatted', () => {
  assert.equal(percentage(120, 100), 100);
  assert.equal(percentage(-1, 100), 0);
  assert.equal(percentage(20, 100), 20);
  assert.equal(percentage(0, 0), 0);
  assert.equal(localDateKey(new Date(2026, 11, 31, 23, 0)), '2026-12-31');
});
