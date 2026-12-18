import { Link } from "react-router-dom";
import { X } from "lucide-react";
import { POPULAR_SEARCHES } from "../../utils/search";

const popularChip =
  "rounded-full bg-pearl border border-stone/40 px-3.5 lg:px-4 py-1.5 font-label text-label-md text-ink hover:border-diamond-teal hover:bg-mist-teal/50 transition-colors";

// Category shortcuts. `onPick` runs before navigating (the header panel closes itself).
export function PopularChips({ onPick, center = false }) {
  return (
    <div className={`flex flex-wrap gap-2 lg:gap-2.5 ${center ? "justify-center" : ""}`}>
      {POPULAR_SEARCHES.map((p) => (
        <Link key={p.to} to={p.to} onClick={onPick} className={popularChip}>
          {p.label}
        </Link>
      ))}
    </div>
  );
}

// The terms this browser searched before, each with a small remove button.
export function RecentChips({ items, onPick, onRemove }) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((term) => (
        <div
          key={term}
          className="inline-flex items-center gap-1.5 rounded-full bg-sand border border-stone/35 pl-3.5 pr-2 py-1.5 lg:py-1"
        >
          <button
            type="button"
            dir="auto"
            onClick={() => onPick(term)}
            className="font-label text-label-md text-ink hover:text-deep-teal-text"
          >
            {term}
          </button>
          <button
            type="button"
            onClick={() => onRemove(term)}
            aria-label={`Remove ${term} from recent searches`}
            className="size-4 rounded-full text-stone-text hover:text-ink flex items-center justify-center"
          >
            <X size={13} />
          </button>
        </div>
      ))}
    </div>
  );
}
