import { create } from 'zustand';
import { notificationService } from '@/services/notificationService';

export const useNotificationStore = create((set) => ({
  notifications: [],
  unreadCount: 0,
  loading: false,

  fetchNotifications: async () => {
    set({ loading: true });
    try {
      const data = await notificationService.getNotifications();
      const list = Array.isArray(data) ? data : data?.notifications || data?.items || [];
      const unreadCount = list.filter((n) => !n.isRead && !n.read).length;
      set({ notifications: list, unreadCount, loading: false });
      return list;
    } catch {
      set({ loading: false });
      return [];
    }
  },

  addNotification: (notification) =>
    set((state) => {
      const list = [notification, ...state.notifications];
      return {
        notifications: list,
        unreadCount: list.filter((n) => !n.isRead && !n.read).length,
      };
    }),

  markAsRead: async (notificationId) => {
    set((state) => {
      const notifications = state.notifications.map((n) =>
        n._id === notificationId ? { ...n, isRead: true, read: true } : n
      );
      return {
        notifications,
        unreadCount: notifications.filter((n) => !n.isRead && !n.read).length,
      };
    });
    try {
      await notificationService.markAsRead(notificationId);
    } catch {
      // Ignore network failure on read marker
    }
  },

  markAllAsRead: async () => {
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, isRead: true, read: true })),
      unreadCount: 0,
    }));
    try {
      await notificationService.markAllAsRead();
    } catch {
      // Ignore network failure
    }
  },
}));
