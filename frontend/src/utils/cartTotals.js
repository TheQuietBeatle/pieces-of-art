// Totals in the visitor's currency. USD prices are set by hand per product, so a line
// with no price in that currency is left out of the total and listed instead.
// Paid add-ons: a customization field with extra_price costs more only when the customer fills it.
const filled = (v) => v != null && v !== "" && !(typeof v === "string" && !v.trim());

export function extrasFor(product, customization, currency) {
  let sum = 0;
  for (const f of product?.customizations ?? []) {
    const extra = currency === "USD" ? f.extra_price_usd : f.extra_price;
    if (extra && filled(customization?.[f.key])) sum += Number(extra);
  }
  return sum;
}

export function unitPrice(product, currency, customization = null) {
  if (!product) return null;
  const base = currency === "USD" ? product.priceUSD ?? null : product.priceEGP ?? null;
  return base == null ? null : base + extrasFor(product, customization, currency);
}

export function cartTotals(cart, byId, currency) {
  let subtotal = 0;
  let count = 0;
  const unpriced = [];
  for (const line of cart) {
    const p = byId[line.id];
    count += line.qty;
    const price = unitPrice(p, currency, line.customization);
    if (price == null) unpriced.push(line);
    else subtotal += price * line.qty;
  }
  return { subtotal, count, unpriced };
}

export const money = (amount, currency) => `${currency} ${Number(amount).toLocaleString("en-US")}`;
