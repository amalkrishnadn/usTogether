import test from 'node:test';
import assert from 'node:assert/strict';
import { applyShoppingChange, summarizeShopping, visibleShopping } from '../src/utils/shoppingCollection.js';

const item = (title, _id, revision = 1, checked = false, category = 'Groceries') => ({ title, _id, revision, checked, category, quantity: '1 kg' });
test('shopping realtime and HTTP duplicate events remain one item; older revisions cannot overwrite newer', () => {
  let list = applyShoppingChange([], item('Milk', 'a'));
  list = applyShoppingChange(list, item('Milk', 'a'));
  assert.equal(list.length, 1);
  list = applyShoppingChange(list, item('Milk', 'a', 3, true));
  list = applyShoppingChange(list, item('Old milk', 'a', 2, false));
  assert.equal(list[0].checked, true);
  assert.equal(list[0].title, 'Milk');
  assert.equal(applyShoppingChange(list, { _id: 'a' }, 'delete').length, 0);
});

test('shopping filters and progress counts reflect completion and categories', () => {
  const list = [item('Tea','a'), item('Soap','b',2,true,'Household'), item('Eggs','c')];
  assert.deepEqual(summarizeShopping(list), { total: 3, checked: 1, remaining: 2 });
  assert.deepEqual(visibleShopping(list,'needed','All','').map(x=>x.title), ['Eggs','Tea']);
  assert.deepEqual(visibleShopping(list,'all','Household','').map(x=>x.title), ['Soap']);
  assert.deepEqual(visibleShopping(list,'checked','All','soap').map(x=>x.title), ['Soap']);
  assert.equal(visibleShopping(list,'all','All','1 kg').length, 3);
});
