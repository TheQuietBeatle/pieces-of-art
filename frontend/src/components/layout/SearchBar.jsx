import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, X } from "lucide-react";
import { useProducts } from "../../hooks/useProducts";
import { useShopStore } from "../../store/useShopStore";
import { sampleProducts } from "../../data/productData";
import { formatPrice } from "../../utils/formatPrice";
import {
  addRecentSearch,
  getRecentSearches,
  highlightParts,
  matchedInArabic,
  matchesSearch,
  removeRecentSearch,
  searchScore,
  searchUrl,
} from "../../utils/search";
import SearchField from "../search/SearchField";
import { PopularChips, RecentChips } from "../search/SearchChips";

const MAX_SUGGESTIONS = 5;

// Opens under the header when the magnifier is pressed.
// Mobile: a bar with Cancel and a full-screen pearl panel. Desktop: a pill bar with a dropdown.
// Enter (or "See all results") goes to /shop?q=... which matches English and Arabic names.
export default function SearchBar({ open, onClose }) {
  if (!open) return null;
  return <OpenSearch onClose={onClose} />;
}

function Marked({ text, query, className = "" }) {
  const [before, hit, after] = highlightParts(text, query);
  return (
    <span className={className} dir="auto">
      {before}
      {hit && <strong className="font-semibold text-onyx">{hit}</strong>}
      {after}
    </span>
  );
}

function OpenSearch({ onClose }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [term, setTerm] = useState(params.get("q") ?? "");
  const [recent, setRecent] = useState(getRecentSearches);
  const inputRef = useRef(null);
  const currency = useShopStore((s) => s.currency);
  const { products } = useProducts({ limit: 200 }, sampleProducts);

  useEffect(() => {
    inputRef.current?.focus();
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const q = term.trim();
  const suggestions = useMemo(() => {
    if (!q) return [];
    return products
      .filter((p) => matchesSearch(q, p.name, p.nameAr, p.sku))
      .map((p) => ({ p, score: searchScore(q, p) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_SUGGESTIONS)
      .map((x) => x.p);
  }, [products, q]);

  const remember = () => q && setRecent(addRecentSearch(q));

  const submit = (value) => {
    const v = value.trim();
    if (v) addRecentSearch(v);
    navigate(searchUrl(v));
    onClose();
  };

  const pickRecent = (t) => {
    setTerm(t);
    inputRef.current?.focus();
  };

  const clear = () => {
    setTerm("");
    inputRef.current?.focus();
  };

  return (
    <div className="relative">
      <div className="bg-pearl border-b border-stone/30 lg:bg-onyx lg:border-diamond-teal/40">
        <div className="max-w-7xl mx-auto px-4 py-3 lg:px-8 flex items-center gap-3 lg:justify-center">
          <div className="flex-1 lg:flex-none lg:w-full lg:max-w-xl lg:relative">
            <SearchField ref={inputRef} value={term} onChange={setTerm} onSubmit={submit} onClear={clear} active />

            <div
              role="region"
              aria-label="Search suggestions"
              className="absolute inset-x-0 top-full z-10 h-[100dvh] overflow-y-auto overscroll-contain bg-pearl px-4 pt-6 pb-40 text-ink lg:h-auto lg:max-h-[70vh] lg:mt-3 lg:rounded-md lg:border lg:border-stone/35 lg:shadow-md lg:p-6"
            >
              {!q ? (
                <div className="flex flex-col gap-7 lg:gap-6">
                  {recent.length > 0 && (
                    <section className="flex flex-col gap-3">
                      <h2 className="font-headline text-headline-sm text-ink">Recent searches</h2>
                      <RecentChips items={recent} onPick={pickRecent} onRemove={(t) => setRecent(removeRecentSearch(t))} />
                    </section>
                  )}
                  <section className={`flex flex-col gap-3 ${recent.length ? "border-t border-stone/25 pt-5" : ""}`}>
                    <h2 className="font-headline text-headline-sm text-ink">Popular</h2>
                    <PopularChips onPick={onClose} />
                  </section>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  <div className="flex flex-col divide-y divide-stone/20 border-b border-stone/25">
                    {suggestions.length ? (
                      suggestions.map((p) => (
                        <Link
                          key={p.id}
                          to={`/product/${p.id}`}
                          onClick={() => {
                            remember();
                            onClose();
                          }}
                          className="flex items-center gap-3.5 py-2.5 px-2 rounded hover:bg-sand/40 transition-colors"
                        >
                          <span className="size-11 rounded bg-sand border border-stone/25 overflow-hidden shrink-0">
                            {p.image && <img src={p.image} alt="" className="w-full h-full object-cover" />}
                          </span>
                          <span className="flex-1 min-w-0 flex flex-col">
                            <Marked text={p.name} query={q} className="font-body text-body-md text-ink truncate" />
                            {matchedInArabic(q, p) && (
                              <Marked text={p.nameAr} query={q} className="font-body text-body-sm text-stone-text truncate" />
                            )}
                          </span>
                          <span className="font-label text-label-md text-ink tabular-nums shrink-0">
                            {formatPrice(p, currency)}
                          </span>
                        </Link>
                      ))
                    ) : (
                      <p className="py-4 font-body text-body-md text-stone-text">
                        No quick matches. Press Enter to search all pieces.
                      </p>
                    )}
                  </div>
                  <Link
                    to={searchUrl(q)}
                    onClick={() => {
                      remember();
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 py-2 lg:py-0 lg:pt-1 w-fit font-label text-label-lg text-deep-teal-text hover:underline"
                  >
                    <span>
                      See all results for ‘<bdi>{q}</bdi>’
                    </span>
                    <ArrowRight size={18} className="rtl:rotate-180" />
                  </Link>
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="lg:hidden shrink-0 font-label text-label-lg text-deep-teal-text hover:underline"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="hidden lg:flex size-9 shrink-0 items-center justify-center text-on-onyx hover:text-diamond-teal"
          >
            <X size={20} />
          </button>
        </div>
      </div>

      {/* desktop: dims the page under the dropdown; a click closes search */}
      <div aria-hidden="true" onClick={onClose} className="hidden lg:block absolute inset-x-0 top-full h-screen bg-ink/25" />
    </div>
  );
}
