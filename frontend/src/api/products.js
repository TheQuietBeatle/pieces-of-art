// Talks to the FastAPI backend. Vite proxies /api to http://localhost:8000 in dev.

// Backend fields (pic, name, desc, price, price_usd...) -> the shape the UI components use.
export function toCardProduct(p) {
  const variantCounts = (p.variants ?? []).map((v) => v.stock).filter((n) => n != null);
  const stockCount = variantCounts.length ? variantCounts.reduce((a, b) => a + b, 0) : (p.stock ?? null);
  return {
    id: p.id,
    name: p.name,
    nameAr: p.name_ar,
    subtitle: p.subtitle, // small line above the name
    subtitleAr: p.subtitle_ar,
    sku: p.sku,
    sections: p.sections || [], // [{ title, body, title_ar, body_ar }] accordion blocks set in admin
    desc: p.desc,
    descAr: p.desc_ar,
    image: p.pic,
    images: [p.pic, ...(p.pics || [])].filter(Boolean),
    priceEGP: p.price,
    priceUSD: p.price_usd,
    compareAtEGP: p.compare_at_price, // old price, show crossed out when set
    compareAtUSD: p.compare_at_price_usd,
    material: p.material,
    customizations: p.customizations || [], // [{ key, type: "text"|"image", label, required, max_length }]
    category: p.category,
    variants: p.variants?.length ? p.variants.map((v) => v.name) : undefined,
    variantStock: p.variants || [],
    size: p.size,
    badge: p.badge,
    stock: p.stock ?? null,
    stockCount,
    inStock: p.in_stock !== false && (stockCount === null || stockCount > 0),
    featured: p.featured,
    gender: p.gender, // optional; the shop page falls back to the men/women perfume categories
    createdAt: p.created_at,
    saleEndsAt: p.sale_ends_at, // the crossed-out price disappears after this
    tags: p.tags || [], // used by "You may also like"
    soldCount: p.sold_count, // for "Best Selling" sort (backend: count of units in orders)
  };
}

async function getJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} failed: ${res.status}`);
  return res.json();
}

// params: { category, group, featured, q, limit, skip }
export async function fetchProducts(params = {}) {
  const qs = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "")
  );
  const data = await getJSON(`/api/products${qs.size ? `?${qs}` : ""}`);
  return data.map(toCardProduct);
}

export async function fetchProduct(id) {
  return toCardProduct(await getJSON(`/api/products/${id}`));
}

export async function fetchCategories(group) {
  return getJSON(`/api/categories${group ? `?group=${group}` : ""}`);
}

// "You may also like": ranked by the backend (shared tags, category, gender, stock, sales).
export async function fetchRelated(id, limit = 4) {
  const data = await getJSON(`/api/products/${id}/related?limit=${limit}`);
  return data.map(toCardProduct);
}
