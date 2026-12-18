import { useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { DEFAULT_FILTERS, GROUP_NAMES, filterAndSort } from "../../utils/catalog";
import { addRecentSearch, matchedInArabic, matchesSearch, searchScore, searchUrl } from "../../utils/search";
import ProductCard from "../ui/ProductCard";
import SearchField from "./SearchField";
import { PopularChips } from "./SearchChips";

const PAGE_SIZE = 12;
const TYPES = ["all", "jewelry", "perfumes"];
const SORTS = [
  { value: "relevance", label: "Relevance" },
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price low–high" },
  { value: "price-desc", label: "Price high–low" },
];

// Thin line-drawn diamond for the empty state.
function DiamondMark() {
  return (
    <svg
      className="w-16 h-14 lg:w-20 lg:h-16 text-diamond-teal"
      viewBox="0 0 64 52"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.2"
      aria-hidden="true"
    >
      <polygon points="16,6 48,6 60,20 32,46 4,20" />
      <line x1="4" y1="20" x2="60" y2="20" />
      <polyline points="16,6 22,20 32,46 42,20 48,6" />
      <line x1="22" y1="20" x2="32" y2="6" />
      <line x1="42" y1="20" x2="32" y2="6" />
    </svg>
  );
}

// /shop?q=... and /shop/:cat?q=... : the results page, and the "nothing found" page.
// Matching is the same as before (utils/search: English + Arabic names and SKU).
export default function SearchResults({ q, cat, products, loading, categories }) {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const [term, setTerm] = useState(q);
  const [sort, setSort] = useState("relevance");
  const [shown, setShown] = useState(PAGE_SIZE);

  const groupOf = useMemo(() => Object.fromEntries(categories.map((c) => [c.slug, c.group])), [categories]);
  const catName = (slug) =>
    slug === "all" ? "All" : GROUP_NAMES[slug] ?? categories.find((c) => c.slug === slug)?.name ?? slug;

  const results = useMemo(() => {
    const hits = products.filter((p) => matchesSearch(q, p.name, p.nameAr, p.sku));
    if (sort !== "relevance") return filterAndSort(hits, { cat, filters: DEFAULT_FILTERS, sort, groupOf });
    // relevance: best name match first, newest first among equals (sort is stable)
    return filterAndSort(hits, { cat, filters: DEFAULT_FILTERS, sort: "newest", groupOf })
      .map((p) => ({ p, s: searchScore(q, p) }))
      .sort((a, b) => b.s - a.s)
      .map((x) => x.p);
  }, [products, q, cat, sort, groupOf]);

  // shown on the empty page: featured pieces first, then the newest, all in stock
  const youMayLike = useMemo(
    () =>
      filterAndSort(
        products.filter((p) => p.inStock !== false),
        { cat: "all", filters: DEFAULT_FILTERS, sort: "newest", groupOf }
      )
        .sort((a, b) => Number(!!b.featured) - Number(!!a.featured))
        .slice(0, 4),
    [products, groupOf]
  );

  const submit = (value) => {
    const v = value.trim();
    if (v) addRecentSearch(v);
    navigate(searchUrl(v, cat));
  };
  const clear = () => {
    setTerm("");
    inputRef.current?.focus();
  };

  const types = TYPES.includes(cat) ? TYPES : [...TYPES, cat];
  const empty = !loading && results.length === 0;
  const count = `${results.length} ${results.length === 1 ? "piece" : "pieces"}`;

  const field = (
    <SearchField
      ref={inputRef}
      value={term}
      onChange={setTerm}
      onSubmit={submit}
      onClear={clear}
      className={`lg:max-w-xl ${empty ? "lg:mx-auto" : ""}`}
    />
  );

  if (empty) {
    return (
      <div className="max-w-7xl w-full mx-auto px-4 lg:px-8 pt-5 lg:pt-10 flex flex-col gap-8 lg:gap-12">
        {field}

        <section className="py-4 lg:py-8 flex flex-col items-center text-center gap-3 lg:gap-4">
          <DiamondMark />
          <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-ink text-balance">
            Nothing found for “<bdi>{q}</bdi>”
          </h1>
          <p className="font-body text-body-md lg:text-body-lg text-stone-text max-w-md text-pretty">
            {cat === "all"
              ? "Check the spelling or try a simpler word, like ‘ring’ or ‘oud’."
              : `Nothing in ${catName(cat)} matches. Try searching all pieces, or a simpler word.`}
          </p>
          {cat !== "all" && (
            <button
              type="button"
              onClick={() => navigate(searchUrl(q))}
              className="font-label text-label-lg text-deep-teal-text underline underline-offset-4"
            >
              Search all pieces
            </button>
          )}
        </section>

        <section className="flex flex-col items-center gap-4 border-t border-stone/25 pt-6 lg:pt-8">
          <h2 className="font-headline text-headline-sm lg:text-headline-md text-ink">Popular</h2>
          <PopularChips center />
        </section>

        {youMayLike.length > 0 && (
          <section className="flex flex-col gap-4 lg:gap-6 border-t border-stone/25 pt-6 lg:pt-8">
            <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-ink">You may like</h2>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-6 items-stretch">
              {youMayLike.map((p) => (
                <ProductCard key={p.id} product={p} layout="grid" />
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  const sortSelect = (
    <select
      value={sort}
      onChange={(e) => {
        setSort(e.target.value);
        setShown(PAGE_SIZE);
      }}
      aria-label="Sort results"
      className="w-32 lg:w-auto min-w-0 rounded-full bg-white border border-stone/40 pl-3 lg:pl-4 pr-7 lg:pr-8 py-1 lg:py-1.5 font-label text-label-md text-ink outline-none focus:border-diamond-teal focus:ring-1 focus:ring-diamond-teal"
    >
      {SORTS.map((s) => (
        <option key={s.value} value={s.value}>
          {s.label}
        </option>
      ))}
    </select>
  );

  return (
    <div className="max-w-7xl w-full mx-auto px-4 lg:px-8 pt-5 lg:pt-10 flex flex-col gap-5 lg:gap-8">
      {field}

      <div className="flex flex-col gap-0 lg:gap-5 lg:border-b lg:border-stone/25 lg:pb-5">
        <div className="flex items-baseline justify-between gap-3 lg:justify-start lg:items-center lg:gap-4">
          <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-ink text-balance">
            Results for “<bdi>{q}</bdi>”
          </h1>
          <span className="font-body text-body-sm lg:text-body-md text-stone-text tabular-nums shrink-0">
            {loading && !products.length ? "" : count}
          </span>
        </div>

        <div className="mt-5 lg:mt-0 flex items-center justify-between gap-3 lg:gap-4 border-y border-stone/25 py-2.5 lg:border-0 lg:py-0">
          <div className="min-w-0 flex items-center gap-1.5 lg:gap-2.5 overflow-x-auto no-scrollbar">
            {types.map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={t === cat}
                onClick={() => navigate(searchUrl(q, t))}
                className={`shrink-0 rounded-full border px-3 lg:px-4 py-1 lg:py-1.5 font-label text-label-md transition-colors ${
                  t === cat
                    ? "bg-mist-teal border-diamond-teal text-deep-teal-text"
                    : "bg-pearl border-stone/40 text-ink hover:border-diamond-teal"
                }`}
              >
                {catName(t)}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden lg:inline font-body text-body-md text-stone-text">Sort</span>
            {sortSelect}
          </div>
        </div>
      </div>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-6 items-stretch">
        {results.slice(0, shown).map((p) => (
          <ProductCard key={p.id} product={p} layout="grid" showArabic={matchedInArabic(q, p)} />
        ))}
      </section>

      {results.length > shown && (
        <div className="flex justify-center pt-2 lg:pt-4">
          <button
            type="button"
            onClick={() => setShown((n) => n + PAGE_SIZE)}
            className="inline-flex items-center justify-center rounded-full border border-onyx bg-pearl text-onyx px-8 lg:px-10 py-2.5 lg:py-3 font-label text-label-lg hover:bg-sand transition-colors"
          >
            Load more
          </button>
        </div>
      )}
    </div>
  );
}
