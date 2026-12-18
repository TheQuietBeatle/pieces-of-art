import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Check, ChevronDown, CircleX, MessageCircle, Undo2, X } from "lucide-react";
import {
  addOrderNote,
  setOrderItemState,
  fetchOrder,
  ORDER_FLOW,
  REJECT_REASONS,
  rejectOrder,
  reopenOrder,
  setOrderPayment,
  updateOrder,
} from "../../api/admin";
import StatusPill, { statusLabel } from "../../components/admin/StatusPill";
import Notice from "../../components/admin/Notice";
import { fieldLabel, input, money } from "../../components/admin/adminUi";
import { swatchFor } from "../../components/admin/productForm";

// Admin "Order details" from Oga's Stitch screens (Dec 2026): desktop, mobile (sticky action bar),
// empty-notes and rejected states. Backend contract: /mnt/project-files/frontend-src/order-api-contract.md

const PAYMENT_LABELS = { cod: "Cash on delivery", instapay: "InstaPay" };
const CLOSED = ["rejected", "cancelled"];
const card = "rounded-md bg-sand border border-stone/25 p-4 lg:p-5 flex flex-col gap-3";
const cardTitle = "font-headline text-headline-sm lg:text-headline-md text-ink pb-2 border-b border-stone/25";
const btnPrimary = "inline-flex items-center justify-center gap-1.5 rounded-full bg-deep-teal text-on-deep-teal px-4 py-2 font-label text-label-md hover:bg-deep-teal-text disabled:opacity-50";
const btnSecondary = "inline-flex items-center justify-center rounded-full border border-stone/40 bg-pearl text-ink px-4 py-2 font-label text-label-md hover:border-diamond-teal disabled:opacity-50";
const btnDanger = "inline-flex items-center justify-center rounded-full border border-error/50 bg-pearl text-error px-4 py-2 font-label text-label-md hover:bg-error/10 disabled:opacity-50";

const when = (d) =>
  d ? new Date(d).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }).replace(/, (\d{4}),/, ", $1 at") : "";
const shortWhen = (d) => (d ? new Date(d).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "");

const isUrl = (v) => typeof v === "string" && /^(https?:\/\/|\/)/.test(v);
const waLink = (phone = "") => {
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `20${digits.slice(1)}`;
  return `https://wa.me/${digits}`;
};
const nextStatus = (s) => {
  const i = ORDER_FLOW.indexOf(s === "shipped" ? "out_for_delivery" : s);
  return i >= 0 && i < ORDER_FLOW.length - 1 ? ORDER_FLOW[i + 1] : null;
};

export default function AdminOrderDetail() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ tone: "", text: "" });
  const [modal, setModal] = useState(null); // "reject" | "update" | "edit"
  const [preset, setPreset] = useState(null);

  useEffect(() => {
    let off = false;
    setOrder(null);
    fetchOrder(id)
      .then((o) => !off && setOrder(o))
      .catch((e) => !off && setLoadError(e.status === 404 ? "This order wasn't found." : e.message));
    return () => {
      off = true;
    };
  }, [id]);

  // run an action, replace the order with the server's copy
  const act = async (fn, okText) => {
    setBusy(true);
    setMsg({ tone: "", text: "" });
    try {
      const updated = await fn();
      if (updated) setOrder(updated);
      setModal(null);
      if (okText) setMsg({ tone: "ok", text: okText });
      return true;
    } catch (e) {
      setMsg({ tone: "error", text: e.message });
      return false;
    } finally {
      setBusy(false);
    }
  };

  if (loadError)
    return (
      <div className="flex flex-col gap-4">
        <Link to="/admin/orders" className="font-label text-label-md text-deep-teal-text">← Orders</Link>
        <Notice tone="error">{loadError}</Notice>
      </div>
    );
  if (!order) return <p className="font-body text-body-md text-stone-text">Loading order…</p>;

  const closed = CLOSED.includes(order.status);
  const lastChange = [...(order.history ?? [])].reverse().find((h) => h.status === order.status);
  const openUpdate = (s) => {
    setPreset(s ?? nextStatus(order.status));
    setModal("update");
  };

  const actions = closed ? (
    <>
      <button type="button" onClick={() => setModal("edit")} disabled={busy} className={btnSecondary}>Edit order</button>
      <button type="button" onClick={() => act(() => reopenOrder(order.id), "Order reopened.")} disabled={busy} className={btnPrimary}>Reopen order</button>
    </>
  ) : (
    <>
      <button type="button" onClick={() => setModal("reject")} disabled={busy} className={btnDanger}>Reject order</button>
      <button type="button" onClick={() => setModal("edit")} disabled={busy} className={btnSecondary}>Edit order</button>
      <StatusMenu current={order.status} onPick={openUpdate} disabled={busy} />
    </>
  );

  return (
    <div className="flex flex-col gap-5 lg:gap-6 pb-20 lg:pb-0">
      {/* header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between border-b border-stone/25 pb-4">
        <div className="flex flex-col gap-1">
          <Link to="/admin/orders" className="inline-flex items-center gap-1 font-label text-label-sm text-deep-teal-text hover:underline w-fit">
            <ArrowLeft size={14} /> Orders
          </Link>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-ink tabular-nums">Order #{order.number}</h1>
            <StatusPill status={order.status} />
          </div>
          <p className="font-body text-body-sm text-deep-teal-text">
            Placed {when(order.created_at)}
            {closed && (order.rejected_at || lastChange?.at) ? ` · ${statusLabel(order.status)} ${when(order.rejected_at ?? lastChange.at)}` : ""}
          </p>
        </div>
        <div className="hidden lg:flex items-center gap-2">{actions}</div>
      </div>

      {msg.text && <Notice tone={msg.tone === "error" ? "error" : undefined}>{msg.text}</Notice>}

      {order.status === "rejected" && (
        <div className="rounded-md border border-error/40 bg-error/5 px-4 py-3 flex gap-3" role="status">
          <CircleX size={18} className="text-error shrink-0 mt-0.5" />
          <div className="flex flex-col gap-0.5">
            <p className="font-label text-label-md text-error">Order rejected{order.reject_reason ? ` · ${order.reject_reason}` : ""}</p>
            {(order.reject_message || lastChange?.note) && <p className="font-body text-body-sm text-ink/80">{order.reject_message || lastChange.note}</p>}
            <PurgeNote order={order} rejectedAt={order.rejected_at ?? lastChange?.at} />
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        <div className="lg:col-span-8 flex flex-col gap-5 lg:gap-6">
          {order.status === "confirmed" && <WhatsAppConfirmNotice order={order} />}
          <ItemsCard
            order={order}
            busy={busy}
            onItem={(i, state) =>
              act(() => setOrderItemState(order.id, i, state, !!order.customer?.email), null)
            }
          />
          {!closed && <TotalsCard order={order} />}
          <Timeline order={order} />
        </div>

        <div className="lg:col-span-4 flex flex-col gap-5 lg:gap-6">
          <CustomerCard order={order} />
          {closed ? (
            <div className={card}>
              <h2 className={cardTitle}>Grand Total</h2>
              <span className="font-headline text-headline-md text-ink tabular-nums">{money(order.total, order.currency)}</span>
            </div>
          ) : (
            <>
              <DeliveryCard order={order} />
              <PaymentCard order={order} busy={busy} onPayment={(s) => act(() => setOrderPayment(order.id, s), s === "paid" ? "Marked as paid." : "Marked as payment not received.")} />
            </>
          )}
          <NotesCard order={order} busy={busy} onSave={(text) => act(() => addOrderNote(order.id, text), "Note saved.")} />
        </div>
      </div>

      {/* mobile sticky actions, above the admin tab bar */}
      <div className="lg:hidden fixed inset-x-0 bottom-[60px] z-20 bg-pearl/95 backdrop-blur border-t border-stone/30 px-4 py-2.5 flex items-center gap-2 [&>*:last-child]:flex-1">
        {actions}
      </div>

      {modal === "reject" && <RejectModal busy={busy} onCancel={() => setModal(null)} onReject={(body) => act(() => rejectOrder(order.id, body))} />}
      {modal === "update" && (
        <UpdateModal order={order} initial={preset} busy={busy} onCancel={() => setModal(null)} onSave={(body) => act(() => updateOrder(order.id, body), `Status updated to ${statusLabel(body.status)}.`)} />
      )}
      {modal === "edit" && <EditModal order={order} busy={busy} onCancel={() => setModal(null)} onSave={(body) => act(() => updateOrder(order.id, body), "Order details saved.")} />}
    </div>
  );
}

// Rejected orders are erased 2 days after rejection (backend purge_at, Oga's rule Dec 2026).
const PURGE_DAYS = 2;
function PurgeNote({ order, rejectedAt }) {
  const at = order.purge_at ?? (rejectedAt ? new Date(new Date(rejectedAt).getTime() + PURGE_DAYS * 864e5).toISOString() : null);
  if (!at) return null;
  const hours = Math.max(0, Math.round((new Date(at) - Date.now()) / 36e5));
  const left = hours >= 24 ? `${Math.round(hours / 24)} day${Math.round(hours / 24) === 1 ? "" : "s"}` : `${hours} hour${hours === 1 ? "" : "s"}`;
  return (
    <p className="font-body text-body-sm text-error/90">
      This order will be deleted on {when(at)} (in about {left}) unless you reopen it.
    </p>
  );
}

// ---------- cards ----------

function WhatsAppConfirmNotice({ order }) {
  return (
    <div className="rounded-md border border-diamond-teal/50 bg-mist-teal px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3 justify-between" role="status">
      <p className="font-body text-body-md text-ink">
        Order confirmed{order.customer?.email ? " and emailed to the customer" : ""}. Send the confirmation on WhatsApp too. The message is written for you, just press send.
      </p>
      <a href={order.whatsapp_link} target="_blank" rel="noreferrer" className={`${btnPrimary} shrink-0`}>
        <MessageCircle size={16} /> Send on WhatsApp
      </a>
    </div>
  );
}

const ITEM_STATE = {
  confirmed: { text: "Confirmed", cls: "bg-mist-teal text-deep-teal-text" },
  unavailable: { text: "Not available", cls: "bg-error/10 text-error" },
};

function ItemsCard({ order, busy, onItem }) {
  const items = order.items ?? [];
  const count = items.reduce((n, i) => n + (i.qty ?? 1), 0);
  const checking = order.status === "new";
  const left = items.filter((i) => (i.state ?? "pending") === "pending").length;
  return (
    <section className={card}>
      <div className="flex items-center justify-between pb-2 border-b border-stone/25">
        <h2 className="font-headline text-headline-sm lg:text-headline-md text-ink">Items ({count})</h2>
        <span className="font-label text-label-sm text-stone-text">{order.currency} pricing</span>
      </div>
      {checking && (
        <p className="font-body text-body-sm text-stone-text">
          {left
            ? `Confirm each piece, or mark it not available. ${left} left to check. The order is confirmed once every piece is checked.`
            : "Every piece is checked."}
        </p>
      )}
      <div className="flex flex-col divide-y divide-stone/20">
        {items.map((it, i) => {
          const full = (it.price ?? 0) * (it.qty ?? 1);
          const line = Math.max(0, full - (it.discount ?? 0));
          const free = full > 0 && line === 0;
          const custom = Object.entries(it.customization ?? {});
          const texts = custom.filter(([, v]) => v && !isUrl(v) && typeof v !== "object").map(([k, v]) => `${k.replaceAll("_", " ")}: ${v}`);
          const photos = custom.map(([, v]) => (isUrl(v) ? v : v?.url)).filter(Boolean);
          const state = it.state ?? "pending";
          const gone = state === "unavailable";
          return (
            <div key={i} className={`py-3 flex flex-wrap gap-3 ${gone ? "opacity-60" : ""}`}>
              {it.pic ? <img src={it.pic} alt="" className="size-14 lg:size-16 rounded object-cover bg-pearl border border-stone/20 shrink-0" /> : <div className="size-14 lg:size-16 rounded bg-pearl shrink-0" />}
              <div className="flex-1 min-w-0 flex flex-col gap-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`font-headline text-headline-sm text-ink ${gone ? "line-through" : ""}`}>{it.name}</span>
                  {ITEM_STATE[state] && <span className={`rounded-full px-2 py-0.5 font-label text-label-sm ${ITEM_STATE[state].cls}`}>{ITEM_STATE[state].text}</span>}
                  {free && <span className="rounded-full bg-mist-teal text-deep-teal-text px-2 py-0.5 font-label text-label-sm">Free</span>}
                </div>
                <span className="flex items-center gap-1.5 font-body text-body-sm text-stone-text">
                  {it.variant && <span className="size-2.5 rounded-full border border-stone/50" style={{ background: swatchFor(it.variant) }} aria-hidden="true" />}
                  {[it.variant && it.variant.charAt(0).toUpperCase() + it.variant.slice(1), `Qty ${it.qty}`, free && "Buy 2 get 1"].filter(Boolean).join(" · ")}
                </span>
                {(texts.length > 0 || photos.length > 0) && (
                  <div className="mt-1 rounded bg-pearl border border-stone/25 px-3 py-2 flex items-center gap-3 w-fit max-w-full">
                    {photos.map((u) => (
                      <a key={u} href={u} target="_blank" rel="noreferrer" title="Open customer photo">
                        <img src={u} alt="Customer photo" className="size-10 rounded object-cover bg-sand" />
                      </a>
                    ))}
                    {texts.length > 0 && <span className="font-body text-body-sm text-ink break-words">{texts.join(", ")}</span>}
                  </div>
                )}
              </div>
              <div className="flex flex-col items-end shrink-0 text-right">
                <span className={`font-label text-label-lg text-ink tabular-nums ${gone ? "line-through" : ""}`}>{it.price != null ? money(line, order.currency) : "On request"}</span>
                {free ? (
                  <span className="font-body text-body-sm text-stone-text line-through tabular-nums">{money(full, order.currency)}</span>
                ) : (
                  it.price != null && <span className="font-body text-body-sm text-stone-text tabular-nums">{money(it.price, order.currency)} each</span>
                )}
              </div>
              {checking && (
                <div className="basis-full flex justify-end gap-2">
                  {state === "pending" ? (
                    <>
                      <button type="button" disabled={busy} onClick={() => onItem(i, "unavailable")} className={btnDanger}>Not available</button>
                      <button type="button" disabled={busy} onClick={() => onItem(i, "confirmed")} className={btnPrimary}><Check size={16} /> Confirm piece</button>
                    </>
                  ) : (
                    <button type="button" disabled={busy} onClick={() => onItem(i, "pending")} className={btnSecondary}><Undo2 size={16} className="mr-1" /> Undo</button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function TotalsCard({ order }) {
  const cur = order.currency;
  const discounts = order.discounts?.length
    ? order.discounts
    : order.discount
      ? [{ kind: "offer", label: order.discount_label ?? "Discount", amount: order.discount }]
      : [];
  const city = [order.customer?.city, order.customer?.country].filter(Boolean).join(", ");
  const row = "flex justify-between gap-3 font-body text-body-md";
  return (
    <section className={card}>
      <h2 className={cardTitle}>Order Totals</h2>
      <div className={row}><span className="text-deep-teal-text">Subtotal</span><span className="tabular-nums">{money(order.subtotal, cur)}</span></div>
      {discounts.map((d, i) => (
        <div key={i} className={row}>
          <span className="text-deep-teal-text">{d.kind === "promo" ? `Promo code (${order.promo_code ?? d.label})` : `Offer discount (${d.label})`}</span>
          <span className="tabular-nums">− {money(d.amount, cur)}</span>
        </div>
      ))}
      <div className={row}>
        <span className="text-deep-teal-text">Shipping{city ? ` (${city})` : ""}</span>
        <span className="tabular-nums">{order.shipping == null ? "To confirm" : order.shipping ? money(order.shipping, cur) : "Free"}</span>
      </div>
      <div className="flex justify-between items-baseline gap-3 pt-3 border-t border-stone/25">
        <span className="font-headline text-headline-sm text-ink">Grand total ({cur})</span>
        <span className="font-headline text-headline-md text-ink tabular-nums">{money(order.total, cur)}</span>
      </div>
      {order.shipping == null && <p className="font-body text-body-sm text-stone-text">Shipping isn't set yet. Add it with Edit order once you've agreed it with the customer.</p>}
    </section>
  );
}

const DOT = { rejected: "bg-error", cancelled: "bg-error", delivered: "bg-deep-teal" };

function Timeline({ order }) {
  const steps = [...(order.history ?? [])].reverse();
  if (!steps.length) steps.push({ status: "new", at: order.created_at, by: "System" });
  return (
    <section className={card}>
      <h2 className={cardTitle}>Status Timeline</h2>
      <ol className="flex flex-col gap-4">
        {steps.map((h, i) => {
          const sameAsBefore = i < steps.length - 1 && steps[i + 1]?.status === h.status;
          const title = sameAsBefore && h.note ? h.note : h.status === "new" && i === steps.length - 1 ? "Order placed (Pending)" : statusLabel(h.status);
          const detail = [h.reason && `Reason: ${h.reason}`, h.tracking_number && `Tracking: ${h.tracking_number}`, !(sameAsBefore && h.note) && h.note].filter(Boolean).join(" · ");
          return (
            <li key={i} className="flex gap-3">
              <span className={`mt-1.5 size-2.5 rounded-full shrink-0 ${DOT[h.status] ?? (i === 0 ? "bg-diamond-teal" : "bg-deep-teal")}`} aria-hidden="true" />
              <div className="flex flex-col gap-0.5">
                <p className="font-body text-body-sm text-stone-text">
                  <span className="font-label text-label-md text-ink">{title}</span> · {shortWhen(h.at)}
                  {h.by ? ` · by ${h.by}` : ""}
                </p>
                {detail && <p className="font-body text-body-sm text-stone-text">{detail}</p>}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function CustomerCard({ order }) {
  const c = order.customer ?? {};
  return (
    <section className={card}>
      <h2 className={cardTitle}>Customer</h2>
      <div className="flex flex-col gap-0.5">
        <span className="font-label text-label-lg text-deep-teal-text">{c.name}</span>
        {c.email && <a href={`mailto:${c.email}`} className="font-body text-body-sm text-stone-text break-all hover:underline">{c.email}</a>}
        {c.country && <span className="font-body text-body-sm text-stone-text">{c.country}</span>}
      </div>
      {c.phone && (
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-stone/20">
          <a href={`tel:${c.phone}`} className="font-label text-label-md text-ink tabular-nums">{c.phone}</a>
          <a href={order.whatsapp_link || waLink(c.phone)} target="_blank" rel="noreferrer" className="rounded-full bg-mist-teal border border-diamond-teal/50 text-deep-teal-text px-3 py-1 font-label text-label-sm hover:bg-diamond-teal/20">
            WhatsApp
          </a>
        </div>
      )}
      {c.notes && <p className="font-body text-body-sm text-ink/80 border-t border-stone/20 pt-2">Customer note: {c.notes}</p>}
    </section>
  );
}

function DeliveryCard({ order }) {
  const c = order.customer ?? {};
  return (
    <section className={card}>
      <h2 className={cardTitle}>Delivery Address</h2>
      <span className="font-label text-label-md text-deep-teal-text">{c.address || "No address given"}</span>
      <span className="font-body text-body-sm text-stone-text">{[c.city, c.country].filter(Boolean).join(", ")}</span>
      {order.tracking_number && <span className="font-body text-body-sm text-ink">Tracking: {order.tracking_number}</span>}
    </section>
  );
}

function PaymentCard({ order, onPayment, busy }) {
  const method = PAYMENT_LABELS[order.payment] ?? order.payment;
  const ps = order.payment_status ?? "pending";
  const grand = money(order.total, order.currency);
  return (
    <section className={card}>
      <div className="flex items-center justify-between pb-2 border-b border-stone/25 gap-2">
        <h2 className="font-headline text-headline-sm lg:text-headline-md text-ink">Payment</h2>
        <span className="rounded-full bg-mist-teal border border-diamond-teal/40 text-deep-teal-text px-2.5 py-0.5 font-label text-label-sm">{method}</span>
      </div>
      {order.payment === "instapay" ? (
        <>
          {order.payment_ref && (
            <div className="flex justify-between gap-3 font-body text-body-sm">
              <span className="text-stone-text">Reference</span>
              <span className="font-label text-label-md text-deep-teal-text tabular-nums">{order.payment_ref}</span>
            </div>
          )}
          <div className="rounded bg-pearl border border-stone/25 p-2.5 flex items-center gap-3">
            {order.payment_proof && (
              <a href={order.payment_proof} target="_blank" rel="noreferrer" title="Open payment screenshot">
                <img src={order.payment_proof} alt="InstaPay screenshot" className="size-10 rounded object-cover bg-sand" />
              </a>
            )}
            <div className="flex flex-col">
              <span className="font-label text-label-md text-ink">{order.payment_proof ? "Payment screenshot" : `${grand} by InstaPay`}</span>
              <span className={`font-body text-body-sm ${ps === "paid" ? "text-deep-teal-text" : ps === "not_received" ? "text-error" : "text-stone-text"}`}>
                {ps === "paid" ? "Paid" : ps === "not_received" ? "Payment not received" : "Awaiting verification"}
              </span>
            </div>
          </div>
          {ps !== "paid" && (
            <button type="button" onClick={() => onPayment("paid")} disabled={busy} className={`${btnPrimary} w-full`}>Mark as paid</button>
          )}
          {ps !== "not_received" && (
            <button type="button" onClick={() => onPayment("not_received")} disabled={busy} className={`${btnDanger} w-full`}>
              {ps === "paid" ? "Undo: payment not received" : "Payment not received"}
            </button>
          )}
        </>
      ) : (
        <>
          <p className="font-body text-body-sm text-stone-text">Collect {grand} upon delivery.</p>
          {ps === "paid" ? (
            <span className="font-label text-label-md text-deep-teal-text">Cash collected</span>
          ) : (
            order.status === "delivered" && (
              <button type="button" onClick={() => onPayment("paid")} disabled={busy} className={`${btnSecondary} w-full`}>Mark cash collected</button>
            )
          )}
        </>
      )}
    </section>
  );
}

function NotesCard({ order, onSave, busy }) {
  const [text, setText] = useState("");
  const notes = order.notes ?? [];
  const save = async () => {
    if (!text.trim()) return;
    if (await onSave(text.trim())) setText("");
  };
  return (
    <section className={card}>
      <h2 className={cardTitle}>Internal Notes</h2>
      {notes.length ? (
        <ul className="flex flex-col gap-2">
          {notes.map((n, i) => (
            <li key={i} className="rounded bg-pearl border border-stone/20 px-3 py-2">
              <p className="font-body text-body-sm text-ink whitespace-pre-line">{n.text}</p>
              <p className="font-body text-body-sm text-stone-text">{shortWhen(n.at)}{n.by ? ` · ${n.by}` : ""}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded bg-pearl border border-stone/20 px-3 py-3 text-center font-body text-body-sm text-stone-text">No internal notes yet.</p>
      )}
      <textarea
        rows={3}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Write a private note for your team…"
        aria-label="New internal note"
        className={`${input} w-full`}
      />
      <button type="button" onClick={save} disabled={busy || !text.trim()} className="self-end rounded-full bg-onyx text-on-onyx px-4 py-1.5 font-label text-label-md hover:bg-ink disabled:opacity-40">
        Save note
      </button>
    </section>
  );
}

// ---------- actions ----------

function StatusMenu({ current, onPick, disabled }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  const cur = current === "shipped" ? "out_for_delivery" : current;
  const next = nextStatus(current);
  return (
    <div ref={ref} className="relative flex">
      <button type="button" onClick={() => setOpen((o) => !o)} disabled={disabled} aria-expanded={open} className={`${btnPrimary} w-full`}>
        Update status <ChevronDown size={16} />
      </button>
      {open && (
        <ul className="absolute right-0 bottom-full mb-2 lg:bottom-auto lg:top-full lg:mt-2 lg:mb-0 z-40 w-60 rounded-md bg-pearl border border-stone/30 py-1.5 shadow-lg">
          {[...ORDER_FLOW, "cancelled"].map((s) => (
            <li key={s}>
              <button
                type="button"
                disabled={s === cur}
                onClick={() => {
                  setOpen(false);
                  onPick(s);
                }}
                className="w-full text-left px-4 py-2 font-label text-label-md text-ink hover:bg-sand disabled:text-stone-text disabled:hover:bg-transparent flex items-center justify-between gap-2"
              >
                <span>{statusLabel(s)}</span>
                {s === cur && <span className="font-label text-label-sm">current</span>}
                {s === next && <span className="font-label text-label-sm text-deep-teal-text">next</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Modal({ title, children, onCancel }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);
  return (
    <div className="fixed inset-0 z-50 bg-onyx/50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="order-modal-title" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-lg bg-pearl border border-stone/30 p-5 lg:p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between border-b border-stone/25 pb-3">
          <h2 id="order-modal-title" className="font-headline text-headline-sm text-ink">{title}</h2>
          <button type="button" onClick={onCancel} aria-label="Close" className="size-8 rounded-full flex items-center justify-center text-ink hover:bg-sand">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

const Notify = ({ checked, onChange, hasEmail }) => (
  <label className="flex items-center gap-2 font-body text-body-md text-ink">
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} disabled={!hasEmail} className="accent-deep-teal" />
    Notify customer by email{!hasEmail && <span className="text-stone-text"> (no email on this order)</span>}
  </label>
);

function RejectModal({ onReject, onCancel, busy }) {
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const [notify, setNotify] = useState(true);
  return (
    <Modal title="Reject this order?" onCancel={onCancel}>
      <p className="font-body text-body-md text-stone-text">The order is closed and its stock goes back on sale. You can reopen it within 2 days. After that it is deleted for good.</p>
      <label className="flex flex-col gap-1">
        <span className={fieldLabel}>Reason (required)</span>
        <select value={reason} onChange={(e) => setReason(e.target.value)} className={input}>
          <option value="">Choose a reason…</option>
          {REJECT_REASONS.map((r) => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className={fieldLabel}>Message to the customer (optional)</span>
        <textarea rows={3} value={message} onChange={(e) => setMessage(e.target.value)} className={input} />
      </label>
      <Notify checked={notify} onChange={setNotify} hasEmail />
      <div className="flex items-center justify-end gap-3 pt-2">
        <button type="button" onClick={onCancel} className={btnSecondary}>Cancel</button>
        <button
          type="button"
          onClick={() => onReject({ reason, message: message.trim() || null, notify })}
          disabled={!reason || busy}
          className="inline-flex items-center justify-center rounded-full bg-error text-on-error px-5 py-2 font-label text-label-md disabled:opacity-50"
        >
          {busy ? "Rejecting…" : "Reject order"}
        </button>
      </div>
    </Modal>
  );
}

function UpdateModal({ order, initial, onSave, onCancel, busy }) {
  const [status, setStatus] = useState(initial ?? "confirmed");
  const [tracking, setTracking] = useState(order.tracking_number ?? "");
  const [note, setNote] = useState("");
  const hasEmail = !!order.customer?.email;
  const [notify, setNotify] = useState(hasEmail);
  const withTracking = status === "picked_up" || status === "out_for_delivery";
  return (
    <Modal title="Update order status" onCancel={onCancel}>
      <label className="flex flex-col gap-1">
        <span className={fieldLabel}>New status</span>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className={input}>
          {[...ORDER_FLOW, "cancelled"].map((s) => (
            <option key={s} value={s}>{statusLabel(s)}</option>
          ))}
        </select>
      </label>
      {withTracking && (
        <label className="flex flex-col gap-1">
          <span className={fieldLabel}>Tracking number (optional)</span>
          <input value={tracking} onChange={(e) => setTracking(e.target.value)} className={input} />
        </label>
      )}
      <label className="flex flex-col gap-1">
        <span className={fieldLabel}>Note (optional, shown in the timeline)</span>
        <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} className={input} />
      </label>
      <Notify checked={notify} onChange={setNotify} hasEmail={hasEmail} />
      <div className="flex items-center justify-end gap-3 pt-2">
        <button type="button" onClick={onCancel} className={btnSecondary}>Cancel</button>
        <button
          type="button"
          onClick={() => onSave({ status, note: note.trim() || null, tracking_number: withTracking ? tracking.trim() || null : undefined, notify: hasEmail && notify })}
          disabled={busy || status === order.status}
          className={btnPrimary}
        >
          {busy ? "Saving…" : "Save"}
        </button>
      </div>
    </Modal>
  );
}

function EditModal({ order, onSave, onCancel, busy }) {
  const c = order.customer ?? {};
  const [f, setF] = useState({
    name: c.name ?? "", phone: c.phone ?? "", email: c.email ?? "", address: c.address ?? "",
    city: c.city ?? "", country: c.country ?? "", shipping: order.shipping ?? "",
  });
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));
  const save = () => {
    const { shipping, ...rest } = f;
    const customer = { ...c, ...Object.fromEntries(Object.entries(rest).map(([k, v]) => [k, v.trim() || null])) };
    onSave({ customer, shipping: shipping === "" ? null : Number(shipping) });
  };
  return (
    <Modal title="Edit order" onCancel={onCancel}>
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1"><span className={fieldLabel}>Name</span><input value={f.name} onChange={set("name")} className={input} /></label>
        <label className="flex flex-col gap-1"><span className={fieldLabel}>Phone</span><input value={f.phone} onChange={set("phone")} className={input} /></label>
        <label className="flex flex-col gap-1 col-span-2"><span className={fieldLabel}>Email</span><input type="email" value={f.email} onChange={set("email")} className={input} /></label>
        <label className="flex flex-col gap-1 col-span-2"><span className={fieldLabel}>Address</span><input value={f.address} onChange={set("address")} className={input} /></label>
        <label className="flex flex-col gap-1"><span className={fieldLabel}>City / area</span><input value={f.city} onChange={set("city")} className={input} /></label>
        <label className="flex flex-col gap-1"><span className={fieldLabel}>Country</span><input value={f.country} onChange={set("country")} className={input} /></label>
        <label className="flex flex-col gap-1 col-span-2">
          <span className={fieldLabel}>Shipping fee ({order.currency}, empty = to confirm)</span>
          <input type="number" min="0" value={f.shipping} onChange={set("shipping")} className={`${input} tabular-nums`} />
        </label>
      </div>
      <div className="flex items-center justify-end gap-3 pt-2">
        <button type="button" onClick={onCancel} className={btnSecondary}>Cancel</button>
        <button type="button" onClick={save} disabled={busy || !f.name.trim() || !f.phone.trim()} className={btnPrimary}>{busy ? "Saving…" : "Save"}</button>
      </div>
    </Modal>
  );
}
