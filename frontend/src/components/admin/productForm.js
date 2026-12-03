// Backend product <-> admin edit form. Used by pages/admin/AdminProductEdit.jsx.

export const EMPTY_PRODUCT = {
  name: "", name_ar: "", subtitle: "", subtitle_ar: "", sku: "",
  desc: "", desc_ar: "",
  price: "", price_usd: "", compare_at_price: "", compare_at_price_usd: "", sale_ends_at: "",
  category: "", gender: "", material: "", size: "", badge: "",
  pic: "", pics: [], tags: "",
  variants: [], customizations: [], sections: [], related_ids: [],
  in_stock: true, stock: "", featured: false, is_active: true,
};

const str = (v) => (v == null ? "" : String(v));
export const pidOf = (p) => p?.id ?? p?._id;

export function toForm(p) {
  if (!p) return structuredClone(EMPTY_PRODUCT);
  return {
    ...structuredClone(EMPTY_PRODUCT),
    ...Object.fromEntries(Object.keys(EMPTY_PRODUCT).map((k) => [k, p[k] ?? EMPTY_PRODUCT[k]])),
    price: str(p.price),
    price_usd: str(p.price_usd),
    compare_at_price: str(p.compare_at_price),
    compare_at_price_usd: str(p.compare_at_price_usd),
    sale_ends_at: p.sale_ends_at ? String(p.sale_ends_at).slice(0, 10) : "",
    pics: [...(p.pics ?? [])],
    tags: (p.tags ?? []).join(", "),
    variants: (p.variants ?? []).map((v) => ({ name: v.name ?? "", stock: str(v.stock), pic: v.pic ?? "" })),
    customizations: (p.customizations ?? []).map((c) => ({ ...c })),
    sections: (p.sections ?? []).map((s) => ({ title: s.title ?? "", body: s.body ?? "", title_ar: s.title_ar ?? "", body_ar: s.body_ar ?? "" })),
    related_ids: [...(p.related_ids ?? [])],
    stock: str(p.stock),
  };
}

const num = (v) => (v === "" || v == null ? null : Number(v));
const orNull = (v) => (typeof v === "string" ? v.trim() || null : v ?? null);
const slug = (s) => s.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");

export function toBody(f) {
  return {
    name: f.name.trim(),
    name_ar: orNull(f.name_ar),
    subtitle: orNull(f.subtitle),
    subtitle_ar: orNull(f.subtitle_ar),
    sku: orNull(f.sku),
    desc: f.desc.trim(),
    desc_ar: orNull(f.desc_ar),
    price: num(f.price),
    price_usd: num(f.price_usd),
    compare_at_price: num(f.compare_at_price),
    compare_at_price_usd: num(f.compare_at_price_usd),
    sale_ends_at: f.sale_ends_at || null,
    category: f.category,
    gender: f.gender || null,
    material: orNull(f.material),
    size: orNull(f.size),
    badge: orNull(f.badge),
    pic: f.pic.trim(),
    pics: f.pics.map((s) => s.trim()).filter(Boolean),
    tags: f.tags.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean),
    variants: f.variants
      .filter((v) => v.name.trim())
      .map((v) => ({ name: v.name.trim().toLowerCase(), stock: num(v.stock), pic: v.pic.trim() || null })),
    customizations: f.customizations
      .filter((c) => c.label?.trim())
      .map((c) => ({
        ...c,
        key: c.key || slug(c.label),
        label: c.label.trim(),
        extra_price: num(c.extra_price),
        extra_price_usd: num(c.extra_price_usd),
      })),
    sections: f.sections
      .filter((s) => s.title.trim() || s.body.trim())
      .map((s) => ({ title: s.title.trim(), body: s.body.trim(), title_ar: orNull(s.title_ar), body_ar: orNull(s.body_ar) })),
    related_ids: f.related_ids,
    in_stock: f.in_stock,
    stock: num(f.stock),
    featured: f.featured,
    is_active: f.is_active,
  };
}

export function missingFor(f) {
  if (!f.name.trim()) return "a name";
  if (!f.category) return "a category";
  if (!f.pic.trim()) return "a main photo";
  return null;
}

// Swatch colour for a finish chip, from its name.
export function swatchFor(name = "") {
  const n = name.toLowerCase();
  if (n.includes("rose")) return "#D8A39A";
  if (n.includes("gold")) return "var(--color-gold-swatch)";
  if (n.includes("silver")) return "var(--color-silver-swatch)";
  if (n.includes("black")) return "#1C1B1A";
  if (n.includes("white") || n.includes("pearl")) return "#FAF8F5";
  return "var(--color-stone)";
}
