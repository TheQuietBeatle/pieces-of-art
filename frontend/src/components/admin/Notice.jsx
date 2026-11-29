// Inline message for API errors / empty states.
export default function Notice({ children, tone = "info" }) {
  const cls = tone === "error" ? "bg-error/10 text-error border-error/30" : "bg-mist-teal text-deep-teal-text border-diamond-teal/30";
  return <p className={`rounded-md border px-4 py-3 font-body text-body-sm ${cls}`}>{children}</p>;
}
