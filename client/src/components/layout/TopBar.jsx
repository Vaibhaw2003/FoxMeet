import { useEffect, useState } from 'react';
import { Bell, CheckCheck, Menu, Wifi, WifiOff } from 'lucide-react';
import { useSocket } from '@/hooks/useSocket';
import { useUIStore } from '@/store/useUIStore';
import { useNotificationStore } from '@/store/useNotificationStore';
import { formatRelativeDate } from '@/utils/formatters';
import FoxLogo from '@/components/common/FoxLogo';

export function TopBar({ title }) {
  const { isConnected } = useSocket();
  const toggleMobileNav = useUIStore((s) => s.toggleMobileNav);
  const { notifications, unreadCount, fetchNotifications, markAsRead, markAllAsRead } =
    useNotificationStore();
  const [openNotifications, setOpenNotifications] = useState(false);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between border-b border-[#2A374C] bg-[#0B1120]/90 backdrop-blur-md px-4 sm:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={toggleMobileNav}
          aria-label="Open menu"
          className="lg:hidden rounded-xl bg-[#151F30] border border-[#2A374C] p-2 text-[#F8FAFC] hover:bg-[#1E293B]"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="lg:hidden">
          <FoxLogo size={30} showText />
        </div>
        {title && <h1 className="hidden lg:block text-lg font-bold text-[#F8FAFC]">{title}</h1>}
      </div>

      <div className="flex items-center gap-3">
        <div
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium border ${
            isConnected
              ? 'border-[#22C55E]/30 bg-[#22C55E]/10 text-[#22C55E]'
              : 'border-[#F59E0B]/30 bg-[#F59E0B]/10 text-[#F59E0B]'
          }`}
        >
          {isConnected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
          <span className="hidden sm:inline">{isConnected ? 'Live' : 'Reconnecting'}</span>
        </div>

        {/* Notifications dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenNotifications((prev) => !prev)}
            aria-label="Notifications"
            className="relative rounded-xl bg-[#151F30] border border-[#2A374C] p-2 text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#1E293B] transition"
          >
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#F97316] px-1 text-[10px] font-bold text-white">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {openNotifications && (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={() => setOpenNotifications(false)}
              />
              <div className="absolute right-0 mt-2 w-80 sm:w-96 z-40 rounded-2xl bg-[#151F30] border border-[#2A374C] shadow-fox-card overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 border-b border-[#2A374C]">
                  <span className="text-sm font-bold text-[#F8FAFC]">Notifications</span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllAsRead}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#FB923C] hover:text-[#F97316]"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      Mark all read
                    </button>
                  )}
                </div>

                <div className="max-h-80 overflow-y-auto divide-y divide-[#2A374C]/60">
                  {notifications.length === 0 ? (
                    <div className="py-10 text-center text-xs text-[#94A3B8]">
                      No notifications yet.
                    </div>
                  ) : (
                    notifications.slice(0, 12).map((item) => {
                      const isRead = item.isRead || item.read;
                      return (
                        <button
                          key={item._id || item.id}
                          type="button"
                          onClick={() => markAsRead(item._id || item.id)}
                          className={`w-full text-left px-4 py-3 transition hover:bg-[#1E293B] ${
                            !isRead ? 'bg-[#F97316]/5' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-semibold text-[#F8FAFC]">
                              {item.title || 'FoxMeet Alert'}
                            </p>
                            {!isRead && (
                              <span className="mt-1 h-2 w-2 rounded-full bg-[#F97316] shrink-0" />
                            )}
                          </div>
                          {item.message && (
                            <p className="mt-0.5 text-xs text-[#94A3B8] line-clamp-2">
                              {item.message}
                            </p>
                          )}
                          <p className="mt-1 text-[10px] text-[#64748B]">
                            {formatRelativeDate(item.createdAt)}
                          </p>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export default TopBar;
