import { forwardRef } from "react";
import { Search, X } from "lucide-react";

// The search input used in the header panel and on the results page.
// `active` gives it the teal ring the open header bar has.
const SearchField = forwardRef(function SearchField(
  { value, onChange, onSubmit, onClear, active = false, className = "" },
  ref
) {
  const submit = (e) => {
    e.preventDefault();
    onSubmit(value);
  };

  return (
    <form role="search" onSubmit={submit} className={`w-full ${className}`}>
      <div
        className={`flex items-center gap-2 lg:gap-2.5 rounded lg:rounded-full bg-white border px-3 lg:px-4 py-2 lg:py-2.5 transition-shadow focus-within:border-diamond-teal focus-within:ring-2 focus-within:ring-diamond-teal/30 ${
          active ? "border-diamond-teal ring-2 ring-diamond-teal/25 lg:ring-diamond-teal/40" : "border-stone/40"
        }`}
      >
        <Search size={18} className="text-deep-teal-text shrink-0" aria-hidden="true" />
        <input
          ref={ref}
          type="search"
          dir="auto"
          enterKeyHint="search"
          autoComplete="off"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Search jewelry & perfumes… / ابحث…"
          aria-label="Search jewelry and perfumes"
          className="flex-1 min-w-0 bg-transparent outline-none border-0 p-0 font-body text-body-md text-ink placeholder:text-stone-text [&::-webkit-search-cancel-button]:hidden"
        />
        {value && (
          <button
            type="button"
            onClick={onClear}
            aria-label="Clear search"
            className="size-6 -my-1 rounded-full text-stone-text hover:text-ink flex items-center justify-center shrink-0"
          >
            <X size={16} />
          </button>
        )}
      </div>
    </form>
  );
});

export default SearchField;
