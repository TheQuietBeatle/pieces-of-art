// Filtering + sorting for the products page (done in the browser; the catalog is small).

export const FALLBACK_CATEGORIES = [
  { slug: "bracelets", name: "Bracelets", group: "jewelry" },
  { slug: "necklaces", name: "Necklaces", group: "jewelry" },
  { slug: "rings", name: "Rings", group: "jewelry" },
  { slug: "earrings", name: "Earrings", group: "jewelry" },
  { slug: "men", name: "Men", group: "perfumes" },
  { slug: "women", name: "Women", group: "perfumes" },
  { slug: "mini-travel", name: "Mini & Travel", group: "perfumes" },
  { slug: "perfume-sets", name: "Perfume Sets", group: "perfumes" },
  { slug: "accessories-sets", name: "Accessories Sets", group: "perfumes" },
  { slug: "custom-name-necklaces", name: "Name Necklaces", group: "custom" },
  { slug: "custom-keychains", name: "Photo Keychains", group: "custom" },
];

export const GROUP_NAMES = { jewelry: "Jewelry", perfumes: "Perfumes", custom: "Customized" };

export const PRICE_RANGES = [
  { value: "all", label: "Any price" },
  { value: "under-500", label: "Under EGP 500", test: (p) => p < 500 },
  { value: "500-1000", label: "EGP 500 – 1,000", test: (p) => p >= 500 && p <= 1000 },
  { value: "over-1000", label: "EGP 1,000+", test: (p) => p > 1000 },
];

export const SORTS = [
  { value: "newest", label: "Latest / Newest" },
  { value: "best-selling", label: "Best Selling" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
];

export const DEFAULT_FILTERS = { gender: "all", material: "all", price: "all", inStock: false };

export function genderOf(product) {
  if (product.gender) return product.gender.toLowerCase();
  if (product.category === "men" || product.category === "women") return product.category;
  return null;
}

// "all" | a category slug | a group name ("jewelry", "perfumes", "custom")
export function matchesCategory(product, cat, groupOf) {
  if (!cat || cat === "all" || cat === "new") return true;
  return product.category === cat || groupOf[product.category] === cat;
}

export function filterAndSort(products, { cat, filters, sort, groupOf }) {
  const range = PRICE_RANGES.find((r) => r.value === filters.price);
  const list = products.filter((p) => {
    if (!matchesCategory(p, cat, groupOf)) return false;
    if (filters.gender !== "all" && genderOf(p) !== filters.gender) return false;
    if (filters.material !== "all" && p.material !== filters.material) return false;
    if (range?.test && (p.priceEGP == null || !range.test(p.priceEGP))) return false;
    if (filters.inStock && p.inStock === false) return false;
    return true;
  });

  const price = (p) => p.priceEGP ?? Infinity; // "price on request" goes last
  const time = (p) => (p.createdAt ? Date.parse(p.createdAt) : 0);
  const sorters = {
    newest: (a, b) => time(b) - time(a),
    // uses sold_count from the backend when it exists, otherwise featured products first
    "best-selling": (a, b) =>
      (b.soldCount ?? 0) - (a.soldCount ?? 0) ||
      Number(!!b.featured) - Number(!!a.featured) ||
      time(b) - time(a),
    "price-asc": (a, b) => price(a) - price(b),
    "price-desc": (a, b) => (b.priceEGP ?? -1) - (a.priceEGP ?? -1),
  };
  return [...list].sort(sorters[sort] ?? sorters.newest);
}

export const countActive = (f) =>
  (f.gender !== "all") + (f.material !== "all") + (f.price !== "all") + (f.inStock ? 1 : 0);
