import { useEffect, useState } from "react";
import { X } from "lucide-react";
import FilterPanel from "./FilterPanel";
import { DEFAULT_FILTERS } from "../../utils/catalog";

// Mobile bottom sheet. Changes apply only when you press "Show results".
export default function FilterSheet({ open, onClose, filters, onApply, ...panelProps }) {
  const [draft, setDraft] = useState(filters);

  useEffect(() => {
    if (!open) return;
    setDraft(filters);
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, filters, onClose]);

  if (!open) return null;

  return (
    <div className="lg:hidden">
      <div className="fixed inset-0 bg-onyx/50 z-40" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Filters"
        className="fixed inset-x-0 bottom-0 z-50 max-h-[85vh] overflow-y-auto rounded-t-lg bg-pearl border-t border-diamond-teal/40 px-4 pt-4 pb-5 flex flex-col gap-5"
      >
        <div className="flex items-center justify-between border-b border-stone/25 pb-3">
          <h2 className="font-headline text-headline-sm text-ink">Filters</h2>
          <button type="button" onClick={onClose} aria-label="Close filters" className="size-8 flex items-center justify-center text-ink">
            <X size={22} />
          </button>
        </div>

        <FilterPanel filters={draft} onChange={setDraft} chipSize="md" {...panelProps} />

        <div className="flex items-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => {
              onApply(DEFAULT_FILTERS);
              onClose();
            }}
            className="rounded-full border border-onyx bg-pearl text-onyx px-5 py-2.5 font-label text-label-lg hover:bg-sand"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={() => {
              onApply(draft);
              onClose();
            }}
            className="flex-1 rounded-full bg-onyx text-on-onyx px-5 py-2.5 font-label text-label-lg hover:bg-ink"
          >
            Show results
          </button>
        </div>
      </div>
    </div>
  );
}
