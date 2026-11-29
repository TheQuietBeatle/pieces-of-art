// Checkout: upload customer photos, then place a cash-on-delivery order.

async function readError(res) {
  try {
    const body = await res.json();
    if (typeof body.detail === "string") return body.detail;
    if (Array.isArray(body.detail)) return body.detail.map((d) => d.msg).join(", ");
  } catch {
    /* not json */
  }
  return `Something went wrong (${res.status}). Please try again.`;
}

export async function uploadPhoto(file) {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch("/api/uploads", { method: "POST", body: form });
  if (!res.ok) throw new Error(await readError(res));
  return (await res.json()).url;
}

// order: { customer, items, currency, payment, promo_code } -> { id, number, total, currency }
export async function placeOrder(order) {
  let res;
  try {
    res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(order),
    });
  } catch {
    throw new Error("We couldn't reach the shop. Check your connection and try again.");
  }
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}
