import { useEffect, useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { useCategories } from "../../hooks/useCategories";
import { fieldLabel, input, primaryBtn } from "./adminUi";

const EMPTY = {
  name: "", name_ar: "", desc: "", desc_ar: "",
  price: "", price_usd: "", compare_at_price: "", compare_at_price_usd: "",
  category: "", gender: "", material: "", size: "", badge: "",
  pic: "", pics: "", tags: "",
  variants: [], customizations: [],
  in_stock: true, featured: false, is_active: true,
};

// backend product -> form strings
function toForm(p) {
  if (!p) return { ...EMPTY };
  const str = (v) => (v == null ? "" : String(v));
  return {
    ...EMPTY,
    ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, p[k] ?? EMPTY[k]])),
    price: str(p.price), price_usd: str(p.price_usd),
    compare_at_price: str(p.compare_at_price), compare_at_price_usd: str(p.compare_at_price_usd),
    pics: (p.pics ?? []).join("\n"),
    tags: (p.tags ?? []).join(", "),
    variants: (p.variants ?? []).map((v) => ({ name: v.name ?? "", stock: str(v.stock), pic: v.pic ?? "" })),
    customizations: (p.customizations ?? []).map((c) => ({ ...c })),
  };
}

const num = (v) => (v === "" || v == null ? null : Number(v));
const slug = (s) => s.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");

// form -> backend body
function toBody(f) {
  return {
    name: f.name.trim(),
    name_ar: f.name_ar.trim() || null,
    desc: f.desc.trim(),
    desc_ar: f.desc_ar.trim() || null,
    price: num(f.price), price_usd: num(f.price_usd),
    compare_at_price: num(f.compare_at_price), compare_at_price_usd: num(f.compare_at_price_usd),
    category: f.category,
    gender: f.gender || null,
    material: f.material.trim() || null,
    size: f.size.trim() || null,
    badge: f.badge.trim() || null,
    pic: f.pic.trim(),
    pics: f.pics.split(/[\n,]/).map((s) => s.trim()).filter(Boolean),
    tags: f.tags.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean),
    variants: f.variants
      .filter((v) => v.name.trim())
      .map((v) => ({ name: v.name.trim().toLowerCase(), stock: num(v.stock), pic: v.pic.trim() || null })),
    customizations: f.customizations
      .filter((c) => c.label?.trim())
      .map((c) => ({
        ...c,
        key: c.key || slug(c.label),
        label: c.label.trim(),
        extra_price: num(c.extra_price),
        extra_price_usd: num(c.extra_price_usd),
      })),
    in_stock: f.in_stock,
    featured: f.featured,
    is_active: f.is_active,
  };
}

function Field({ label, children, className = "", dir }) {
  return (
    <label className={`flex flex-col gap-1 ${className}`} dir={dir}>
      <span className={fieldLabel}>{label}</span>
      {children}
    </label>
  );
}

export default function ProductEditor({ product, onSave, onDelete, onClose, busy, error }) {
  const categories = useCategories();
  const [f, setF] = useState(() => toForm(product));
  useEffect(() => setF(toForm(product)), [product]);

  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  const setRow = (list, i, k, v) => setF((s) => ({ ...s, [list]: s[list].map((r, j) => (j === i ? { ...r, [k]: v } : r)) }));
  const addRow = (list, row) => setF((s) => ({ ...s, [list]: [...s[list], row] }));
  const delRow = (list, i) => setF((s) => ({ ...s, [list]: s[list].filter((_, j) => j !== i) }));

  const isNew = !product?.id;
  const missing = !f.name.trim() ? "a name" : !f.category ? "a category" : !f.pic.trim() ? "a main photo" : null;

  const submit = (e) => {
    e.preventDefault();
    if (!missing) onSave(toBody(f));
  };

  const confirmDelete = () => {
    // eslint-disable-next-line no-alert
    if (window.confirm(`Delete "${product.name}"? This can't be undone.`)) onDelete();
  };

  return (
    <form onSubmit={submit} className="rounded-md bg-sand border border-stone/30 p-4 lg:p-6 flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3 border-b border-stone/25 pb-3">
        <h2 className="font-headline text-headline-md text-ink min-w-0 truncate">
          {isNew ? "Add product" : `Edit · ${product.name}`}
        </h2>
        <div className="flex items-center gap-2 shrink-0">
          {!isNew && (
            <button type="button" onClick={confirmDelete} disabled={busy} className="rounded-full bg-error text-on-error px-3.5 py-1 font-label text-label-sm disabled:opacity-50">
              Delete
            </button>
          )}
          <button type="button" onClick={onClose} aria-label="Close editor" className="size-8 flex items-center justify-center text-stone-text hover:text-ink">
            <X size={18} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Name (EN)"><input value={f.name} onChange={set("name")} className={input} /></Field>
        <Field label="الاسم (AR)" dir="rtl"><input value={f.name_ar} onChange={set("name_ar")} className={`${input} font-arabic`} /></Field>
        <Field label="Description (EN)"><textarea rows={3} value={f.desc} onChange={set("desc")} className={input} /></Field>
        <Field label="الوصف (AR)" dir="rtl"><textarea rows={3} value={f.desc_ar} onChange={set("desc_ar")} className={`${input} font-arabic`} /></Field>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Field label="Price (EGP)"><input type="number" min="0" value={f.price} onChange={set("price")} placeholder="On request" className={`${input} tabular-nums`} /></Field>
        <Field label="Price (USD, separate)"><input type="number" min="0" value={f.price_usd} onChange={set("price_usd")} className={`${input} tabular-nums`} /></Field>
        <Field label="Old price (EGP)"><input type="number" min="0" value={f.compare_at_price} onChange={set("compare_at_price")} className={`${input} tabular-nums`} /></Field>
        <Field label="Old price (USD)"><input type="number" min="0" value={f.compare_at_price_usd} onChange={set("compare_at_price_usd")} className={`${input} tabular-nums`} /></Field>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <Field label="Category">
          <select value={f.category} onChange={set("category")} className={input}>
            <option value="">Choose…</option>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>{c.name}</option>
            ))}
          </select>
        </Field>
        <Field label="Gender">
          <select value={f.gender ?? ""} onChange={set("gender")} className={input}>
            <option value="">Not set</option>
            <option value="women">Women</option>
            <option value="men">Men</option>
            <option value="unisex">Unisex</option>
          </select>
        </Field>
        <Field label="Material"><input value={f.material ?? ""} onChange={set("material")} placeholder="Stainless steel" className={input} /></Field>
        <Field label="Size"><input value={f.size ?? ""} onChange={set("size")} placeholder="100 ml" className={input} /></Field>
        <Field label="Badge"><input value={f.badge ?? ""} onChange={set("badge")} placeholder="New" className={input} /></Field>
        <Field label="Tags (comma separated)"><input value={f.tags} onChange={set("tags")} placeholder="gold, gift, minimal" className={input} /></Field>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Main photo">
          <div className="flex gap-2 items-center">
            {f.pic && <img src={f.pic} alt="" className="size-10 rounded object-contain bg-pearl shrink-0" />}
            <input value={f.pic} onChange={set("pic")} placeholder="/images/name.jpg" className={`${input} flex-1 min-w-0`} />
          </div>
        </Field>
        <Field label="More photos (one per line)"><textarea rows={2} value={f.pics} onChange={set("pics")} className={input} /></Field>
      </div>

      {/* Variants + Customization */}
      <div className="rounded bg-pearl border border-stone/25 p-3 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="font-label text-label-sm text-deep-teal-text">Variants (e.g. gold / silver)</span>
          <button type="button" onClick={() => addRow("variants", { name: "", stock: "", pic: "" })} className="flex items-center gap-1 font-label text-label-sm text-deep-teal-text">
            <Plus size={14} /> Add
          </button>
        </div>
        {f.variants.map((v, i) => (
          <div key={i} className="grid grid-cols-[minmax(0,1fr)_4.5rem_minmax(0,1.5fr)_auto] gap-2 items-center">
            <input value={v.name} onChange={(e) => setRow("variants", i, "name", e.target.value)} placeholder="gold" aria-label="Variant name" className={`${input} min-w-0 w-full`} />
            <input type="number" min="0" value={v.stock} onChange={(e) => setRow("variants", i, "stock", e.target.value)} placeholder="Stock" aria-label="Stock" className={`${input} min-w-0 w-full tabular-nums`} />
            <input value={v.pic} onChange={(e) => setRow("variants", i, "pic", e.target.value)} placeholder="/images/photo.jpg" aria-label="Variant photo" className={`${input} min-w-0 w-full`} />
            <button type="button" onClick={() => delRow("variants", i)} aria-label="Remove variant" className="text-stone-text hover:text-error"><Trash2 size={16} /></button>
          </div>
        ))}

        <div className="flex items-center justify-between border-t border-stone/20 pt-3">
          <span className="font-label text-label-sm text-deep-teal-text">Customization (name / photo from customer, optional extra cost)</span>
          <button type="button" onClick={() => addRow("customizations", { key: "", type: "text", label: "", required: true })} className="flex items-center gap-1 font-label text-label-sm text-deep-teal-text">
            <Plus size={14} /> Add
          </button>
        </div>
        {f.customizations.map((c, i) => (
          <div key={i} className="grid grid-cols-[minmax(0,1.5fr)_5.5rem_auto_auto] gap-2 items-center">
            <input value={c.label ?? ""} onChange={(e) => setRow("customizations", i, "label", e.target.value)} placeholder="Name on the necklace" aria-label="Field label" className={`${input} min-w-0 w-full`} />
            <select value={c.type} onChange={(e) => setRow("customizations", i, "type", e.target.value)} aria-label="Field type" className={`${input} min-w-0 w-full`}>
              <option value="text">Text</option>
              <option value="image">Photo</option>
            </select>
            <label className="flex items-center gap-1 font-label text-label-sm text-ink">
              <input type="checkbox" checked={!!c.required} onChange={(e) => setRow("customizations", i, "required", e.target.checked)} /> Required
            </label>
            <button type="button" onClick={() => delRow("customizations", i)} aria-label="Remove field" className="text-stone-text hover:text-error"><Trash2 size={16} /></button>
            <div className="col-span-4 grid grid-cols-2 gap-2 -mt-1 mb-1">
              <input type="number" min="0" value={c.extra_price ?? ""} onChange={(e) => setRow("customizations", i, "extra_price", e.target.value)} placeholder="Extra cost EGP (if filled)" aria-label="Extra cost EGP" className={`${input} min-w-0 w-full tabular-nums`} />
              <input type="number" min="0" value={c.extra_price_usd ?? ""} onChange={(e) => setRow("customizations", i, "extra_price_usd", e.target.value)} placeholder="Extra cost USD" aria-label="Extra cost USD" className={`${input} min-w-0 w-full tabular-nums`} />
            </div>
          </div>
        ))}
      </div>

      {error && <p className="font-body text-body-sm text-error">{error}</p>}

      <div className="flex items-center justify-between gap-3 flex-wrap pt-2 border-t border-stone/25">
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 font-label text-label-sm text-ink">
            <input type="checkbox" checked={f.in_stock} onChange={set("in_stock")} className="accent-deep-teal" /> In stock
          </label>
          <label className="flex items-center gap-2 font-label text-label-sm text-ink">
            <input type="checkbox" checked={f.featured} onChange={set("featured")} className="accent-deep-teal" /> Featured
          </label>
          <label className="flex items-center gap-2 font-label text-label-sm text-ink">
            <input type="checkbox" checked={f.is_active} onChange={set("is_active")} className="accent-deep-teal" /> Visible on site
          </label>
        </div>
        <button type="submit" disabled={busy || !!missing} title={missing ? `Add ${missing} first` : undefined} className={`${primaryBtn} px-6`}>
          {busy ? "Saving…" : isNew ? "Add product" : "Save product"}
        </button>
      </div>
      {missing && <p className="font-body text-body-sm text-stone-text -mt-2 text-right">Needs {missing}.</p>}
    </form>
  );
}
