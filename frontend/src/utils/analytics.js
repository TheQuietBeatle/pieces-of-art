// Google Analytics 4. Off unless VITE_GA_MEASUREMENT_ID is set when the site is built.
// Only product, price and order-number data is sent: never customer details, and never
// what someone typed or uploaded for a custom piece (names, plate numbers, photos).
//
// Page views come from GA itself: the first one from `config`, later ones from the web stream's
// "Page changes based on browser history events" setting (on by default). Don't send page_view
// from here as well, or every page would count twice.
import { unitPrice } from "./cartTotals";

const GA_ID = (import.meta.env.VITE_GA_MEASUREMENT_ID ?? "").trim();
const onAdmin = () => /^\/admin(\/|$)/.test(window.location.pathname);

// Countries where analytics cookies need consent first. There's no cookie banner,
// so visitors from here are measured without cookies.
const CONSENT_REGIONS = [
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT",
  "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE", "IS", "LI", "NO", "GB", "CH",
];

function gtag() {
  // gtag.js only understands the `arguments` object here, not a plain array
  window.dataLayer.push(arguments);
}

let started = false;

// Loads the tag once, on the first shop page. Returns false when nothing should be tracked.
export function startAnalytics() {
  if (!GA_ID || onAdmin()) return false;
  if (started) return true;
  started = true;

  // GA checks this flag before every hit. Reading the address each time keeps the admin out
  // even when it's opened from the shop without a page reload.
  Object.defineProperty(window, `ga-disable-${GA_ID}`, { get: onAdmin });

  window.dataLayer = window.dataLayer || [];
  const noAds = { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" };
  gtag("consent", "default", { ...noAds, analytics_storage: "granted" });
  gtag("consent", "default", { ...noAds, analytics_storage: "denied", region: CONSENT_REGIONS });
  gtag("js", new Date());
  gtag("config", GA_ID, { allow_google_signals: false, allow_ad_personalization_signals: false });

  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`;
  document.head.appendChild(script);
  return true;
}

// lines: [{ product, id, variant, qty, customization }]
function send(event, lines, currency, extra = {}) {
  // Analytics must never break the shop, least of all right after an order went through.
  try {
    if (!startAnalytics()) return;
    let total = 0;
    const items = lines.map(({ product, id, variant, qty = 1, customization }) => {
      const price = unitPrice(product, currency, customization);
      total += (price ?? 0) * qty;
      return {
        item_id: product?.id ?? id,
        item_name: product?.name,
        item_category: product?.category,
        item_variant: variant || undefined,
        price: price ?? undefined,
        quantity: qty,
      };
    });
    gtag("event", event, { currency, value: Math.round(total * 100) / 100, items, ...extra });
  } catch (e) {
    console.warn("Analytics event not sent", e);
  }
}

const withProducts = (cart, byId) => cart.map((line) => ({ ...line, product: byId[line.id] }));

export const trackViewItem = (product, currency) => send("view_item", [{ product }], currency);
export const trackAddToCart = (line, currency) => send("add_to_cart", [line], currency);
export const trackRemoveFromCart = (line, currency) => send("remove_from_cart", [line], currency);
export const trackViewCart = (cart, byId, currency) => send("view_cart", withProducts(cart, byId), currency);
export const trackBeginCheckout = (cart, byId, currency) => send("begin_checkout", withProducts(cart, byId), currency);

// order: the backend's answer, so the value is what the shop really charged (after offers and codes).
// Shipping is left out of `value`, as GA expects.
export const trackPurchase = (order, cart, byId, coupon) =>
  send("purchase", withProducts(cart, byId), order.currency, {
    transaction_id: String(order.number ?? order.id),
    value: Math.round((order.subtotal - order.discount) * 100) / 100,
    shipping: order.shipping ?? undefined,
    coupon: coupon || undefined,
  });
