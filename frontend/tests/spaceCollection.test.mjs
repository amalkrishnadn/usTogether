import test from 'node:test';import assert from 'node:assert/strict';import { applySpaceChange } from '../src/utils/spaceCollection.js';
const first={_id:'a',createdAt:'2026-01-01',updatedAt:'2026-01-02',pinned:false};const second={_id:'b',createdAt:'2026-01-02',updatedAt:'2026-01-03',pinned:true};
test('HTTP and socket duplicate upserts stay one item and keep pinned ordering',()=>{let l=applySpaceChange([first],second,'note');l=applySpaceChange(l,second,'note');assert.deepEqual(l.map(x=>x._id),['b','a']);});
test('old server response cannot overwrite newer note',()=>{let l=applySpaceChange([second],{...second,pinned:false,updatedAt:'2026-01-01'},'note');assert.equal(l[0].pinned,true)});
test('completed bucket entries sort after open entries and delete removes item',()=>{const l=applySpaceChange([{...first,completed:false}],{...second,completed:true},'bucket');assert.deepEqual(l.map(x=>x._id),['a','b']);assert.deepEqual(applySpaceChange(l,second,'bucket',true).map(x=>x._id),['a'])});
