import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { useAuthStore } from '@/store/useAuthStore';
import { SocketProvider } from '@/context/SocketContext';
import { AdminRoute, GuestRoute, ProtectedRoute } from '@/components/common/ProtectedRoute';
import AppLayout from '@/components/layout/AppLayout';

// Auth Pages
import LoginPage from '@/pages/auth/LoginPage';
import RegisterPage from '@/pages/auth/RegisterPage';
import ForgotPasswordPage from '@/pages/auth/ForgotPasswordPage';
import ResetPasswordPage from '@/pages/auth/ResetPasswordPage';
import VerifyEmailPage from '@/pages/auth/VerifyEmailPage';

// Core App Pages
import DashboardPage from '@/pages/dashboard/DashboardPage';
import AdminDashboardPage from '@/pages/dashboard/AdminDashboardPage';
import ChatsPage from '@/pages/chat/ChatsPage';
import ContactsPage from '@/pages/chat/ContactsPage';
import CallHistoryPage from '@/pages/calls/CallHistoryPage';
import MeetingsPage from '@/pages/meetings/MeetingsPage';
import ScheduledMeetingsPage from '@/pages/meetings/ScheduledMeetingsPage';
import MeetingRoomPage from '@/pages/meetings/MeetingRoomPage';
import SettingsPage from '@/pages/settings/SettingsPage';

export function App() {
  const bootstrapAuth = useAuthStore((s) => s.bootstrapAuth);

  useEffect(() => {
    bootstrapAuth();
  }, [bootstrapAuth]);

  return (
    <BrowserRouter>
      <SocketProvider>
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 3500,
            style: {
              background: '#1E293B',
              color: '#F8FAFC',
              border: '1px solid #2A374C',
              borderRadius: '14px',
              fontSize: '13px',
            },
          }}
        />

        <Routes>
          {/* Public Guest Auth Routes */}
          <Route element={<GuestRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
          </Route>

          {/* Email verification works regardless of auth state */}
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/verify-email/:token" element={<VerifyEmailPage />} />

          {/* Authenticated App Routes */}
          <Route element={<ProtectedRoute />}>
            {/* Fullscreen meeting room outside sidebar layout */}
            <Route path="/meetings/:meetingCode" element={<MeetingRoomPage />} />

            {/* Standard Dashboard Shell */}
            <Route element={<AppLayout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/chats" element={<ChatsPage />} />
              <Route path="/chats/:conversationId" element={<ChatsPage />} />
              <Route path="/contacts" element={<ContactsPage />} />
              <Route path="/calls" element={<CallHistoryPage />} />
              <Route path="/meetings" element={<MeetingsPage />} />
              <Route path="/scheduled" element={<ScheduledMeetingsPage />} />
              <Route path="/settings" element={<SettingsPage />} />

              {/* Admin Protected Route */}
              <Route element={<AdminRoute />}>
                <Route path="/admin" element={<AdminDashboardPage />} />
              </Route>
            </Route>
          </Route>

          {/* Default Redirects */}
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </SocketProvider>
    </BrowserRouter>
  );
}

export default App;
