import { Link } from "react-router-dom";
import { ShoppingBag } from "lucide-react";
import Breadcrumb from "../components/product/Breadcrumb";
import CartLine from "../components/cart/CartLine";
import { useShopStore } from "../store/useShopStore";
import { useProductMap } from "../hooks/useProductMap";
import { cartTotals } from "../utils/cartTotals";
import { useCartPricing } from "../hooks/useCartPricing";
import { useTrackOnce } from "../hooks/useTrackOnce";
import { trackViewCart } from "../utils/analytics";
import PriceSummary, { PromoField, PromoMessage } from "../components/cart/PriceSummary";

export default function CartPage() {
  const cart = useShopStore((s) => s.cart);
  const currency = useShopStore((s) => s.currency);
  const { byId, loading } = useProductMap();
  const { pricing } = useCartPricing();
  useTrackOnce(!loading && cart.length > 0, () => trackViewCart(cart, byId, currency));

  const { subtotal, count, unpriced } = cartTotals(cart, byId, currency);

  if (!cart.length) {
    return (
      <div className="max-w-7xl w-full mx-auto px-4 lg:px-8 py-16 lg:py-24 flex flex-col items-center text-center gap-4">
        <ShoppingBag size={40} className="text-stone-text" />
        <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-ink">Your bag is empty</h1>
        <p className="font-body text-body-md text-stone-text">Find something you love and it will wait for you here.</p>
        <Link to="/shop" className="rounded-full bg-onyx text-on-onyx px-6 py-3 font-label text-label-lg hover:bg-ink">
          Continue shopping
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl w-full mx-auto px-4 lg:px-8 pt-4 lg:pt-10 pb-12 flex flex-col gap-4 lg:gap-8">
      <Breadcrumb items={[{ label: "Home", to: "/" }, { label: "Shopping bag" }]} />
      <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-ink">
        Shopping bag <span className="text-stone-text tabular-nums">({count})</span>
      </h1>

      <div className="flex flex-col gap-8 lg:grid lg:grid-cols-12 lg:gap-12 lg:items-start">
        <ul className="lg:col-span-8 border-t border-stone/25">
          {cart.map((line) => (
            <CartLine key={line.key} line={line} product={byId[line.id]} />
          ))}
        </ul>

        <aside className="lg:col-span-4 lg:sticky lg:top-24 rounded-md bg-pearl border border-stone/25 p-4 lg:p-6 flex flex-col gap-4">
          <h2 className="font-headline text-headline-sm text-ink">Order summary</h2>

          <PromoField />
          <PromoMessage pricing={pricing} />

          <PriceSummary
            pricing={pricing}
            fallback={subtotal}
            currency={currency}
            unpricedNote={
              unpriced.length > 0 && (
                <p className="rounded-md bg-mist-teal text-deep-teal-text px-3 py-2 font-body text-body-sm">
                  {unpriced.length === 1 ? "1 item has" : `${unpriced.length} items have`} no price yet
                  {currency === "USD" ? " in USD" : ""}. We'll confirm the price with you on WhatsApp after you order.
                </p>
              )
            }
          />

          <Link
            to="/checkout"
            className="flex items-center justify-center rounded-full bg-onyx text-on-onyx px-6 py-3 font-label text-label-lg hover:bg-ink"
          >
            Checkout
          </Link>
          <Link to="/shop" className="text-center font-label text-label-md text-deep-teal-text hover:underline">
            Continue shopping
          </Link>
        </aside>
      </div>
    </div>
  );
}
