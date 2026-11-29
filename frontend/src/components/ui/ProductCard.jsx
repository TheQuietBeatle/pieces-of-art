import { Heart } from "lucide-react";
import { useShopStore } from "../../store/useShopStore";
import { formatPrice } from "../../utils/formatPrice";

const swatchClass = {
  silver: "bg-silver-swatch",
  gold: "bg-gold-swatch",
};

// Mobile: fixed-width card in a horizontal scroller. Desktop: fills its grid cell.
export default function ProductCard({ product }) {
  const currency = useShopStore((s) => s.currency);
  const isSaved = useShopStore((s) => s.wishlist.includes(product.id));
  const toggleWishlist = useShopStore((s) => s.toggleWishlist);

  return (
    <article className="w-44 shrink-0 snap-start lg:w-auto lg:h-full rounded-md bg-pearl border border-stone/25 overflow-hidden flex flex-col hover:shadow-sm transition-shadow">
      <div className="relative aspect-square bg-sand overflow-hidden">
        <img src={product.image} alt={product.name} className="w-full h-full object-cover" />

        {product.badge && (
          <span className="absolute top-2 left-2 lg:top-3 lg:left-3 rounded-full bg-mist-teal text-deep-teal-text px-2 lg:px-2.5 py-0.5 font-label text-label-sm">
            {product.badge}
          </span>
        )}

        <button
          type="button"
          onClick={() => toggleWishlist(product.id)}
          aria-label={`${isSaved ? "Remove" : "Save"} ${product.name}`}
          aria-pressed={isSaved}
          className="absolute top-2 right-2 lg:top-3 lg:right-3 w-7 h-7 lg:w-8 lg:h-8 rounded-full bg-pearl/90 text-ink hover:text-deep-teal-text flex items-center justify-center"
        >
          <Heart className="size-4 lg:size-[18px]" fill={isSaved ? "currentColor" : "none"} />
        </button>
      </div>

      <div className="p-3 lg:p-4 flex flex-col gap-1 lg:gap-1.5 flex-1">
        <h3 className="font-headline text-headline-sm text-ink leading-tight lg:leading-snug">{product.name}</h3>
        <div className="flex items-center justify-between mt-auto pt-1 lg:pt-2">
          <span className="font-label text-label-lg text-ink tabular-nums">
            {formatPrice(product, currency)}
          </span>

          {product.variants ? (
            <div className="flex items-center gap-1 lg:gap-1.5">
              {product.variants.map((v) => (
                <span
                  key={v}
                  title={v}
                  className={`size-2.5 lg:size-3 rounded-full border border-stone/40 ${swatchClass[v]}`}
                />
              ))}
            </div>
          ) : (
            product.size && (
              <span className="font-label text-label-sm text-stone-text">{product.size}</span>
            )
          )}
        </div>
      </div>
    </article>
  );
}
