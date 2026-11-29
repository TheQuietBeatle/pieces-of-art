export default function Chip({ active, onClick, children, size = "md", className = "" }) {
  const pad = size === "sm" ? "px-3 py-1 text-label-sm" : "px-4 py-1.5 text-label-md";
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`shrink-0 rounded-full border font-label transition-colors ${pad} ${
        active
          ? "bg-mist-teal border-diamond-teal text-deep-teal-text"
          : "bg-pearl border-stone/40 text-ink hover:border-diamond-teal"
      } ${className}`}
    >
      {children}
    </button>
  );
}
