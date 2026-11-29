const styles = {
  new: "bg-mist-teal text-deep-teal-text",
  confirmed: "bg-sand text-ink",
  shipped: "bg-sand text-ink",
  delivered: "bg-deep-teal text-on-deep-teal",
  cancelled: "bg-error text-on-error",
};

export const statusLabel = (s = "") => s.charAt(0).toUpperCase() + s.slice(1);

export default function StatusPill({ status }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 font-label text-label-sm whitespace-nowrap ${styles[status] ?? "bg-sand text-ink"}`}>
      {statusLabel(status)}
    </span>
  );
}
