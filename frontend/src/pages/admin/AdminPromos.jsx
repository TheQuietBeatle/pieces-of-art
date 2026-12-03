import { useEffect, useState } from "react";
import { fetchPromos, createPromo, updatePromo, deletePromo } from "../../api/admin";
import { useCategories } from "../../hooks/useCategories";
import AdminListPage from "../../components/admin/AdminListPage";
import EditorShell from "../../components/admin/EditorShell";
import ScopePicker from "../../components/admin/ScopePicker";
import { fieldLabel, input, money, shortDate } from "../../components/admin/adminUi";
import { num, str, toLocalInput, fromLocalInput, scopeText } from "../../components/admin/formUtils";

const EMPTY = {
  code: "", kind: "percent", value: "", value_usd: "", min_subtotal: "", min_subtotal_usd: "", max_uses: "",
  scope: "all", categories: [], product_ids: [], starts_at: "", expires_at: "", active: true, note: "",
};

function PromoEditor({ item, onSave, ...rest }) {
  const isNew = !item?.id;
  const toForm = (p) => ({
    ...EMPTY,
    ...p,
    value: str(p?.value), value_usd: str(p?.value_usd), min_subtotal: str(p?.min_subtotal),
    min_subtotal_usd: str(p?.min_subtotal_usd), max_uses: str(p?.max_uses),
    starts_at: toLocalInput(p?.starts_at), expires_at: toLocalInput(p?.expires_at), note: p?.note ?? "",
    categories: p?.categories ?? [], product_ids: p?.product_ids ?? [],
  });
  const [f, setF] = useState(() => toForm(item));
  useEffect(() => setF(toForm(item)), [item]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  const submit = () =>
    onSave({
      code: f.code.trim().toUpperCase(),
      kind: f.kind,
      value: num(f.value),
      value_usd: num(f.value_usd),
      min_subtotal: num(f.min_subtotal) ?? 0,
      min_subtotal_usd: num(f.min_subtotal_usd) ?? 0,
      max_uses: num(f.max_uses),
      scope: f.scope,
      categories: f.categories,
      product_ids: f.product_ids,
      starts_at: fromLocalInput(f.starts_at),
      expires_at: fromLocalInput(f.expires_at),
      active: f.active,
      note: f.note.trim() || null,
    });

  const percent = f.kind === "percent";
  return (
    <EditorShell
      title={isNew ? "New promo code" : `Edit · ${item.code}`}
      isNew={isNew}
      deleteName={`code ${item?.code}`}
      onSubmit={submit}
      canSave={!!f.code.trim() && f.value !== ""}
      {...rest}
    >
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1">
          <span className={fieldLabel}>Code</span>
          <input value={f.code} onChange={(e) => setF((s) => ({ ...s, code: e.target.value.toUpperCase() }))} placeholder="WELCOME10" className={`${input} uppercase`} />
        </label>
        <label className="flex flex-col gap-1">
          <span className={fieldLabel}>Type</span>
          <select value={f.kind} onChange={set("kind")} className={input}>
            <option value="percent">% off</option>
            <option value="fixed">Fixed amount off</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className={fieldLabel}>{percent ? "Percent off" : "Amount off (EGP)"}</span>
          <input type="number" min="0" value={f.value} onChange={set("value")} placeholder={percent ? "10" : "100"} className={`${input} tabular-nums`} />
        </label>
        {!percent && (
          <label className="flex flex-col gap-1">
            <span className={fieldLabel}>Amount off (USD)</span>
            <input type="number" min="0" value={f.value_usd} onChange={set("value_usd")} className={`${input} tabular-nums`} />
          </label>
        )}
        <label className="flex flex-col gap-1">
          <span className={fieldLabel}>Minimum order (EGP)</span>
          <input type="number" min="0" value={f.min_subtotal} onChange={set("min_subtotal")} placeholder="0" className={`${input} tabular-nums`} />
        </label>
        <label className="flex flex-col gap-1">
          <span className={fieldLabel}>Minimum order (USD)</span>
          <input type="number" min="0" value={f.min_subtotal_usd} onChange={set("min_subtotal_usd")} placeholder="0" className={`${input} tabular-nums`} />
        </label>
        <label className="flex flex-col gap-1">
          <span className={fieldLabel}>Max uses</span>
          <input type="number" min="1" value={f.max_uses} onChange={set("max_uses")} placeholder="Unlimited" className={`${input} tabular-nums`} />
        </label>
        <div />
        <label className="flex flex-col gap-1">
          <span className={fieldLabel}>Starts</span>
          <input type="datetime-local" value={f.starts_at} onChange={set("starts_at")} className={input} />
        </label>
        <label className="flex flex-col gap-1">
          <span className={fieldLabel}>Expires</span>
          <input type="datetime-local" value={f.expires_at} onChange={set("expires_at")} className={input} />
        </label>
      </div>
      <ScopePicker scope={f.scope} categories={f.categories} productIds={f.product_ids} onChange={(patch) => setF((s) => ({ ...s, ...patch }))} />
      <label className="flex flex-col gap-1">
        <span className={fieldLabel}>Note (only you see this)</span>
        <input value={f.note} onChange={set("note")} placeholder="Instagram giveaway" className={input} />
      </label>
      <label className="flex items-center gap-2 font-label text-label-sm text-ink">
        <input type="checkbox" checked={f.active} onChange={set("active")} className="accent-deep-teal" /> Active
      </label>
    </EditorShell>
  );
}

const Active = ({ on }) => (
  <span className={`rounded-full px-2.5 py-0.5 font-label text-label-sm ${on ? "bg-mist-teal text-deep-teal-text" : "bg-sand text-stone-text"}`}>
    {on ? "Active" : "Off"}
  </span>
);

export default function AdminPromos() {
  const categories = useCategories();
  const catName = Object.fromEntries(categories.map((c) => [c.slug, c.name]));
  return (
    <AdminListPage
      title="Promo codes"
      subtitle="Codes customers type at checkout."
      addLabel="+ New code"
      emptyText="No promo codes yet."
      load={fetchPromos}
      create={createPromo}
      update={updatePromo}
      remove={deletePromo}
      Editor={PromoEditor}
      columns={[
        { label: "Code", render: (p) => <span className="font-label text-label-md">{p.code}</span> },
        { label: "Discount", render: (p) => (p.kind === "percent" ? `${p.value}% off` : `${money(p.value)} off`), className: "whitespace-nowrap" },
        { label: "Applies to", render: (p) => scopeText(p, catName), className: "hidden sm:table-cell" },
        { label: "Used", render: (p) => `${p.used_count ?? 0}${p.max_uses ? ` / ${p.max_uses}` : ""}`, className: "tabular-nums" },
        { label: "Expires", render: (p) => (p.expires_at ? shortDate(p.expires_at) : "Never"), className: "hidden sm:table-cell" },
        { label: "Status", render: (p) => <Active on={p.active} /> },
      ]}
    />
  );
}
export { Active };
