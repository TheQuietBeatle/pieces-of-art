import SectionHeader from "../ui/SectionHeader";
import ProductCard from "../ui/ProductCard";
import { newArrivals } from "../../data/homeData";
import { useProducts } from "../../hooks/useProducts";

// Mobile: horizontal swipe row. Desktop: 4-column grid.
export default function NewArrivals() {
  // Featured products from the backend; placeholder cards if the API is off.
  const { products } = useProducts({ featured: true, limit: 8 }, newArrivals);

  return (
    <section className="max-w-7xl w-full mx-auto px-4 lg:px-8 flex flex-col gap-4 lg:gap-6">
      <SectionHeader title="New arrivals" linkText="See all" to="/shop/new" />
      <div className="-mx-4 px-4 flex gap-3 overflow-x-auto pb-2 snap-x no-scrollbar lg:mx-0 lg:px-0 lg:pb-0 lg:overflow-visible lg:grid lg:grid-cols-4 lg:gap-6 lg:items-stretch">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  );
}
