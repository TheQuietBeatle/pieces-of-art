import { useEffect, useMemo, useState } from "react";
import SectionHeader from "../ui/SectionHeader";
import ProductCard from "../ui/ProductCard";
import { useProducts } from "../../hooks/useProducts";
import { useCategories } from "../../hooks/useCategories";
import { fetchRelated } from "../../api/products";
import { sampleProducts } from "../../data/productData";
import { relatedProducts } from "../../utils/related";

// Uses the backend's /related endpoint (ranked by tags). If it fails (backend off, or a
// sample product id), falls back to scoring the product list in the browser.
export default function RelatedProducts({ product }) {
  const [fromApi, setFromApi] = useState(null);
  const { products } = useProducts({ limit: 200 }, sampleProducts);
  const categories = useCategories();
  const groupOf = useMemo(() => Object.fromEntries(categories.map((c) => [c.slug, c.group])), [categories]);

  useEffect(() => {
    let cancelled = false;
    setFromApi(null);
    fetchRelated(product.id)
      .then((list) => {
        if (!cancelled) setFromApi(list);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [product.id]);

  const fallback = useMemo(() => relatedProducts(product, products, groupOf), [product, products, groupOf]);
  const list = fromApi?.length ? fromApi : fallback;
  if (!list.length) return null;

  return (
    <section className="flex flex-col gap-3 lg:gap-6">
      <SectionHeader title="You may also like" linkText="View all" to={`/shop/${product.category ?? ""}`} />
      <div className="-mx-4 px-4 flex gap-3 overflow-x-auto pb-2 snap-x no-scrollbar lg:mx-0 lg:px-0 lg:pb-0 lg:overflow-visible lg:grid lg:grid-cols-4 lg:gap-6 lg:items-stretch">
        {list.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </section>
  );
}
