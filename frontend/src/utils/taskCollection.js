const idOf = (value) => typeof value === 'string' ? value : value?._id;
const dayStart = () => new Date().toISOString().slice(0, 10) + 'T00:00:00.000Z';
const overdue = (task) => Boolean(task.dueDate && task.status !== 'Completed' && new Date(task.dueDate) < new Date(dayStart()));
const date = (value) => value ? new Date(value).getTime() : 0;
const ranks = { High: 3, Medium: 2, Low: 1 };

export function applyTaskChange(tasks, task, deleted = false) {
  if (!task?._id) return tasks;
  if (deleted) return tasks.filter((item) => item._id !== task._id);
  const existing = tasks.find((item) => item._id === task._id);
  // An older HTTP response must not replace a newer socket event.
  if (existing && date(existing.updatedAt) > date(task.updatedAt)) return tasks;
  return existing ? tasks.map((item) => item._id === task._id ? task : item) : [task, ...tasks];
}

export function summarizeTasks(tasks) {
  return tasks.reduce((acc, task) => {
    acc.total++;
    if (task.status === 'Pending') acc.pending++;
    if (task.status === 'In Progress') acc.inProgress++;
    if (task.status === 'Completed') acc.completed++;
    if (overdue(task)) acc.overdue++;
    return acc;
  }, { total: 0, pending: 0, inProgress: 0, completed: 0, overdue: 0 });
}

export function filterTasks(tasks, filters, userId, partnerId) {
  const search = filters.search.trim().toLowerCase();
  return tasks.filter((task) => {
    const ids = (task.assignedTo || []).map(idOf);
    // Match the existing API's precedence: explicit assignee overrides view.
    if (filters.view === 'partner' && !partnerId) return false;
    if (filters.assignedTo === 'both') {
      if (!partnerId || !ids.includes(userId) || !ids.includes(partnerId)) return false;
    } else if (filters.assignedTo !== 'All') {
      if (!ids.includes(filters.assignedTo)) return false;
    } else if (filters.view === 'mine' && !ids.includes(userId)) return false;
    else if (filters.view === 'partner' && !ids.includes(partnerId)) return false;
    if (filters.overdue ? !overdue(task) : (filters.status !== 'All' && task.status !== filters.status)) return false;
    if (filters.priority !== 'All' && task.priority !== filters.priority) return false;
    if (filters.category !== 'All' && task.category !== filters.category) return false;
    return !search || [task.title, task.description].some((v) => String(v || '').toLowerCase().includes(search));
  }).sort((a, b) => {
    const ac = a.status === 'Completed', bc = b.status === 'Completed';
    if (ac !== bc) return ac ? 1 : -1;
    if (ac) return date(b.completedAt || b.updatedAt) - date(a.completedAt || a.updatedAt);
    if (filters.sort === 'dueDate_asc' || filters.sort === 'dueDate_desc') {
      if (Boolean(a.dueDate) !== Boolean(b.dueDate)) return a.dueDate ? -1 : 1;
      if (a.dueDate && b.dueDate) return (filters.sort === 'dueDate_asc' ? 1 : -1) * (date(a.dueDate) - date(b.dueDate));
    }
    if (filters.sort === 'priority' && ranks[a.priority] !== ranks[b.priority]) return (ranks[b.priority] || 0) - (ranks[a.priority] || 0);
    return date(b.createdAt) - date(a.createdAt);
  });
}

export function optimisticTask(task, patch, user) {
  if (patch.status === undefined || patch.status === task.status) return { ...task, ...patch };
  return { ...task, ...patch, completedAt: patch.status === 'Completed' ? new Date().toISOString() : null, completedBy: patch.status === 'Completed' ? user : null };
}
