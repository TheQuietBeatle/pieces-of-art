import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Search, X } from "lucide-react";

// Opens under the header. Enter goes to /shop?q=... (works with English or Arabic names).
export default function SearchBar({ open, onClose }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [term, setTerm] = useState(params.get("q") ?? "");
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const submit = (e) => {
    e.preventDefault();
    const q = term.trim();
    navigate(q ? `/shop?q=${encodeURIComponent(q)}` : "/shop");
    onClose();
  };

  return (
    <div className="bg-onyx border-b border-diamond-teal/40">
      <form role="search" onSubmit={submit} className="max-w-7xl mx-auto px-4 lg:px-8 py-2.5 flex items-center gap-2">
        <div className="flex-1 flex items-center gap-2 rounded-full bg-pearl px-4 py-2">
          <Search size={18} className="text-stone-text shrink-0" />
          <input
            ref={inputRef}
            type="search"
            dir="auto"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Search products… / ابحث عن منتج"
            aria-label="Search products"
            className="flex-1 min-w-0 bg-transparent outline-none font-body text-body-md text-ink placeholder:text-stone-text"
          />
        </div>
        <button type="submit" className="rounded-full bg-diamond-teal text-on-diamond-teal px-4 py-2 font-label text-label-md">
          Search
        </button>
        <button type="button" onClick={onClose} aria-label="Close search" className="w-9 h-9 flex items-center justify-center text-on-onyx hover:text-diamond-teal">
          <X size={20} />
        </button>
      </form>
    </div>
  );
}
