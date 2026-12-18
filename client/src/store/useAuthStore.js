import { create } from 'zustand';
import { STORAGE_KEYS } from '@/config/constants';
import { storage } from '@/utils/storage';
import { authService } from '@/services/authService';
import { registerUnauthorizedHandler } from '@/services/api';
import socketService from '@/services/socketService';
import { getApiErrorMessage } from '@/utils/errorHandler';

const savedUser = storage.get(STORAGE_KEYS.USER, null);
const savedToken = storage.getToken();

export const useAuthStore = create((set, get) => {
  const clearSession = () => {
    storage.clearAuth();
    socketService.disconnect();
    set({
      user: null,
      isAuthenticated: false,
      isBootstrapping: false,
      error: null,
    });
  };

  registerUnauthorizedHandler(() => {
    clearSession();
  });

  return {
    user: savedUser,
    isAuthenticated: Boolean(savedToken && savedUser),
    isBootstrapping: Boolean(savedToken),
    isLoading: false,
    error: null,

    setUser: (user) => {
      if (user) {
        storage.set(STORAGE_KEYS.USER, user);
      } else {
        storage.remove(STORAGE_KEYS.USER);
      }
      set({ user, isAuthenticated: Boolean(user && storage.getToken()) });
    },

    bootstrapAuth: async () => {
      const token = storage.getToken();
      if (!token) {
        set({ isBootstrapping: false, isAuthenticated: false, user: null });
        return null;
      }

      set({ isBootstrapping: true, error: null });
      try {
        const data = await authService.getMe();
        const user = data?.user || data;
        storage.set(STORAGE_KEYS.USER, user);
        set({ user, isAuthenticated: true, isBootstrapping: false });
        return user;
      } catch (err) {
        storage.clearAuth();
        set({
          user: null,
          isAuthenticated: false,
          isBootstrapping: false,
          error: getApiErrorMessage(err, 'Session expired. Please sign in again.'),
        });
        return null;
      }
    },

    login: async (credentials) => {
      set({ isLoading: true, error: null });
      try {
        const data = await authService.login(credentials);
        const accessToken = data?.accessToken || data?.token;
        const refreshToken = data?.refreshToken;
        const user = data?.user;

        if (!accessToken || !user) {
          throw new Error('Invalid authentication response from server.');
        }

        storage.setTokens(accessToken, refreshToken);
        storage.set(STORAGE_KEYS.USER, user);
        set({
          user,
          isAuthenticated: true,
          isLoading: false,
          isBootstrapping: false,
          error: null,
        });
        return data;
      } catch (err) {
        const message = getApiErrorMessage(err, 'Login failed. Check your credentials.');
        set({ isLoading: false, error: message });
        throw new Error(message);
      }
    },

    register: async (formData) => {
      set({ isLoading: true, error: null });
      try {
        const data = await authService.register(formData);
        const accessToken = data?.accessToken || data?.token;
        const refreshToken = data?.refreshToken;
        const user = data?.user;

        if (accessToken && user) {
          storage.setTokens(accessToken, refreshToken);
          storage.set(STORAGE_KEYS.USER, user);
          set({
            user,
            isAuthenticated: true,
            isLoading: false,
            error: null,
          });
        } else {
          set({ isLoading: false, error: null });
        }
        return data;
      } catch (err) {
        const message = getApiErrorMessage(err, 'Registration failed.');
        set({ isLoading: false, error: message });
        throw new Error(message);
      }
    },

    logout: async () => {
      const refreshToken = localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
      try {
        if (storage.getToken()) {
          await authService.logout(refreshToken);
        }
      } catch {
        // Proceed with local cleanup even if backend logout request fails
      } finally {
        clearSession();
      }
    },

    clearError: () => set({ error: null }),
  };
});
