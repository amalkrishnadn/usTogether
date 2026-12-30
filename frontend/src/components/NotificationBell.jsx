import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, BellRing, CheckCheck, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { useWorkspace } from '../context/WorkspaceContext';
import { formatRelativeTime } from '../utils/dateUtils';
import { notificationDestination } from '../utils/notificationUtils';

export default function NotificationBell() {
  const {
    notifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
    refreshNotifications,
  } = useWorkspace();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [browserPermission, setBrowserPermission] = useState(
    typeof window !== 'undefined' && 'Notification' in window
      ? window.Notification.permission
      : 'unsupported'
  );
  const containerRef = useRef(null);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const requestBrowserPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    const perm = await window.Notification.requestPermission();
    setBrowserPermission(perm);
    if (perm === 'granted') {
      toast.success('Browser alerts enabled');
    }
  };

  const handleNotificationClick = async (item) => {
    try {
      if (!item.isRead) await markNotificationRead(item._id);
      setOpen(false);
      navigate(notificationDestination(item));
    } catch { toast.error('Could not mark notification as read. Try again.'); }
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => { if (!open) refreshNotifications(); setOpen(p => !p); }}
        aria-expanded={open}
        title="Notifications"
        aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
        className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-sand bg-surface text-muted hover:text-ink hover:border-taupe/50 transition-colors"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#955864] px-1 text-[10px] font-semibold text-white shadow-soft">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed left-4 right-4 top-[4.5rem] sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-96 card-base shadow-elevated z-50 overflow-hidden">
          <div className="flex items-center justify-between border-b border-sand px-4 py-3 bg-linen/60">
            <div>
              <h3 className="font-serif text-lg text-ink">Notifications</h3>
              <p className="text-[11px] text-muted">
                {unreadCount > 0 ? `${unreadCount} unread${unreadCount > 50 ? ' · showing 50 at a time' : ''}` : 'All caught up'}
              </p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllNotificationsRead().catch(() => toast.error('Could not mark all notifications as read.'))}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-taupe-dark hover:bg-surface"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </button>
            )}
          </div>

          {browserPermission === 'default' && (
            <div className="flex items-center justify-between gap-2 border-b border-sand bg-blush-light/50 px-4 py-2.5 text-xs">
              <span className="text-ink">Get desktop alerts for updates</span>
              <button
                type="button"
                onClick={requestBrowserPermission}
                className="inline-flex items-center gap-1 rounded-lg bg-surface border border-sand px-2.5 py-1 font-medium text-ink hover:border-taupe"
              >
                <BellRing className="h-3 w-3 text-taupe-dark" />
                Enable
              </button>
            </div>
          )}

          <div className="max-h-80 overflow-y-auto divide-y divide-sand/70">
            {notifications.length === 0 ? (
              <div className="px-4 py-10 text-center text-xs text-muted">
                No notifications yet. Your partner’s task, calendar, goal, habit and shared-space updates, plus reminders, will appear here.
              </div>
            ) : (
              notifications.map((item) => (
                <div
                  key={item._id}
                  className={`flex items-start gap-2.5 px-4 py-3 transition-colors hover:bg-linen/60 ${
                    !item.isRead ? 'bg-taupe-light/25' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleNotificationClick(item)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex items-center gap-2">
                      {!item.isRead && (
                        <span className="h-2 w-2 rounded-full bg-blush-dark shrink-0" />
                      )}
                      <p className="truncate text-xs font-semibold text-ink">
                        {item.title}
                      </p>
                    </div>
                    <p className="mt-0.5 text-xs text-muted leading-relaxed">
                      {item.message}
                    </p>
                    <p className="mt-1 text-[10px] text-muted/80">
                      {formatRelativeTime(item.createdAt)}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => deleteNotification(item._id).catch(() => toast.error('Could not dismiss notification.'))}
                    aria-label="Dismiss notification"
                    className="rounded-lg p-1 text-muted hover:bg-surface hover:text-blush-dark"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
