import { Link } from "react-router-dom";
import { Heart } from "lucide-react";
import Breadcrumb from "../components/product/Breadcrumb";
import ProductCard from "../components/ui/ProductCard";
import { useShopStore } from "../store/useShopStore";
import { useProductMap } from "../hooks/useProductMap";

export default function WishlistPage() {
  const wishlist = useShopStore((s) => s.wishlist);
  const { byId, loading } = useProductMap();
  const items = wishlist.map((id) => byId[id]).filter(Boolean);

  if (!wishlist.length || (!loading && !items.length)) {
    return (
      <div className="max-w-7xl w-full mx-auto px-4 lg:px-8 py-16 lg:py-24 flex flex-col items-center text-center gap-4">
        <Heart size={40} className="text-stone-text" />
        <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-ink">Your wishlist is empty</h1>
        <p className="font-body text-body-md text-stone-text">Tap the heart on any piece to save it for later.</p>
        <Link to="/shop" className="rounded-full bg-onyx text-on-onyx px-6 py-3 font-label text-label-lg hover:bg-ink">
          Browse the collection
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl w-full mx-auto px-4 lg:px-8 pt-4 lg:pt-10 pb-12 flex flex-col gap-4 lg:gap-8">
      <Breadcrumb items={[{ label: "Home", to: "/" }, { label: "Wishlist" }]} />
      <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-ink">
        Wishlist <span className="text-stone-text tabular-nums">({items.length})</span>
      </h1>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 lg:gap-6">
        {items.map((p) => (
          <ProductCard key={p.id} product={p} layout="grid" catalog />
        ))}
      </div>
    </div>
  );
}
