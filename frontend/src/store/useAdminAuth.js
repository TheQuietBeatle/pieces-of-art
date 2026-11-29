import { create } from "zustand";
import { persist } from "zustand/middleware";

// Admin JWT, kept in this browser only.
export const useAdminAuth = create(
  persist(
    (set) => ({
      token: null,
      login: (token) => set({ token }),
      logout: () => set({ token: null }),
    }),
    { name: "pieces-of-art-admin" }
  )
);
