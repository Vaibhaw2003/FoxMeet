import { create } from 'zustand';
import { STORAGE_KEYS } from '@/config/constants';
import { storage } from '@/utils/storage';

const initialTheme = storage.get(STORAGE_KEYS.THEME, 'dark');

function applyThemeClass(theme) {
  const root = document.documentElement;
  root.classList.remove('dark', 'theme-midnight', 'theme-oled');
  root.classList.add('dark');
  if (theme === 'midnight') root.classList.add('theme-midnight');
  if (theme === 'oled') root.classList.add('theme-oled');
}

if (typeof document !== 'undefined') {
  applyThemeClass(initialTheme);
}

export const useUIStore = create((set) => ({
  theme: initialTheme,
  isMobileNavOpen: false,
  isSidebarCollapsed: false,

  setTheme: (theme) => {
    storage.set(STORAGE_KEYS.THEME, theme);
    applyThemeClass(theme);
    set({ theme });
  },

  setMobileNavOpen: (isOpen) => set({ isMobileNavOpen: isOpen }),
  toggleMobileNav: () => set((s) => ({ isMobileNavOpen: !s.isMobileNavOpen })),
  toggleSidebarCollapsed: () => set((s) => ({ isSidebarCollapsed: !s.isSidebarCollapsed })),
}));
