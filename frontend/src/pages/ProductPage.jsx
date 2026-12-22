import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import NotFoundPage from "./NotFoundPage";
import { Heart, Check } from "lucide-react";
import { useProduct } from "../hooks/useProduct";
import { useShopStore } from "../store/useShopStore";
import { formatPrice, formatCompareAt } from "../utils/formatPrice";
import { extrasFor } from "../utils/cartTotals";
import { trackAddToCart, trackViewItem } from "../utils/analytics";
import { useTrackOnce } from "../hooks/useTrackOnce";
import { categoryNames, shippingText } from "../data/productData";
import Breadcrumb from "../components/product/Breadcrumb";
import ProductGallery from "../components/product/ProductGallery";
import OptionChips from "../components/product/OptionChips";
import CustomizationFields from "../components/product/CustomizationFields";
import QuantitySelector from "../components/product/QuantitySelector";
import ProductDetails from "../components/product/ProductDetails";
import RelatedProducts from "../components/product/RelatedProducts";

export default function ProductPage() {
  const { id } = useParams();
  const { product, loading } = useProduct(id);

  if (!product) {
    if (loading)
      return (
        <div className="max-w-7xl w-full mx-auto px-4 lg:px-8 py-16 text-center">
          <p className="font-headline text-headline-md text-ink">Loading…</p>
        </div>
      );
    // unknown or deleted piece: the full-screen 404 page, covering the shop header and footer
    return (
      <div className="fixed inset-0 z-[60] overflow-y-auto bg-pearl">
        <NotFoundPage />
      </div>
    );
  }

  // key resets the form state when you move to another product
  return <ProductView key={product.id} product={product} />;
}

function ProductView({ product }) {
  const currency = useShopStore((s) => s.currency);
  const isSaved = useShopStore((s) => s.wishlist.includes(product.id));
  const toggleWishlist = useShopStore((s) => s.toggleWishlist);
  const addToCart = useShopStore((s) => s.addToCart);

  const [qty, setQty] = useState(1);
  const [variant, setVariant] = useState(product.variants?.[0] ?? null);
  const [custom, setCustom] = useState({});
  const [showErrors, setShowErrors] = useState(false);
  const [added, setAdded] = useState(false);
  const [photo, setPhoto] = useState(0);
  useTrackOnce(true, () => trackViewItem(product, currency));

  const images = product.images?.length ? product.images : [product.image];

  // Which photo belongs to a variant: the variant's own pic from the backend,
  // otherwise a photo whose file name contains the variant name (e.g. "...-silver.jpg").
  const photoFor = (v) => {
    const own = product.variantStock?.find((x) => x.name?.toLowerCase() === v)?.pic;
    const byPic = own ? images.indexOf(own) : -1;
    if (byPic >= 0) return byPic;
    return images.findIndex((src) => src.toLowerCase().includes(v));
  };
  const hasTrackedVariant = product.variantStock?.some((x) => x.stock != null);
  const stockFor = (v) => {
    const match = product.variantStock?.find((x) => x.name?.toLowerCase() === v);
    if (match?.stock != null) return match.stock;
    return hasTrackedVariant ? null : product.stock;
  };
  const availableStock = stockFor(variant);
  const chooseVariant = (v) => {
    setVariant(v);
    const nextStock = stockFor(v);
    if (nextStock != null && nextStock > 0) setQty((q) => Math.min(q, nextStock));
    const i = photoFor(v);
    if (i >= 0) setPhoto(i);
  };
  const price = formatPrice(product, currency);
  const compareAt = formatCompareAt(product, currency);
  // a USD-only price is enough for visitors who see USD
  const hasPrice = product.priceEGP != null || (currency === "USD" && product.priceUSD != null);
  const isOutOfStock = product.inStock === false || availableStock === 0;
  const canBuy = hasPrice && !isOutOfStock;

  // "Save EGP 50" when there's an old price
  const useUSD = currency === "USD" && product.priceUSD != null;
  const now = useUSD ? product.priceUSD : product.priceEGP;
  const was = useUSD ? product.compareAtUSD : product.compareAtEGP;
  const saleEnd = product.saleEndsAt
    ? new Date(product.saleEndsAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
    : null;
  const saving =
    compareAt && was > now
      ? `Save ${useUSD ? "USD" : "EGP"} ${(was - now).toLocaleString("en-US")}${saleEnd ? ` · until ${saleEnd}` : ""}`
      : null;

  const subtitle = [product.subtitle, product.material && !product.subtitle?.includes(product.material) ? product.material : null]
    .filter(Boolean)
    .join(" · ");

  const missingRequired = (product.customizations ?? []).some((f) => {
    const v = custom[f.key];
    return f.required && (f.type === "image" ? !v : !String(v ?? "").trim());
  });

  // add-ons the customer picked (e.g. text on the back) are added to the button price
  const extra = extrasFor(product, custom, useUSD ? "USD" : "EGP");
  const addPrice = extra && now != null ? `${useUSD ? "USD" : "EGP"} ${(now + extra).toLocaleString("en-US")}` : price;

  const handleAdd = () => {
    if (missingRequired) return setShowErrors(true);
    const customization = Object.keys(custom).length ? custom : null;
    addToCart(product.id, variant, qty, customization);
    trackAddToCart({ product, variant, qty, customization }, currency);
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  };

  const addLabel = !hasPrice
    ? "Price on request"
    : isOutOfStock
      ? "Out of stock"
      : added
        ? "Added to cart"
        : `Add to cart · ${addPrice}`;

  const addBtn =
    "items-center justify-center gap-2 rounded-full bg-onyx text-on-onyx px-6 lg:px-7 py-3 font-label text-label-lg tabular-nums transition-colors duration-150 ease-state-change hover:bg-ink disabled:bg-stone disabled:cursor-not-allowed";

  const category = product.category;

  return (
    <div className="max-w-7xl w-full mx-auto px-4 lg:px-8 pt-4 lg:pt-10 flex flex-col gap-6 lg:gap-14">
      <Breadcrumb
        items={[
          { label: "Home", to: "/" },
          ...(category ? [{ label: categoryNames[category] ?? category, to: `/shop/${category}` }] : []),
          { label: product.name },
        ]}
      />

      <section className="flex flex-col gap-6 lg:grid lg:grid-cols-12 lg:gap-12 lg:items-start">
        <div className="lg:col-span-6">
          <ProductGallery
            images={images}
            name={product.name}
            badge={product.badge}
            active={photo}
            onChange={setPhoto}
          />
        </div>

        <div className="lg:col-span-6 flex flex-col gap-4 lg:gap-6">
          <div className="flex flex-col gap-1.5 lg:gap-2">
            {subtitle && <span className="font-label text-label-md text-deep-teal-text">{subtitle}</span>}
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-ink text-balance">
              {product.name}
            </h1>
          </div>

          <div className="flex items-center gap-3 lg:gap-4 flex-wrap">
            <span className="font-headline text-headline-md lg:text-headline-lg text-ink tabular-nums">{price}</span>
            {compareAt && (
              <span className="font-body text-body-md lg:text-body-lg text-stone-text line-through tabular-nums">
                {compareAt}
              </span>
            )}
            {saving && (
              <span className="rounded-full bg-mist-teal lg:border lg:border-diamond-teal/40 text-deep-teal-text px-2.5 lg:px-3 py-0.5 lg:py-1 font-label text-label-sm lg:text-label-md">
                {saving}
              </span>
            )}
          </div>

          {product.desc && (
            <p className="font-body text-body-md lg:text-body-lg text-ink/90 max-w-prose text-pretty">{product.desc}</p>
          )}

          <OptionChips
            variants={product.variants}
            selected={variant}
            onSelect={chooseVariant}
            material={product.material}
          />

          <CustomizationFields
            fields={product.customizations}
            values={custom}
            onChange={(key, value) => setCustom((c) => ({ ...c, [key]: value }))}
            showErrors={showErrors}
          />

          {availableStock != null && (
            <p className={`font-label text-label-md tabular-nums ${availableStock <= 2 ? "text-error" : "text-deep-teal-text"}`}>
              {availableStock === 0
                ? "Out of stock"
                : availableStock <= 2
                  ? `Only ${availableStock} left in stock`
                  : `${availableStock} in stock`}
            </p>
          )}

          {/* quantity + actions */}
          <div className="flex items-center justify-between gap-3 lg:justify-start lg:gap-4 pt-1 lg:pt-2">
            <div className="flex items-center gap-3">
              <span className="font-label text-label-md text-ink lg:sr-only">Quantity</span>
              <QuantitySelector value={qty} onChange={setQty} max={availableStock > 0 ? availableStock : undefined} />
            </div>

            <button type="button" onClick={handleAdd} disabled={!canBuy} className={`hidden lg:inline-flex flex-1 ${addBtn}`}>
              {added && <Check size={18} />}
              {addLabel}
            </button>

            <button
              type="button"
              onClick={() => toggleWishlist(product.id)}
              aria-pressed={isSaved}
              className="inline-flex items-center justify-center gap-1.5 lg:gap-2 rounded-full border border-onyx bg-pearl text-onyx px-4 py-2 lg:px-5 lg:py-3 font-label text-label-md lg:text-label-lg hover:bg-sand transition-colors"
            >
              <Heart size={18} fill={isSaved ? "currentColor" : "none"} />
              {isSaved ? "Saved" : "Wishlist"}
            </button>
          </div>

          <ProductDetails
            sections={
              product.sections?.length
                ? product.sections // set per product in the admin editor
                : [
                    { title: "Description", body: product.details ?? product.desc },
                    { title: "Materials & care", body: product.care },
                    { title: "Shipping & returns", body: shippingText },
                  ]
            }
          />
        </div>
      </section>

      <RelatedProducts product={product} />

      {/* mobile sticky add-to-cart bar + spacer so it doesn't cover the footer */}
      <div className="h-16 lg:hidden" aria-hidden="true" />
      <div className="fixed bottom-0 inset-x-0 z-30 bg-pearl border-t border-stone/30 px-4 py-3 lg:hidden">
        <button type="button" onClick={handleAdd} disabled={!canBuy} className={`flex w-full ${addBtn}`}>
          {added && <Check size={18} />}
          {addLabel}
        </button>
      </div>
    </div>
  );
}
