// Small helpers for admin forms.
export const num = (v) => (v === "" || v == null ? null : Number(v));
export const str = (v) => (v == null ? "" : String(v));
// ISO date <-> <input type="datetime-local"> value
export const toLocalInput = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
export const fromLocalInput = (v) => (v ? new Date(v).toISOString() : null);
export const scopeText = (x, catName = {}) =>
  x.scope === "category"
    ? (x.categories ?? []).map((c) => catName[c] ?? c).join(", ") || "No categories"
    : x.scope === "products"
      ? `${(x.product_ids ?? []).length} products`
      : "Everything";
