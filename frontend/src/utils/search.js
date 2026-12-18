// Product name search that works for English and Arabic.
// Arabic is matched loosely: harakat are ignored, أ/إ/آ = ا, ة = ه, ى = ي.

const HARAKAT = /[\u064B-\u0652\u0670\u0640]/g; // tashkeel + tatweel

export function normalize(text) {
  return String(text ?? "")
    .toLowerCase()
    .replace(HARAKAT, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/\s+/g, " ")
    .trim();
}

// true when every word of `query` appears somewhere in the given fields
export function matchesSearch(query, ...fields) {
  const words = normalize(query).split(" ").filter(Boolean);
  if (!words.length) return true;
  const hay = normalize(fields.filter(Boolean).join(" "));
  return words.every((w) => hay.includes(w));
}

// Higher = better match, for the "Relevance" sort. Names that start with the term win.
export function searchScore(query, product) {
  const q = normalize(query);
  if (!q) return 0;
  const names = [product.name, product.nameAr].filter(Boolean).map(normalize);
  if (names.some((n) => n === q)) return 4;
  if (names.some((n) => n.startsWith(q))) return 3;
  if (names.some((n) => n.split(" ").some((w) => w.startsWith(q)))) return 2;
  if (names.some((n) => n.includes(q))) return 1;
  return 0;
}

// Splits `text` around the first plain (case-insensitive) hit of `query`, for bolding.
export function highlightParts(text, query) {
  const t = String(text ?? "");
  const q = String(query ?? "").trim();
  const i = q ? t.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i === -1) return [t, "", ""];
  return [t.slice(0, i), t.slice(i, i + q.length), t.slice(i + q.length)];
}

// true when the term hits the Arabic name but not the English one (show the Arabic line then)
export const matchedInArabic = (query, product) =>
  !!product.nameAr && matchesSearch(query, product.nameAr) && !matchesSearch(query, product.name);

// Shortcuts shown under "Popular": each opens its category.
export const POPULAR_SEARCHES = [
  { label: "Bracelets", to: "/shop/bracelets" },
  { label: "Necklaces", to: "/shop/necklaces" },
  { label: "Rings", to: "/shop/rings" },
  { label: "Earrings", to: "/shop/earrings" },
  { label: "Men's perfume", to: "/shop/perfumes/men" },
  { label: "Women's perfume", to: "/shop/perfumes/women" },
  { label: "Perfume sets", to: "/shop/perfumes/perfume-sets" },
];

// Recent searches live in this browser only (localStorage), newest first.
const RECENT_KEY = "poa.recentSearches";
const RECENT_MAX = 6;

export function getRecentSearches() {
  try {
    const list = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(list) ? list.filter((s) => typeof s === "string").slice(0, RECENT_MAX) : [];
  } catch {
    return [];
  }
}

function saveRecent(list) {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, RECENT_MAX)));
  } catch {
    /* private mode or storage full: recent searches just won't stick */
  }
  return list.slice(0, RECENT_MAX);
}

export function addRecentSearch(term) {
  const t = String(term ?? "").trim();
  if (!t) return getRecentSearches();
  const key = normalize(t);
  return saveRecent([t, ...getRecentSearches().filter((s) => normalize(s) !== key)]);
}

export const removeRecentSearch = (term) => saveRecent(getRecentSearches().filter((s) => s !== term));

// URL of the results page for a term, kept inside a category when one is given.
export function searchUrl(term, cat = "all") {
  const q = String(term ?? "").trim();
  const base = !cat || cat === "all" ? "/shop" : `/shop/${cat}`;
  return q ? `${base}?q=${encodeURIComponent(q)}` : base;
}
