import test from 'node:test';
import assert from 'node:assert/strict';
import { notificationDetails, summarizeUnread } from '../utils/notificationSections.js';
test('All actionable groups map to correct section and destination',()=>{
 assert.deepEqual(notificationDetails('habit','updated'),{title:'Habit edited',link:'/habits'});
 assert.equal(notificationDetails('wishlist','completed').link,'/our-space?tab=wishlist');
 assert.equal(notificationDetails('workspace','joined').link,'/dashboard');
});
test('Aggregation sums all groups, not just bell display records',()=>{
 const counts=summarizeUnread([
   {_id:{entityType:'habit',link:'/habits'},count:54},
   {_id:{entityType:'goal',link:'/goals'},count:12},
   {_id:{entityType:'bucket',link:'/our-space?tab=bucket'},count:2},
   {_id:{entityType:'note',link:'/our-space?tab=notes'},count:4},
 ]);
 assert.equal(counts.unreadCount,72);
 assert.deepEqual(counts.unreadBySection,{'/goals':66,'/our-space':6});
});

test('New entities aggregate into their correct sidebar badge groups', () => {
  assert.equal(notificationDetails('checkin', 'checked_in').link, '/together?tab=checkins');
  assert.equal(notificationDetails('memory', 'created').link, '/together?tab=memories');
  assert.equal(notificationDetails('finance', 'updated').link, '/finance');
  assert.equal(notificationDetails('shopping', 'completed').link, '/shopping');
  assert.deepEqual(summarizeUnread([
    { _id: { entityType: 'checkin' }, count: 2 }, { _id: { entityType: 'memory' }, count: 1 },
    { _id: { entityType: 'finance' }, count: 3 }, { _id: { entityType: 'shopping' }, count: 4 },
  ]), { unreadCount: 10, unreadBySection: { '/together': 3, '/finance': 3, '/shopping': 4 } });
});

test('section read filters match sidebar groups and reject unknown routes', async () => {
  const { sectionFilter } = await import('../utils/notificationSections.js');
  assert.deepEqual(sectionFilter('/goals'), {entityType: {$in: ['goal','habit']}});
  assert.deepEqual(sectionFilter('/our-space'), {entityType: {$in: ['note','bucket','wishlist']}});
  assert.deepEqual(sectionFilter('/dashboard'), {entityType: 'workspace', link: '/dashboard'});
  assert.equal(sectionFilter('/not-a-section'), null);
});
