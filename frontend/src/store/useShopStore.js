import { create } from "zustand";

// Placeholder client-side store. Later the cart/wishlist will sync with the FastAPI backend.
export const useShopStore = create((set) => ({
  currency: "EGP", // "EGP" | "USD" (backend geo-IP will decide later)
  wishlist: [], // product ids
  cart: [], // { id, variant, qty, customization } e.g. customization: { name_on_necklace: "Mariam" }

  setCurrency: (currency) => set({ currency }),

  toggleWishlist: (id) =>
    set((state) => ({
      wishlist: state.wishlist.includes(id)
        ? state.wishlist.filter((x) => x !== id)
        : [...state.wishlist, id],
    })),

  addToCart: (id, variant = null, qty = 1, customization = null) =>
    set((state) => {
      // Same product with a different name/photo is a separate cart line.
      const sameCustom = (a) => JSON.stringify(a ?? null) === JSON.stringify(customization ?? null);
      const existing = state.cart.find(
        (i) => i.id === id && i.variant === variant && sameCustom(i.customization)
      );
      if (existing) {
        return {
          cart: state.cart.map((i) =>
            i === existing ? { ...i, qty: i.qty + qty } : i
          ),
        };
      }
      return { cart: [...state.cart, { id, variant, qty, customization }] };
    }),
}));
