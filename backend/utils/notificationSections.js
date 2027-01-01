const LABELS = {
  task: 'Task', event: 'Calendar event', goal: 'Goal', habit: 'Habit',
  note: 'Shared note', bucket: 'Bucket list item', wishlist: 'Wishlist item', workspace: 'Workspace',
  checkin: 'Daily check-in', memory: 'Memory', finance: 'Budget & savings', shopping: 'Shopping item',
};
const ROUTES = {
  task: '/tasks', event: '/calendar', goal: '/goals', habit: '/habits',
  note: '/our-space?tab=notes', bucket: '/our-space?tab=bucket', wishlist: '/our-space?tab=wishlist',
  checkin: '/together?tab=checkins', memory: '/together?tab=memories', finance: '/finance', shopping: '/shopping',
};
const ACTIONS = { created: 'added', updated: 'edited', completed: 'completed', reopened: 'reopened', deleted: 'removed', checked_in: 'checked in', joined: 'joined' };
export const notificationDetails = (entityType, action) => ({
  title: entityType === 'workspace' && action === 'joined' ? 'Partner joined'
    : entityType === 'habit' && action === 'reopened' ? 'Habit check-in removed'
    : entityType === 'wishlist' && action === 'completed' ? 'Wishlist item acquired'
    : entityType === 'wishlist' && action === 'reopened' ? 'Wishlist item marked pending'
    : (LABELS[entityType] || 'Activity') + ' ' + (ACTIONS[action] || 'updated'),
  link: ROUTES[entityType] || (action === 'joined' ? '/dashboard' : '/settings'),
});
export function notificationSection(entityType, link) {
  if (entityType === 'task') return '/tasks';
  if (entityType === 'event') return '/calendar';
  if (entityType === 'goal' || entityType === 'habit') return '/goals';
  if (['note', 'bucket', 'wishlist'].includes(entityType)) return '/our-space';
  if (['checkin', 'memory'].includes(entityType)) return '/together';
  if (entityType === 'finance') return '/finance';
  if (entityType === 'shopping') return '/shopping';
  if (entityType === 'workspace') return link === '/dashboard' ? '/dashboard' : '/settings';
  return '/activity';
}
export function summarizeUnread(groups) {
  const unreadBySection = {};
  let unreadCount = 0;
  for (const group of groups || []) {
    const section = notificationSection(group._id.entityType, group._id.link);
    unreadCount += group.count;
    unreadBySection[section] = (unreadBySection[section] || 0) + group.count;
  }
  return { unreadCount, unreadBySection };
}

// The section endpoint uses exactly the same group boundaries as the sidebar.
export function sectionFilter(section) {
  const entityTypes = Object.keys(ROUTES).filter(type => notificationSection(type, ROUTES[type]) === section);
  if (section === '/dashboard') return { entityType: 'workspace', link: '/dashboard' };
  if (section === '/settings') return { entityType: 'workspace', link: { $ne: '/dashboard' } };
  if (section === '/activity') return { entityType: { $nin: [...Object.keys(ROUTES), 'workspace'] } };
  return entityTypes.length ? { entityType: { $in: entityTypes } } : null;
}
