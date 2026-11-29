import { Link } from "react-router-dom";
import SectionHeader from "../ui/SectionHeader";
import { jewelryCategories } from "../../data/homeData";

export default function JewelryCategories() {
  return (
    <section className="max-w-7xl w-full mx-auto px-4 lg:px-8 flex flex-col gap-4 lg:gap-6">
      <SectionHeader title="Shop Jewelry" linkText="View all" to="/shop/jewelry" />
      <div className="grid grid-cols-4 gap-2.5 lg:gap-6">
        {jewelryCategories.map((cat) => (
          <Link
            key={cat.slug}
            to={`/shop/${cat.slug}`}
            className="group flex flex-col items-center gap-2 lg:gap-3 text-center"
          >
            {/* arch-shaped frame */}
            <div className="w-full aspect-[4/5] rounded-t-full rounded-b-md bg-sand overflow-hidden border border-stone/25 group-hover:border-diamond-teal transition-colors">
              <img src={cat.image} alt={cat.name} className="w-full h-full object-cover" />
            </div>
            <span className="font-label text-label-md lg:font-headline lg:text-headline-sm text-ink group-hover:text-deep-teal-text transition-colors">
              {cat.name}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
