// Prices are stored separately per currency (USD is NOT converted from EGP).
// If a product has no USD price yet, it falls back to showing EGP.
// A product with no price at all shows "Price on request".
export function formatAmount(product, currency = "EGP", field = "price") {
  const egp = field === "compareAt" ? product.compareAtEGP : product.priceEGP;
  const usd = field === "compareAt" ? product.compareAtUSD : product.priceUSD;
  const useUSD = currency === "USD" && usd != null;
  const amount = useUSD ? usd : egp;
  if (amount == null) return "";
  return `${useUSD ? "USD" : "EGP"} ${Number(amount).toLocaleString("en-US")}`;
}

export function formatPrice(product, currency = "EGP") {
  return formatAmount(product, currency) || "Price on request";
}

// Old price to show crossed out next to an offer price, or "" when there is none.
export function formatCompareAt(product, currency = "EGP") {
  return formatAmount(product, currency, "compareAt");
}
