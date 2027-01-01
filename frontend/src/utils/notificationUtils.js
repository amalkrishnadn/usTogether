export const EMPTY_NOTIFICATION_STATE = { notifications: [], unreadCount: 0, unreadBySection: {} };

export function notificationSection(item) {
  if (item.entityType === 'task') return '/tasks';
  if (item.entityType === 'event') return '/calendar';
  if (['goal', 'habit'].includes(item.entityType)) return '/goals';
  if (['note', 'bucket', 'wishlist'].includes(item.entityType)) return '/our-space';
  if (['checkin', 'memory'].includes(item.entityType)) return '/together';
  if (item.entityType === 'finance') return '/finance';
  if (item.entityType === 'shopping') return '/shopping';
  if (item.entityType === 'workspace') return item.link === '/dashboard' ? '/dashboard' : '/settings';
  return '/activity';
}

export function notificationDestination(item) {
  const expected = {
    task: '/tasks', event: '/calendar', goal: '/goals', habit: '/habits',
    note: '/our-space?tab=notes', bucket: '/our-space?tab=bucket',
    wishlist: '/our-space?tab=wishlist',
    checkin: '/together?tab=checkins', memory: '/together?tab=memories',
    finance: '/finance', shopping: '/shopping',
  }[item.entityType];
  return expected || notificationSection(item);
}

const order = (a, b) => Number(a.isRead) - Number(b.isRead) || new Date(b.createdAt) - new Date(a.createdAt) || String(b._id).localeCompare(String(a._id));
export function withNotification(snapshot, item) {
  if (!item?._id || snapshot.notifications.some(n => n._id === item._id)) return snapshot;
  const section = notificationSection(item), increment = item.isRead ? 0 : 1;
  return {
    ...snapshot,
    notifications: [item, ...snapshot.notifications].sort(order).slice(0, 50),
    unreadCount: snapshot.unreadCount + increment,
    unreadBySection: { ...snapshot.unreadBySection, [section]: (snapshot.unreadBySection[section] || 0) + increment },
  };
}

export function withoutUnread(snapshot, id, dismiss = false) {
  const item = snapshot.notifications.find(n => n._id === id);
  if (!item) return snapshot;
  const decrement = item.isRead ? 0 : 1, section = notificationSection(item);
  return {
    ...snapshot,
    notifications: dismiss ? snapshot.notifications.filter(n => n._id !== id)
      : snapshot.notifications.map(n => n._id === id ? { ...n, isRead: true } : n).sort(order),
    unreadCount: Math.max(0, snapshot.unreadCount - decrement),
    unreadBySection: { ...snapshot.unreadBySection, [section]: Math.max(0, (snapshot.unreadBySection[section] || 0) - decrement) },
  };
}

export function normalizeNotifications(data) {
  const notifications = data.notifications || [];
  const fallback = {};
  for (const item of notifications) if (!item.isRead) {
    const section = notificationSection(item);
    fallback[section] = (fallback[section] || 0) + 1;
  }
  return { notifications, unreadCount: data.unreadCount || 0, unreadBySection: data.unreadBySection || fallback };
}

export function visitedSection(pathname) {
  const route = pathname?.replace(/\/+$/, '');
  const section = route === '/habits' ? '/goals' : route;
  return ['/dashboard','/tasks','/calendar','/goals','/our-space','/together','/finance','/shopping','/activity','/settings'].includes(section) ? section : null;
}
export function isSelfNotification(item, userId) {
  const actor = item?.actor?._id || item?.actor;
  return Boolean(actor && userId && String(actor) === String(userId));
}
