// Totals in the visitor's currency. USD prices are set by hand per product, so a line
// with no price in that currency is left out of the total and listed instead.
export function unitPrice(product, currency) {
  if (!product) return null;
  return currency === "USD" ? product.priceUSD ?? null : product.priceEGP ?? null;
}

export function cartTotals(cart, byId, currency) {
  let subtotal = 0;
  let count = 0;
  const unpriced = [];
  for (const line of cart) {
    const p = byId[line.id];
    count += line.qty;
    const price = unitPrice(p, currency);
    if (price == null) unpriced.push(line);
    else subtotal += price * line.qty;
  }
  return { subtotal, count, unpriced };
}

export const money = (amount, currency) => `${currency} ${Number(amount).toLocaleString("en-US")}`;
