import { format, formatDistanceToNow, isValid, parseISO } from 'date-fns';

const toDate = (value) => {
  if (!value) return null;
  if (value instanceof Date) return isValid(value) ? value : null;
  const parsed = typeof value === 'string' ? parseISO(value) : new Date(value);
  return isValid(parsed) ? parsed : null;
};

export const formatFullDate = (date = new Date()) => {
  const parsed = toDate(date);
  return parsed ? format(parsed, 'EEEE, MMMM d, yyyy') : '';
};

export const formatShortDate = (date) => {
  const parsed = toDate(date);
  return parsed ? format(parsed, 'MMM d, yyyy') : '';
};

export const formatTaskDueDate = (date) => {
  if (!date) return '';
  const isoStr = typeof date === 'string' ? date : date.toISOString();
  const datePart = isoStr.slice(0, 10);
  const parsed = parseISO(datePart);
  return isValid(parsed) ? format(parsed, 'MMM d, yyyy') : '';
};

export const toDateInputValue = (date) => {
  if (!date) return '';
  const isoStr = typeof date === 'string' ? date : date.toISOString();
  return isoStr.slice(0, 10);
};

export const isTaskOverdue = (task) => {
  if (!task?.dueDate || task.status === 'Completed') return false;
  const dueStr = (typeof task.dueDate === 'string' ? task.dueDate : task.dueDate.toISOString()).slice(0, 10);
  const todayStr = format(new Date(), 'yyyy-MM-dd');
  return dueStr < todayStr;
};

export const isTaskDueToday = (task) => {
  if (!task?.dueDate || task.status === 'Completed') return false;
  const dueStr = (typeof task.dueDate === 'string' ? task.dueDate : task.dueDate.toISOString()).slice(0, 10);
  const todayStr = format(new Date(), 'yyyy-MM-dd');
  return dueStr === todayStr;
};

export const formatRelativeTime = (date) => {
  const parsed = toDate(date);
  return parsed ? formatDistanceToNow(parsed, { addSuffix: true }) : '';
};

export const getTimeGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
};
