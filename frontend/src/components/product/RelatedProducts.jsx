import SectionHeader from "../ui/SectionHeader";
import ProductCard from "../ui/ProductCard";
import { useProducts } from "../../hooks/useProducts";
import { newArrivals } from "../../data/homeData";

export default function RelatedProducts({ category, excludeId }) {
  const { products } = useProducts({ category, limit: 5 }, newArrivals);
  const list = products.filter((p) => p.id !== excludeId).slice(0, 4);
  if (!list.length) return null;

  return (
    <section className="flex flex-col gap-3 lg:gap-6">
      <SectionHeader title="You may also like" linkText="View all" to={`/shop/${category ?? ""}`} />
      <div className="-mx-4 px-4 flex gap-3 overflow-x-auto pb-2 snap-x no-scrollbar lg:mx-0 lg:px-0 lg:pb-0 lg:overflow-visible lg:grid lg:grid-cols-4 lg:gap-6 lg:items-stretch">
        {list.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </section>
  );
}
