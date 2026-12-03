import { useEffect, useState } from "react";
import { fetchOffers, createOffer, updateOffer, deleteOffer } from "../../api/admin";
import { useCategories } from "../../hooks/useCategories";
import AdminListPage from "../../components/admin/AdminListPage";
import EditorShell from "../../components/admin/EditorShell";
import ScopePicker from "../../components/admin/ScopePicker";
import { fieldLabel, input, shortDate } from "../../components/admin/adminUi";
import { num, str, toLocalInput, fromLocalInput, scopeText } from "../../components/admin/formUtils";
import { Active } from "./AdminPromos";

const EMPTY = {
  name: "", name_ar: "", kind: "buy_x_get_y", buy_qty: "2", free_qty: "1", percent: "",
  scope: "all", categories: [], product_ids: [], exclude_categories: [], starts_at: "", ends_at: "", active: true, priority: "0", badge: "",
};

export const offerText = (o) =>
  o.kind === "percent_off" ? `${o.percent}% off` : `Buy ${o.buy_qty} get ${o.free_qty} free`;

function ExcludeCategories({ value, onChange }) {
  const categories = useCategories();
  return (
    <div className="flex flex-col gap-2">
      <span className={fieldLabel}>Not for these categories</span>
      <div className="flex flex-wrap gap-2">
        {categories.map((c) => {
          const on = value.includes(c.slug);
          return (
            <button
              key={c.slug}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? value.filter((x) => x !== c.slug) : [...value, c.slug])}
              className={`rounded-full border px-3 py-1 font-label text-label-sm ${on ? "bg-error text-on-error border-error" : "bg-white border-stone/40 text-ink"}`}
            >
              {c.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function OfferEditor({ item, onSave, ...rest }) {
  const isNew = !item?.id;
  const toForm = (o) => ({
    ...EMPTY,
    ...o,
    name_ar: o?.name_ar ?? "", badge: o?.badge ?? "",
    buy_qty: str(o?.buy_qty ?? EMPTY.buy_qty), free_qty: str(o?.free_qty ?? EMPTY.free_qty),
    percent: str(o?.percent), priority: str(o?.priority ?? 0),
    starts_at: toLocalInput(o?.starts_at), ends_at: toLocalInput(o?.ends_at),
    categories: o?.categories ?? [], product_ids: o?.product_ids ?? [], exclude_categories: o?.exclude_categories ?? [],
  });
  const [f, setF] = useState(() => toForm(item));
  useEffect(() => setF(toForm(item)), [item]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  const bxgy = f.kind === "buy_x_get_y";

  const submit = () =>
    onSave({
      name: f.name.trim(),
      name_ar: f.name_ar.trim() || null,
      kind: f.kind,
      buy_qty: num(f.buy_qty) ?? 0,
      free_qty: num(f.free_qty) ?? 0,
      percent: num(f.percent) ?? 0,
      scope: f.scope,
      categories: f.categories,
      product_ids: f.product_ids,
      exclude_categories: f.exclude_categories,
      starts_at: fromLocalInput(f.starts_at),
      ends_at: fromLocalInput(f.ends_at),
      active: f.active,
      priority: num(f.priority) ?? 0,
      badge: f.badge.trim() || null,
    });

  return (
    <EditorShell
      title={isNew ? "New offer" : `Edit · ${item.name}`}
      isNew={isNew}
      deleteName={`"${item?.name}"`}
      onSubmit={submit}
      canSave={!!f.name.trim() && (bxgy ? f.buy_qty && f.free_qty : f.percent)}
      {...rest}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="flex flex-col gap-1">
          <span className={fieldLabel}>Name (EN)</span>
          <input value={f.name} onChange={set("name")} placeholder="Buy 2 get 1 free on bracelets" className={input} />
        </label>
        <label className="flex flex-col gap-1" dir="rtl">
          <span className={fieldLabel}>الاسم (AR)</span>
          <input value={f.name_ar} onChange={set("name_ar")} className={`${input} font-arabic`} />
        </label>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <label className="flex flex-col gap-1 col-span-3 sm:col-span-1">
          <span className={fieldLabel}>Type</span>
          <select value={f.kind} onChange={set("kind")} className={input}>
            <option value="buy_x_get_y">Buy X get Y free</option>
            <option value="percent_off">% off</option>
          </select>
        </label>
        {bxgy ? (
          <>
            <label className="flex flex-col gap-1">
              <span className={fieldLabel}>Buy</span>
              <input type="number" min="1" value={f.buy_qty} onChange={set("buy_qty")} className={`${input} tabular-nums`} />
            </label>
            <label className="flex flex-col gap-1">
              <span className={fieldLabel}>Get free</span>
              <input type="number" min="1" value={f.free_qty} onChange={set("free_qty")} className={`${input} tabular-nums`} />
            </label>
          </>
        ) : (
          <label className="flex flex-col gap-1">
            <span className={fieldLabel}>Percent off</span>
            <input type="number" min="1" max="100" value={f.percent} onChange={set("percent")} className={`${input} tabular-nums`} />
          </label>
        )}
      </div>
      {bxgy && <p className="font-body text-body-sm text-stone-text -mt-2">The cheapest items in the group are the free ones.</p>}
      <ScopePicker scope={f.scope} categories={f.categories} productIds={f.product_ids} onChange={(patch) => setF((s) => ({ ...s, ...patch }))} />
      <ExcludeCategories value={f.exclude_categories} onChange={(v) => setF((s) => ({ ...s, exclude_categories: v }))} />
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1">
          <span className={fieldLabel}>Starts</span>
          <input type="datetime-local" value={f.starts_at} onChange={set("starts_at")} className={input} />
        </label>
        <label className="flex flex-col gap-1">
          <span className={fieldLabel}>Ends</span>
          <input type="datetime-local" value={f.ends_at} onChange={set("ends_at")} className={input} />
        </label>
        <label className="flex flex-col gap-1">
          <span className={fieldLabel}>Badge on products</span>
          <input value={f.badge} onChange={set("badge")} placeholder="Buy 2 get 1" className={input} />
        </label>
        <label className="flex flex-col gap-1">
          <span className={fieldLabel}>Priority (higher wins)</span>
          <input type="number" value={f.priority} onChange={set("priority")} className={`${input} tabular-nums`} />
        </label>
      </div>
      <label className="flex items-center gap-2 font-label text-label-sm text-ink">
        <input type="checkbox" checked={f.active} onChange={set("active")} className="accent-deep-teal" /> Active
      </label>
    </EditorShell>
  );
}

export default function AdminOffers() {
  const categories = useCategories();
  const catName = Object.fromEntries(categories.map((c) => [c.slug, c.name]));
  return (
    <AdminListPage
      title="Offers"
      subtitle="Automatic deals applied in the bag, like buy 2 get 1 free."
      addLabel="+ New offer"
      emptyText="No offers yet."
      load={fetchOffers}
      create={createOffer}
      update={updateOffer}
      remove={deleteOffer}
      Editor={OfferEditor}
      columns={[
        { label: "Offer", render: (o) => <span className="font-label text-label-md">{o.name}</span> },
        { label: "Deal", render: offerText, className: "whitespace-nowrap" },
        {
          label: "Applies to",
          render: (o) =>
            scopeText(o, catName) +
            ((o.exclude_categories ?? []).length || (o.exclude_product_ids ?? []).length ? " (with exclusions)" : ""),
          className: "hidden sm:table-cell",
        },
        { label: "Ends", render: (o) => (o.ends_at ? shortDate(o.ends_at) : "No end"), className: "hidden sm:table-cell" },
        { label: "Status", render: (o) => <Active on={o.active} /> },
      ]}
    />
  );
}
