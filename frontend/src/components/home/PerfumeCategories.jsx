import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import SectionHeader from "../ui/SectionHeader";
import { perfumeCategories } from "../../data/homeData";

// Mobile: 2-column tiles (last one full width). Desktop: 5 tiles in one row.
export default function PerfumeCategories() {
  return (
    <section className="max-w-7xl w-full mx-auto px-4 lg:px-8 flex flex-col gap-4 lg:gap-6">
      <SectionHeader title="Perfumes" linkText="Explore all" to="/shop/perfumes" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5 lg:gap-4">
        {perfumeCategories.map((cat) => (
          <Link
            key={cat.slug}
            to={`/shop/perfumes/${cat.slug}`}
            className={`rounded-md bg-sand border border-stone/25 p-3 lg:p-4 flex items-center gap-3 lg:flex-col lg:text-center hover:border-diamond-teal transition-colors ${
              cat.wide ? "col-span-2 justify-between lg:col-span-1 lg:justify-start" : ""
            }`}
          >
            <div className="flex items-center gap-3 lg:flex-col lg:w-full">
              <img
                src={cat.image}
                alt={cat.name}
                className="w-12 h-12 lg:w-full lg:h-auto lg:aspect-square rounded-[8px] object-cover shrink-0"
              />
              <span className="font-headline text-headline-sm text-ink">{cat.name}</span>
            </div>
            {cat.wide && (
              <ArrowRight size={20} className="text-deep-teal-text rtl:rotate-180 lg:hidden" />
            )}
          </Link>
        ))}
      </div>
    </section>
  );
}
