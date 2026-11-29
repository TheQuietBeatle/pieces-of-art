// Shared admin class names, taken from the Stitch admin designs.
export const input =
  "rounded bg-white border border-stone/40 px-3 py-2 font-body text-body-sm text-ink focus:outline-none focus:border-diamond-teal focus:ring-1 focus:ring-diamond-teal";
export const pillInput =
  "rounded-full bg-white border border-stone/40 px-4 py-2 font-body text-body-md text-ink placeholder:text-stone-text focus:outline-none focus:border-diamond-teal focus:ring-1 focus:ring-diamond-teal";
export const primaryBtn =
  "rounded-full bg-deep-teal text-on-deep-teal px-5 py-2 font-label text-label-md hover:bg-deep-teal-text disabled:opacity-50 disabled:cursor-not-allowed";
export const fieldLabel = "font-label text-label-sm text-ink";
export const th = "px-4 py-3 font-label text-label-sm uppercase";
export const panel = "rounded-md bg-pearl border border-stone/25";

export const money = (n, currency = "EGP") =>
  n == null ? "" : currency === "USD" ? `$${Number(n).toLocaleString("en-US")}` : `EGP ${Number(n).toLocaleString("en-US")}`;

export const shortDate = (d) =>
  d ? new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "";
