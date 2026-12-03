import { useEffect, useState } from "react";

// Active offers (for "Buy 2 get 1" badges). Fetched once per page load and shared.
let cache = null;
let pending = null;

export function useOffers() {
  const [offers, setOffers] = useState(cache ?? []);
  useEffect(() => {
    if (cache) return undefined;
    let alive = true;
    pending ??= fetch("/api/offers")
      .then((r) => (r.ok ? r.json() : []))
      .catch(() => [])
      .then((list) => (cache = Array.isArray(list) ? list : []));
    pending.then((list) => {
      if (alive) setOffers(list);
    });
    return () => {
      alive = false;
    };
  }, []);
  return offers;
}

export function offerFor(product, offers) {
  return offers.find(
    (o) =>
      !(o.exclude_categories ?? []).includes(product.category) &&
      !(o.exclude_product_ids ?? []).includes(product.id) &&
      (o.scope === "all" ||
      (o.scope === "category" && (o.categories ?? []).includes(product.category)) ||
      (o.scope === "products" && (o.product_ids ?? []).includes(product.id)))
  );
}

export const offerBadge = (o) =>
  o.badge || (o.kind === "percent_off" ? `${o.percent}% off` : `Buy ${o.buy_qty} get ${o.free_qty}`);
