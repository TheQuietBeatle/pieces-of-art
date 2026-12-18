import { useMemo, useState, useCallback } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { SlidersHorizontal, X } from "lucide-react";
import { useProducts } from "../hooks/useProducts";
import { useCategories } from "../hooks/useCategories";
import { sampleProducts } from "../data/productData";
import {
  DEFAULT_FILTERS,
  GROUP_NAMES,
  SORTS,
  countActive,
  filterAndSort,
  genderOf,
} from "../utils/catalog";
import { matchesSearch } from "../utils/search";
import Breadcrumb from "../components/product/Breadcrumb";
import ProductCard from "../components/ui/ProductCard";
import Chip from "../components/shop/Chip";
import FilterPanel from "../components/shop/FilterPanel";
import FilterSheet from "../components/shop/FilterSheet";

const PAGE_SIZE = 12;
const TOP_CHIPS = ["all", "bracelets", "necklaces", "rings", "earrings", "perfumes", "custom"];

// Routes: /shop, /shop/:cat, /shop/perfumes/:cat
// :cat can be a category slug ("bracelets", "men") or a group ("jewelry", "perfumes", "custom").
export default function ShopPage() {
  const { "*": splat = "" } = useParams();
  const cat = splat.split("/").filter(Boolean).pop() || "all";
  return <Shop key={cat} cat={cat} />;
}

function Shop({ cat }) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const q = (params.get("q") ?? "").trim();
  const clearSearch = () => setParams({}, { replace: true });
  const categories = useCategories();
  const { products, loading } = useProducts({ limit: 200 }, sampleProducts);

  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [sort, setSort] = useState("newest");
  const [shown, setShown] = useState(PAGE_SIZE);
  const [sheetOpen, setSheetOpen] = useState(false);
  const closeSheet = useCallback(() => setSheetOpen(false), []);

  const groupOf = useMemo(() => Object.fromEntries(categories.map((c) => [c.slug, c.group])), [categories]);
  const catName = (slug) =>
    slug === "all" || slug === "new"
      ? slug === "new" ? "New Arrivals" : "All Products"
      : GROUP_NAMES[slug] ?? categories.find((c) => c.slug === slug)?.name ?? slug;

  // Gender is always offered; materials come from the products that exist.
  const genders = useMemo(() => {
    const found = new Set(products.map(genderOf).filter(Boolean));
    return ["women", "men", "unisex", ...found].filter((g, i, a) => a.indexOf(g) === i);
  }, [products]);
  const materials = useMemo(() => [...new Set(products.map((p) => p.material).filter(Boolean))].sort(), [products]);

  const results = useMemo(
    () =>
      filterAndSort(
        q ? products.filter((p) => matchesSearch(q, p.name, p.nameAr, p.sku)) : products,
        { cat, filters, sort, groupOf }
      ),
    [products, cat, filters, sort, groupOf, q]
  );
  const visible = results.slice(0, shown);
  const activeCount = countActive(filters);

  const applyFilters = (f) => {
    setFilters(f);
    setShown(PAGE_SIZE);
  };

  const chips = TOP_CHIPS.includes(cat) || cat === "new" ? TOP_CHIPS : [...TOP_CHIPS, cat];
  // keeps the search term while switching category
  const goTo = (slug) =>
    navigate((slug === "all" ? "/shop" : `/shop/${slug}`) + (q ? `?q=${encodeURIComponent(q)}` : ""));

  const group = groupOf[cat];
  const crumbs = [
    { label: "Home", to: "/" },
    ...(group ? [{ label: GROUP_NAMES[group] ?? group, to: `/shop/${group}` }] : []),
    { label: catName(cat) },
  ];

  const sortSelect = (id) => (
    <select
      id={id}
      value={sort}
      onChange={(e) => setSort(e.target.value)}
      aria-label="Sort products"
      className="rounded-full bg-white border border-stone/40 pl-3 lg:pl-4 pr-7 lg:pr-8 py-1 lg:py-1.5 font-label text-label-md text-ink outline-none focus:border-diamond-teal focus:ring-1 focus:ring-diamond-teal"
    >
      {SORTS.map((s) => (
        <option key={s.value} value={s.value}>{s.label}</option>
      ))}
    </select>
  );

  const countText = loading && !products.length ? "" : `${results.length} ${results.length === 1 ? "item" : "items"}`;

  return (
    <div className="max-w-7xl w-full mx-auto px-4 lg:px-8 pt-4 lg:pt-10 flex flex-col gap-5 lg:gap-8">
      {/* breadcrumb + title */}
      <div className="flex flex-col gap-1.5 lg:gap-2 lg:border-b lg:border-stone/25 lg:pb-5">
        <Breadcrumb items={crumbs} />
        <div className="flex items-baseline lg:items-center justify-between gap-4">
          <div className="flex items-baseline gap-4">
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-ink">
              {q ? <>Results for “<bdi>{q}</bdi>”</> : catName(cat)}
            </h1>
            <span className="hidden lg:inline font-body text-body-md text-stone-text tabular-nums">{countText}</span>
          </div>
          <span className="lg:hidden font-body text-body-sm text-stone-text tabular-nums">{countText}</span>
          <div className="hidden lg:flex items-center gap-3">
            <label htmlFor="sort-d" className="font-body text-body-md text-stone-text">Sort by</label>
            {sortSelect("sort-d")}
          </div>
        </div>
      </div>

      {q && (
        <div className="flex items-center gap-2 -mt-2 lg:-mt-4">
          <span className="font-body text-body-md text-stone-text">
            Searching {cat === "all" ? "all products" : catName(cat)}
          </span>
          <button
            type="button"
            onClick={clearSearch}
            className="inline-flex items-center gap-1 rounded-full border border-stone/40 bg-pearl px-3 py-1 font-label text-label-sm text-ink hover:border-diamond-teal"
          >
            <X size={13} /> Clear search
          </button>
        </div>
      )}

      {/* mobile: category chips + filter/sort bar */}
      <div className="lg:hidden -mx-4 px-4 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {chips.map((c) => (
          <Chip key={c} active={c === cat || (cat === "new" && c === "all")} onClick={() => goTo(c)}>
            {c === "all" ? "All" : catName(c)}
          </Chip>
        ))}
      </div>
      <div className="lg:hidden flex items-center justify-between gap-3 border-y border-stone/25 py-2.5">
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-full border border-onyx bg-pearl text-onyx px-4 py-1.5 font-label text-label-md"
        >
          <SlidersHorizontal size={16} />
          Filters{activeCount > 0 && ` (${activeCount})`}
        </button>
        <div className="flex items-center gap-2">
          <span className="font-body text-body-sm text-stone-text">Sort:</span>
          {sortSelect("sort-m")}
        </div>
      </div>

      <div className="lg:grid lg:grid-cols-12 lg:gap-8 lg:items-start">
        {/* desktop sidebar */}
        <aside className="hidden lg:flex lg:col-span-3 rounded-md bg-sand/50 border border-stone/25 p-5 flex-col gap-6 sticky top-24">
          <div className="flex items-center justify-between border-b border-stone/25 pb-3">
            <h2 className="font-headline text-headline-sm text-ink">Filters</h2>
            <button
              type="button"
              onClick={() => {
                applyFilters(DEFAULT_FILTERS);
                goTo("all");
              }}
              className="font-label text-label-md text-deep-teal-text hover:underline"
            >
              Reset
            </button>
          </div>

          <div className="flex flex-col gap-2">
            <span className="font-label text-label-md text-ink">Type / Category</span>
            <div className="flex flex-wrap gap-2">
              {chips.map((c) => (
                <Chip key={c} size="sm" active={c === cat || (cat === "new" && c === "all")} onClick={() => goTo(c)}>
                  {c === "all" ? "All" : catName(c)}
                </Chip>
              ))}
            </div>
          </div>

          <div className="border-t border-stone/25 pt-4">
            <FilterPanel filters={filters} onChange={applyFilters} genders={genders} materials={materials} />
          </div>
        </aside>

        {/* grid */}
        <div className="lg:col-span-9 flex flex-col gap-6 lg:gap-8">
          {visible.length > 0 ? (
            <section className="grid grid-cols-2 gap-3 lg:grid-cols-3 lg:gap-6 items-stretch">
              {visible.map((p) => (
                <ProductCard key={p.id} product={p} layout="grid" catalog />
              ))}
            </section>
          ) : (
            <div className="rounded-md border border-stone/25 bg-sand/40 px-6 py-12 text-center flex flex-col items-center gap-3">
              <p className="font-headline text-headline-sm text-ink">
                {loading ? "Loading products…" : q ? `No products match “${q}”.` : "Nothing matches these filters yet."}
              </p>
              {!loading && (
                <button
                  type="button"
                  onClick={() => {
                    applyFilters(DEFAULT_FILTERS);
                    navigate("/shop");
                  }}
                  className="font-label text-label-lg text-deep-teal-text underline underline-offset-4"
                >
                  Clear filters
                </button>
              )}
            </div>
          )}

          {results.length > shown && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setShown((n) => n + PAGE_SIZE)}
                className="inline-flex items-center justify-center rounded-full border border-onyx bg-pearl text-onyx px-8 py-2.5 font-label text-label-lg hover:bg-sand transition-colors"
              >
                Load more
              </button>
            </div>
          )}
        </div>
      </div>

      <FilterSheet
        open={sheetOpen}
        onClose={closeSheet}
        filters={filters}
        onApply={applyFilters}
        genders={genders}
        materials={materials}
      />
    </div>
  );
}
