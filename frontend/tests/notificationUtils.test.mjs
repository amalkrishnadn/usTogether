import test from 'node:test';
import assert from 'node:assert/strict';
import { EMPTY_NOTIFICATION_STATE, normalizeNotifications, notificationDestination, notificationSection, withNotification, withoutUnread } from '../src/utils/notificationUtils.js';
const sample = (_id, entityType, isRead=false) => ({_id,entityType,isRead,createdAt:'2026-12-30T10:00:00Z'});
test('Goals and Habits share a badge; Our Space combines all three tabs',()=>{
 assert.equal(notificationSection(sample('a','habit')),'/goals');
 assert.equal(notificationSection(sample('b','goal')),'/goals');
 for(const type of ['note','bucket','wishlist']) assert.equal(notificationSection(sample('c',type)),'/our-space');
 assert.equal(notificationDestination(sample('x','wishlist')),'/our-space?tab=wishlist');
 assert.equal(notificationDestination(sample('x','habit')),'/habits');
});
test('Duplicate socket events do not increment counts',()=>{
 const n=sample('a','habit');
 const one=withNotification(EMPTY_NOTIFICATION_STATE,n);
 assert.equal(one.unreadCount,1); assert.equal(one.unreadBySection['/goals'],1);
 assert.strictEqual(withNotification(one,n),one);
});
test('Read and dismiss decrement unread exactly once',()=>{
 const one=withNotification(EMPTY_NOTIFICATION_STATE,sample('a','task'));
 const read=withoutUnread(one,'a');
 assert.equal(read.unreadCount,0);assert.equal(read.unreadBySection['/tasks'],0);
 assert.equal(withoutUnread(read,'a',true).unreadCount,0);
});
test('Server total is authoritative beyond visible notification limit',()=>{
 const state=normalizeNotifications({notifications:[sample('a','habit')],unreadCount:84,unreadBySection:{'/goals':84}});
 assert.equal(state.unreadCount,84);assert.equal(withoutUnread(state,'a').unreadBySection['/goals'],83);
});

test('New shared-feature notifications link to their exact tabs and badge groups', () => {
  for (const [type, section, dest] of [
    ['checkin', '/together', '/together?tab=checkins'],
    ['memory', '/together', '/together?tab=memories'],
    ['finance', '/finance', '/finance'],
    ['shopping', '/shopping', '/shopping'],
  ]) {
    const item = { _id: type, entityType: type, isRead: false };
    assert.equal(notificationSection(item), section);
    assert.equal(notificationDestination(item), dest);
  }
});

test('section visits normalize trailing slashes and self events cannot masquerade as partner events', async () => {
 const { visitedSection, isSelfNotification } = await import('../src/utils/notificationUtils.js');
 assert.equal(visitedSection('/habits/'), '/goals');
 assert.equal(visitedSection('/tasks/'), '/tasks');
 assert.equal(visitedSection('/login'), null);
 assert.equal(isSelfNotification({actor:{_id:'a'}},'a'), true);
 assert.equal(isSelfNotification({actor:'a'},'a'), true);
 assert.equal(isSelfNotification({actor:'b'},'a'), false);
 assert.equal(isSelfNotification({actor:null},'a'), false);
});
