import { useEffect, useState } from "react";
import { useShopStore } from "../store/useShopStore";

const isFile = (v) => typeof File !== "undefined" && v instanceof File;

// Asks the backend for the real totals (offers, promo code, shipping).
// Returns null until it answers, or if the backend is off, so pages can fall back to a local sum.
export function useCartPricing() {
  const cart = useShopStore((s) => s.cart);
  const currency = useShopStore((s) => s.currency);
  const promoCode = useShopStore((s) => s.promoCode);
  const [pricing, setPricing] = useState(null);
  const [loading, setLoading] = useState(false);

  const items = cart.map((l) => ({
    product_id: l.id,
    variant: l.variant || null,
    qty: l.qty,
    // photos aren't uploaded yet; a placeholder tells the server the field is filled
    customization: Object.fromEntries(
      Object.entries(l.customization ?? {}).map(([k, v]) => [k, isFile(v) || typeof v === "object" ? "photo" : v])
    ),
  }));
  const key = JSON.stringify({ items, currency, promoCode });

  useEffect(() => {
    if (!cart.length) {
      setPricing(null);
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    const t = setTimeout(() => {
      const body = JSON.parse(key);
      fetch("/api/cart/price", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: body.items, currency: body.currency, promo_code: body.promoCode || null }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null)
        .then((data) => {
          if (cancelled) return;
          setPricing(data);
          setLoading(false);
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return { pricing, loading };
}
