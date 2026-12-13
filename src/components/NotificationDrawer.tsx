import { Bell, CheckCheck, X } from 'lucide-react';
import type { AppNotification } from '../types';

interface NotificationDrawerProps {
  open: boolean;
  notifications: AppNotification[];
  unreadCount: number;
  onClose: () => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onSelectNotification: (notification: AppNotification) => void;
}

export function NotificationDrawer({
  open,
  notifications,
  unreadCount,
  onClose,
  onMarkRead,
  onMarkAllRead,
  onSelectNotification,
}: NotificationDrawerProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#2C2528]/30 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="notifications-title"
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-[#EAE3DC] bg-white shadow-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-[#EAE3DC] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Bell className="h-5 w-5 text-[#C24668]" aria-hidden="true" />
            <div>
              <h2
                id="notifications-title"
                className="font-display text-lg font-bold text-[#2C2528]"
              >
                Notifications
              </h2>
              <p className="text-xs text-[#6E6367] tabular-nums">
                {unreadCount} unread
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="inline-flex items-center gap-1 rounded-lg border border-[#EAE3DC] px-2.5 py-1.5 text-xs font-semibold text-[#2C2528] hover:bg-[#F7F3EF] transition-colors cursor-pointer"
              >
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Mark all read
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications"
              className="rounded-lg p-1.5 text-[#8A7F83] hover:bg-[#F7F3EF] hover:text-[#2C2528] transition-colors cursor-pointer"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#F3EEE9]">
          {notifications.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center p-8 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FDEAF0] text-[#C24668]">
                <Bell className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="mt-3 font-display text-base font-semibold text-[#2C2528]">
                No notifications yet
              </p>
              <p className="mt-1 text-sm text-[#6E6367]">
                Order updates and delivery confirmations will show up here.
              </p>
            </div>
          ) : (
            notifications.map((notif) => (
              <button
                key={notif.id}
                type="button"
                onClick={() => {
                  if (!notif.isRead) onMarkRead(notif.id);
                  onSelectNotification(notif);
                }}
                className={`w-full text-left px-5 py-4 transition-colors cursor-pointer hover:bg-[#FAF7F4] ${
                  notif.isRead ? 'bg-white' : 'bg-[#FDF6F8]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-semibold text-[#2C2528]">
                    {notif.title}
                  </p>
                  {!notif.isRead && (
                    <span className="mt-1 shrink-0 text-[11px] font-semibold text-[#C24668]">
                      Unread
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm leading-relaxed text-[#6E6367]">
                  {notif.message}
                </p>
                <p className="mt-2 font-mono-tabular text-[11px] text-[#8A7F83]">
                  {new Date(notif.createdAt).toLocaleString()}
                </p>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
