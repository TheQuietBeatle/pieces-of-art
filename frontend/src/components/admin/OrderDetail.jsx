import { X } from "lucide-react";
import { ORDER_STATUSES } from "../../api/admin";
import { statusLabel } from "./StatusPill";
import { money } from "./adminUi";

const waLink = (phone = "") => {
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `20${digits.slice(1)}`; // local Egyptian number
  return `https://wa.me/${digits}`;
};

const PAYMENT_LABELS = { cod: "Cash on delivery", instapay: "InstaPay" };

const isUrl = (v) => typeof v === "string" && /^(https?:\/\/|\/)/.test(v);

function customText(v) {
  if (v == null || v === "" || isUrl(v)) return null;
  if (typeof v === "object") return v.url ? null : v.fileName ?? null;
  return `"${v}"`;
}

export default function OrderDetail({ order, onStatus, onClose, saving }) {
  const c = order.customer ?? {};
  return (
    <aside className="rounded-md bg-sand border border-stone/30 p-4 lg:p-6 flex flex-col gap-5">
      <div className="flex items-start justify-between gap-3 border-b border-stone/25 pb-3">
        <div className="min-w-0">
          <span className="font-label text-label-sm text-deep-teal-text">ORDER #{order.number ?? order.id}</span>
          <h2 className="font-headline text-headline-md text-ink truncate">{c.name}</h2>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <select
            value={order.status}
            disabled={saving}
            onChange={(e) => onStatus(e.target.value)}
            aria-label="Order status"
            className="rounded-full bg-white border border-stone/40 px-3 py-1 font-label text-label-sm text-ink"
          >
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>{statusLabel(s)}</option>
            ))}
          </select>
          <button type="button" onClick={onClose} aria-label="Close order" className="size-8 flex items-center justify-center text-stone-text hover:text-ink lg:hidden">
            <X size={18} />
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <span className="font-body text-body-sm text-stone-text">Phone: {c.phone}</span>
          {c.phone && (
            <a href={order.whatsapp_link || waLink(c.phone)} target="_blank" rel="noreferrer" className="rounded-full bg-deep-teal text-on-deep-teal px-3 py-1 font-label text-label-sm hover:bg-deep-teal-text">
              Open WhatsApp
            </a>
          )}
        </div>
        {c.email && <span className="font-body text-body-sm text-stone-text break-all">Email: {c.email}</span>}
        {c.address && <span className="font-body text-body-sm text-ink">{c.address}</span>}
        {order.created_at && (
          <span className="font-body text-body-sm text-stone-text">
            Placed {new Date(order.created_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
          </span>
        )}
      </div>

      <div className="border-t border-stone/25 pt-4 flex flex-col gap-3">
        <span className="font-label text-label-md text-ink">Items</span>
        {(order.items ?? []).map((it, i) => {
          const notes = [
            it.variant && `Variant: ${statusLabel(it.variant)}`,
            ...Object.entries(it.customization ?? {}).map(([k, v]) => {
              const t = customText(v);
              return t && `${k.replaceAll("_", " ")}: ${t}`;
            }),
          ].filter(Boolean);
          const photos = Object.values(it.customization ?? {})
            .map((v) => (isUrl(v) ? { url: v } : v))
            .filter((v) => v && typeof v === "object" && v.url);
          return (
            <div key={i} className="rounded bg-pearl border border-stone/20 p-3 flex gap-3 items-center">
              {it.pic && <img src={it.pic} alt="" className="size-14 rounded object-contain bg-sand shrink-0" />}
              <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                <span className="font-headline text-headline-sm text-ink">{it.name} × {it.qty}</span>
                {notes.length > 0 && <span className="font-body text-body-sm text-stone-text">{notes.join(" · ")}</span>}
                {photos.map((p) => (
                  <a key={p.url} href={p.url} target="_blank" rel="noreferrer" className="font-label text-label-sm text-deep-teal-text underline">
                    Customer photo
                  </a>
                ))}
              </div>
              <span className="font-label text-label-md text-ink tabular-nums shrink-0">
                {it.price != null ? money(it.price * it.qty, order.currency) : "On request"}
              </span>
            </div>
          );
        })}
      </div>

      <div className="border-t border-stone/25 pt-3 flex flex-col gap-1.5 font-body text-body-sm text-stone-text">
        {order.subtotal != null && (
          <div className="flex justify-between"><span>Subtotal</span><span className="tabular-nums">{money(order.subtotal, order.currency)}</span></div>
        )}
        {order.discounts?.length
          ? order.discounts.map((d, i) => (
              <div key={i} className="flex justify-between gap-3">
                <span>{d.kind === "promo" ? "Promo" : "Offer"}: {d.label}</span>
                <span className="tabular-nums shrink-0">− {money(d.amount, order.currency)}</span>
              </div>
            ))
          : order.discount ? (
              <div className="flex justify-between">
                <span>Promo / Offer</span>
                <span className="tabular-nums">{order.discount_label ? `${order.discount_label} ` : ""}(− {money(order.discount, order.currency)})</span>
              </div>
            ) : null}
        {order.shipping != null && (
          <div className="flex justify-between"><span>Shipping</span><span className="tabular-nums">{order.shipping ? money(order.shipping, order.currency) : "Free"}</span></div>
        )}
        {order.payment && (
          <div className="flex justify-between"><span>Payment</span><span>{PAYMENT_LABELS[order.payment] ?? order.payment}</span></div>
        )}
        <div className="flex justify-between items-baseline pt-2 border-t border-stone/25">
          <span className="font-headline text-headline-sm text-ink">Total</span>
          <span className="font-headline text-headline-md text-ink tabular-nums">{money(order.total, order.currency)}</span>
        </div>
      </div>
    </aside>
  );
}
