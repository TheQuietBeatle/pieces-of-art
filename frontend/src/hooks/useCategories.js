import { useEffect, useState } from "react";
import { fetchCategories } from "../api/products";
import { FALLBACK_CATEGORIES } from "../utils/catalog";

export function useCategories() {
  const [categories, setCategories] = useState(FALLBACK_CATEGORIES);
  useEffect(() => {
    let cancelled = false;
    fetchCategories()
      .then((c) => !cancelled && Array.isArray(c) && c.length && setCategories(c))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  return categories;
}
