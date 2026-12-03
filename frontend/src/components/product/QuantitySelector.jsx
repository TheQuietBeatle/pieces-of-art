import { Minus, Plus } from "lucide-react";

export default function QuantitySelector({ value, onChange, max = Infinity }) {
  const btn =
    "size-9 lg:size-11 flex items-center justify-center text-ink hover:text-deep-teal-text disabled:opacity-40";
  return (
    <div className="inline-flex items-center rounded-full border border-stone/40 bg-white">
      <button
        type="button"
        aria-label="Decrease quantity"
        className={btn}
        disabled={value <= 1}
        onClick={() => onChange(Math.max(1, value - 1))}
      >
        <Minus size={18} />
      </button>
      <span className="w-8 lg:w-10 text-center font-body text-body-md tabular-nums" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        aria-label="Increase quantity"
        className={btn}
        disabled={max != null && value >= max}
        onClick={() => onChange(max != null ? Math.min(max, value + 1) : value + 1)}
      >
        <Plus size={18} />
      </button>
    </div>
  );
}
