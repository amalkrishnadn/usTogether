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
