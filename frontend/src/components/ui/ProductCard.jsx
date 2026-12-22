import { useState } from "react";
import { Link } from "react-router-dom";
import { Heart, ShoppingBag, Check } from "lucide-react";
import { useShopStore } from "../../store/useShopStore";
import { formatPrice, formatCompareAt } from "../../utils/formatPrice";
import { genderOf } from "../../utils/catalog";
import { trackAddToCart } from "../../utils/analytics";
import { useOffers, offerFor, offerBadge } from "../../hooks/useOffers";

const swatchClass = {
  silver: "bg-silver-swatch",
  gold: "bg-gold-swatch",
};

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// layout="scroller": fixed width on mobile for horizontal rows (home page).
// layout="grid": fills its grid cell (products page). `catalog` adds the material line + Add button.
// `showArabic` adds the Arabic name under the English one (search results matched in Arabic).
export default function ProductCard({ product, layout = "scroller", catalog = false, showArabic = false }) {
  const currency = useShopStore((s) => s.currency);
  const isSaved = useShopStore((s) => s.wishlist.includes(product.id));
  const toggleWishlist = useShopStore((s) => s.toggleWishlist);
  const addToCart = useShopStore((s) => s.addToCart);
  const [added, setAdded] = useState(false);
  const offers = useOffers();
  const offer = offerFor(product, offers);
  const badge = product.badge || (offer && offerBadge(offer));

  const compareAt = formatCompareAt(product, currency);
  const to = `/product/${product.id}`;
  const soldOut = product.inStock === false;
  const needsChoice = product.customizations?.length > 0 || product.variants?.length > 1;
  const canQuickAdd = catalog && !soldOut && product.priceEGP != null;

  const meta = [product.material, genderOf(product) && cap(genderOf(product)), product.size]
    .filter(Boolean)
    .join(" · ");

  const quickAdd = () => {
    addToCart(product.id, product.variants?.[0] ?? null, 1, null);
    trackAddToCart({ product, variant: product.variants?.[0] }, currency);
    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  };

  const width = layout === "grid" ? "w-auto h-full" : "w-44 shrink-0 snap-start lg:w-auto lg:h-full";

  return (
    <article
      className={`group ${width} rounded-md bg-pearl border border-stone/25 overflow-hidden flex flex-col hover:shadow-sm transition-shadow`}
    >
      <div className="relative aspect-square bg-sand overflow-hidden">
        <Link to={to} tabIndex={-1} aria-hidden="true">
          <img
            src={product.image}
            alt=""
            loading="lazy"
            className={`w-full h-full object-contain transition-transform duration-300 group-hover:scale-[1.03] ${
              soldOut ? "opacity-55" : ""
            }`}
          />
        </Link>

        {soldOut ? (
          <span className="absolute top-2 left-2 lg:top-3 lg:left-3 rounded-full bg-error text-on-error px-2 lg:px-2.5 py-0.5 font-label text-label-sm">
            Sold out
          </span>
        ) : (
          badge && (
            <span className="absolute top-2 left-2 lg:top-3 lg:left-3 rounded-full bg-mist-teal text-deep-teal-text px-2 lg:px-2.5 py-0.5 font-label text-label-sm">
              {badge}
            </span>
          )
        )}

        <button
          type="button"
          onClick={() => toggleWishlist(product.id)}
          aria-label={`${isSaved ? "Remove" : "Save"} ${product.name}`}
          aria-pressed={isSaved}
          className={`absolute top-2 right-2 lg:top-3 lg:right-3 w-7 h-7 lg:w-8 lg:h-8 rounded-full bg-pearl/90 flex items-center justify-center hover:text-deep-teal-text ${
            isSaved ? "text-deep-teal-text" : "text-ink"
          }`}
        >
          <Heart className="size-4 lg:size-[18px]" fill={isSaved ? "currentColor" : "none"} />
        </button>
      </div>

      <div className="p-3 lg:p-4 flex flex-col gap-1 lg:gap-1.5 flex-1">
        {catalog && meta && <span className="font-body text-body-sm text-stone-text">{meta}</span>}
        <h3
          className={`font-headline text-headline-sm leading-tight lg:leading-snug ${soldOut ? "text-stone-text" : "text-ink"}`}
        >
          <Link to={to} className="hover:text-deep-teal-text transition-colors">
            {product.name}
          </Link>
        </h3>
        {showArabic && product.nameAr && (
          <p dir="rtl" lang="ar" className="font-body text-body-sm text-stone-text">
            {product.nameAr}
          </p>
        )}
        <div className="flex items-center justify-between gap-2 mt-auto pt-1 lg:pt-2">
          <span className="flex items-baseline gap-1.5 flex-wrap">
            <span
              className={`tabular-nums ${
                soldOut ? "font-body text-body-md text-stone-text" : "font-label text-label-lg text-ink"
              }`}
            >
              {formatPrice(product, currency)}
            </span>
            {compareAt && !soldOut && (
              <span className="font-body text-body-sm text-stone-text line-through tabular-nums">{compareAt}</span>
            )}
          </span>

          {catalog ? (
            canQuickAdd &&
            (needsChoice ? (
              <Link
                to={to}
                className="shrink-0 rounded-full border border-onyx text-onyx px-3 py-1 font-label text-label-sm hover:bg-sand"
              >
                Choose
              </Link>
            ) : (
              <button
                type="button"
                onClick={quickAdd}
                aria-label={`Add ${product.name} to cart`}
                className="shrink-0 size-7 lg:size-auto lg:px-3 lg:py-1 rounded-full bg-onyx text-on-onyx flex items-center justify-center gap-1 font-label text-label-sm hover:bg-ink"
              >
                {added ? <Check size={15} /> : <ShoppingBag size={15} className="lg:hidden" />}
                <span className="hidden lg:inline">{added ? "Added" : "Add"}</span>
              </button>
            ))
          ) : product.variants ? (
            <div className="flex items-center gap-1 lg:gap-1.5 shrink-0">
              {product.variants.map((v) => (
                <span
                  key={v}
                  title={v}
                  className={`size-2.5 lg:size-3 rounded-full border border-stone/40 ${swatchClass[v] ?? "bg-sand"}`}
                />
              ))}
            </div>
          ) : (
            product.size && (
              <span className="font-label text-label-sm text-stone-text shrink-0">{product.size}</span>
            )
          )}
        </div>
      </div>
    </article>
  );
}
