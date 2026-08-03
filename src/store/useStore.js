import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const useStore = create(
  persist(
    (set) => ({
      currentBookId: null,
      theme: 'light',
      fontSize: 100,
      setCurrentBook: (id) => set({ currentBookId: id }),
      setTheme: (theme) => set({ theme }),
      setFontSize: (fontSize) => set({ fontSize }),
    }),
    {
      name: 'easy-reader-settings',
      partialize: (s) => ({ theme: s.theme, fontSize: s.fontSize }),
    }
  )
);
