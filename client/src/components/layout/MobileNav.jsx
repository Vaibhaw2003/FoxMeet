import { NavLink } from 'react-router-dom';
import { Calendar, Home, MessageSquare, Phone, Video } from 'lucide-react';

const MOBILE_ITEMS = [
  { to: '/dashboard', label: 'Home', icon: Home },
  { to: '/chats', label: 'Chats', icon: MessageSquare },
  { to: '/calls', label: 'Calls', icon: Phone },
  { to: '/meetings', label: 'Meet', icon: Video },
  { to: '/scheduled', label: 'Schedule', icon: Calendar },
];

export function MobileNav() {
  return (
    <nav className="lg:hidden sticky bottom-0 z-20 flex items-center justify-around border-t border-[#2A374C] bg-[#151F30]/95 backdrop-blur-md px-2 py-2">
      {MOBILE_ITEMS.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) =>
            `flex flex-col items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-medium transition ${
              isActive ? 'text-[#F97316]' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`
          }
        >
          <Icon className="h-5 w-5" />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

export default MobileNav;
