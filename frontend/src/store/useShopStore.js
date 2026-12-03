import { create } from "zustand";
import { persist } from "zustand/middleware";

const newKey = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

// Photos picked for a customization are File objects. They can't be saved in the browser,
// so the saved copy keeps only the file name (the live tab keeps the real file).
const storable = (customization) =>
  customization &&
  Object.fromEntries(
    Object.entries(customization).map(([k, v]) =>
      typeof File !== "undefined" && v instanceof File ? [k, { fileName: v.name }] : [k, v]
    )
  );

// Cart + wishlist live in the browser (localStorage), so they survive a refresh.
export const useShopStore = create(
  persist(
    (set) => ({
      currency: "EGP", // "EGP" | "USD" (backend geo-IP will decide later)
      wishlist: [], // product ids
      cart: [], // { key, id, variant, qty, customization }

      promoCode: "", // shared by bag and checkout
      setCurrency: (currency) => set({ currency }),
      setPromoCode: (promoCode) => set({ promoCode: promoCode.trim().toUpperCase() }),

      toggleWishlist: (id) =>
        set((state) => ({
          wishlist: state.wishlist.includes(id)
            ? state.wishlist.filter((x) => x !== id)
            : [...state.wishlist, id],
        })),
      removeFromWishlist: (id) => set((state) => ({ wishlist: state.wishlist.filter((x) => x !== id) })),

      addToCart: (id, variant = null, qty = 1, customization = null) =>
        set((state) => {
          // Same product with a different name/photo is a separate cart line.
          const sameCustom = (a) => JSON.stringify(a ?? null) === JSON.stringify(customization ?? null);
          const existing = state.cart.find(
            (i) => i.id === id && i.variant === variant && sameCustom(i.customization)
          );
          if (existing) {
            return { cart: state.cart.map((i) => (i === existing ? { ...i, qty: i.qty + qty } : i)) };
          }
          return { cart: [...state.cart, { key: newKey(), id, variant, qty, customization }] };
        }),
      setQty: (key, qty) =>
        set((state) => ({ cart: state.cart.map((i) => (i.key === key ? { ...i, qty: Math.max(1, qty) } : i)) })),
      removeFromCart: (key) => set((state) => ({ cart: state.cart.filter((i) => i.key !== key) })),
      clearCart: () => set({ cart: [], promoCode: "" }),
    }),
    {
      name: "pieces-of-art-shop",
      version: 1,
      partialize: (s) => ({
        currency: s.currency,
        promoCode: s.promoCode,
        wishlist: s.wishlist,
        cart: s.cart.map((i) => ({ ...i, customization: storable(i.customization) })),
      }),
      // lines saved before cart keys existed
      merge: (saved, current) => ({
        ...current,
        ...saved,
        cart: (saved?.cart ?? []).map((i) => (i.key ? i : { ...i, key: newKey() })),
      }),
    }
  )
);
