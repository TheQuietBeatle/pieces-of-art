import { useEffect, useState } from "react";
import { fetchProduct } from "../api/products";
import { findSampleProduct } from "../data/productData";

// Loads one product from the API, falling back to placeholder data if the backend is off.
export function useProduct(id) {
  const [state, setState] = useState({ product: findSampleProduct(id), loading: true });

  useEffect(() => {
    let cancelled = false;
    setState({ product: findSampleProduct(id), loading: true });
    fetchProduct(id)
      .then((product) => !cancelled && setState({ product, loading: false }))
      .catch(() => !cancelled && setState((s) => ({ ...s, loading: false })));
    return () => {
      cancelled = true;
    };
  }, [id]);

  return state;
}
