import { NavLink, useNavigate } from 'react-router-dom';
import {
  Calendar,
  Home,
  LogOut,
  MessageSquare,
  Phone,
  Settings,
  Shield,
  Users,
  Video,
  X,
} from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { useChatStore } from '@/store/useChatStore';
import { useUIStore } from '@/store/useUIStore';
import FoxLogo from '@/components/common/FoxLogo';
import Avatar from '@/components/common/Avatar';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Home', icon: Home },
  { to: '/chats', label: 'Chats', icon: MessageSquare, hasBadge: true },
  { to: '/contacts', label: 'Contacts', icon: Users },
  { to: '/calls', label: 'Calls', icon: Phone },
  { to: '/meetings', label: 'Meetings', icon: Video },
  { to: '/scheduled', label: 'Scheduled', icon: Calendar },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function Sidebar() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const conversations = useChatStore((s) => s.conversations);
  const isMobileNavOpen = useUIStore((s) => s.isMobileNavOpen);
  const setMobileNavOpen = useUIStore((s) => s.setMobileNavOpen);
  const navigate = useNavigate();

  const totalUnread = conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0);

  const handleLogout = async () => {
    await logout();
    setMobileNavOpen(false);
    navigate('/login');
  };

  const navContent = (
    <div className="flex h-full flex-col justify-between bg-[#151F30] border-r border-[#2A374C] w-64 px-3 py-5">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-2">
          <FoxLogo size={36} showText showTagline />
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close navigation menu"
            className="lg:hidden rounded-lg p-1.5 text-[#94A3B8] hover:bg-[#1E293B] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* User badge */}
        <NavLink
          to="/settings"
          onClick={() => setMobileNavOpen(false)}
          className="flex items-center gap-3 rounded-2xl bg-[#1E293B]/80 border border-[#2A374C] p-3 hover:border-[#F97316]/50 transition"
        >
          <Avatar src={user?.avatar} name={user?.fullName || user?.username} size="md" online />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-[#F8FAFC]">
              {user?.fullName || 'FoxMeet User'}
            </p>
            <p className="truncate text-xs text-[#94A3B8]">@{user?.username || 'member'}</p>
          </div>
        </NavLink>

        {/* Primary nav */}
        <nav className="space-y-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon, hasBadge }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setMobileNavOpen(false)}
              className={({ isActive }) =>
                `group flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-150 ${
                  isActive
                    ? 'bg-[#F97316] text-white shadow-fox-glow'
                    : 'text-[#94A3B8] hover:bg-[#1E293B] hover:text-[#F8FAFC]'
                }`
              }
            >
              <span className="flex items-center gap-3">
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
              </span>
              {hasBadge && totalUnread > 0 && (
                <span className="rounded-full bg-[#0B1120]/40 px-2 py-0.5 text-[11px] font-bold text-white">
                  {totalUnread > 99 ? '99+' : totalUnread}
                </span>
              )}
            </NavLink>
          ))}

          {user?.role === 'admin' && (
            <NavLink
              to="/admin"
              onClick={() => setMobileNavOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-150 ${
                  isActive
                    ? 'bg-[#F97316] text-white shadow-fox-glow'
                    : 'text-[#FB923C] hover:bg-[#1E293B]'
                }`
              }
            >
              <Shield className="h-4 w-4 shrink-0" />
              <span>Admin Panel</span>
            </NavLink>
          )}
        </nav>
      </div>

      {/* Logout button */}
      <button
        type="button"
        onClick={handleLogout}
        className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#94A3B8] hover:bg-[#EF4444]/10 hover:text-[#EF4444] transition-colors"
      >
        <LogOut className="h-4 w-4" />
        <span>Logout</span>
      </button>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:block shrink-0 h-full">{navContent}</aside>

      {/* Mobile slide-over drawer */}
      {isMobileNavOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden bg-[#0B1120]/75 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileNavOpen(false);
          }}
        >
          {navContent}
        </div>
      )}
    </>
  );
}

export default Sidebar;
