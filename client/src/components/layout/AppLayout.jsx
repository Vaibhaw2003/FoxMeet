import { Outlet, useLocation } from 'react-router-dom';
import { CallProvider } from '@/context/CallContext';
import Sidebar from './Sidebar';
import TopBar from './TopBar';
import MobileNav from './MobileNav';
import CallOverlay from '@/components/calls/CallOverlay';

const PAGE_TITLES = {
  '/dashboard': 'Dashboard',
  '/chats': 'Chats',
  '/contacts': 'Contacts',
  '/calls': 'Call History',
  '/meetings': 'Meetings',
  '/scheduled': 'Scheduled Meetings',
  '/settings': 'Profile & Settings',
  '/admin': 'Admin Dashboard',
};

export function AppLayout() {
  const { pathname } = useLocation();
  const title =
    Object.entries(PAGE_TITLES).find(([route]) => pathname.startsWith(route))?.[1] || 'FoxMeet';

  return (
    <CallProvider>
      <div className="flex h-screen w-full overflow-hidden bg-[#0B1120] text-[#F8FAFC]">
        <Sidebar />
        <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
          <TopBar title={title} />
          <main className="flex-1 overflow-y-auto">
            <Outlet />
          </main>
          <MobileNav />
        </div>
        <CallOverlay />
      </div>
    </CallProvider>
  );
}

export default AppLayout;
