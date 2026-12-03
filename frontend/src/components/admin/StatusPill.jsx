const styles = {
  new: "bg-mist-teal text-deep-teal-text",
  confirmed: "bg-sand text-ink border border-stone/30",
  preparing: "bg-sand text-ink border border-stone/30",
  picked_up: "bg-mist-teal text-deep-teal-text",
  out_for_delivery: "bg-mist-teal text-deep-teal-text",
  shipped: "bg-mist-teal text-deep-teal-text",
  delivered: "bg-deep-teal text-on-deep-teal",
  cancelled: "bg-error text-on-error",
  rejected: "bg-stone/25 text-stone-text border border-stone/40",
};

const LABELS = {
  new: "Pending",
  confirmed: "Confirmed",
  preparing: "Preparing",
  picked_up: "Picked up by courier",
  out_for_delivery: "Out for delivery",
  shipped: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
  rejected: "Rejected",
};

export const statusLabel = (s = "") => LABELS[s] ?? s.charAt(0).toUpperCase() + s.slice(1).replaceAll("_", " ");

export default function StatusPill({ status }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 font-label text-label-sm whitespace-nowrap ${styles[status] ?? "bg-sand text-ink"}`}>
      {statusLabel(status)}
    </span>
  );
}
