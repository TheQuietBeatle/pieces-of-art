import { useMemo } from "react";
import { useProducts } from "./useProducts";
import { sampleProducts } from "../data/productData";

// id -> product, for pages that only store ids (cart, wishlist).
export function useProductMap() {
  const { products, loading } = useProducts({ limit: 200 }, sampleProducts);
  const byId = useMemo(() => {
    const map = Object.fromEntries(sampleProducts.map((p) => [p.id, p]));
    for (const p of products) map[p.id] = p;
    return map;
  }, [products]);
  return { byId, loading };
}
