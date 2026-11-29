import { useEffect, useState } from "react";
import { fetchProducts } from "../api/products";

// Loads products from the API. While loading, or if the backend is off,
// it returns `fallback` so the page never shows empty.
export function useProducts(params = {}, fallback = []) {
  const key = JSON.stringify(params);
  const [state, setState] = useState({ products: fallback, loading: true, error: null });

  useEffect(() => {
    let cancelled = false;
    fetchProducts(JSON.parse(key))
      .then((products) => !cancelled && setState({ products, loading: false, error: null }))
      .catch((error) => {
        console.warn("Products API not reachable, showing placeholder data.", error);
        if (!cancelled) setState((s) => ({ ...s, loading: false, error }));
      });
    return () => {
      cancelled = true;
    };
  }, [key]);

  return state;
}
