import { useEffect, useState } from "react";
import { useCategories } from "../../hooks/useCategories";
import { fetchAdminProducts } from "../../api/admin";
import { fieldLabel, input } from "./adminUi";

// "Applies to": everything, some categories, or some products.
export default function ScopePicker({ scope, categories = [], productIds = [], onChange }) {
  const allCategories = useCategories();
  const [products, setProducts] = useState([]);
  useEffect(() => {
    if (scope !== "products" || products.length) return;
    fetchAdminProducts().then(setProducts).catch(() => {});
  }, [scope, products.length]);

  const toggle = (list, v) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-col gap-1">
        <span className={fieldLabel}>Applies to</span>
        <select value={scope} onChange={(e) => onChange({ scope: e.target.value })} className={input}>
          <option value="all">Everything</option>
          <option value="category">Some categories</option>
          <option value="products">Some products</option>
        </select>
      </label>
      {scope === "category" && (
        <div className="flex flex-wrap gap-2">
          {allCategories.map((c) => {
            const on = categories.includes(c.slug);
            return (
              <button
                key={c.slug}
                type="button"
                onClick={() => onChange({ categories: toggle(categories, c.slug) })}
                aria-pressed={on}
                className={`rounded-full border px-3 py-1 font-label text-label-sm ${on ? "bg-deep-teal text-on-deep-teal border-deep-teal" : "bg-white border-stone/40 text-ink"}`}
              >
                {c.name}
              </button>
            );
          })}
        </div>
      )}
      {scope === "products" && (
        <div className="max-h-48 overflow-y-auto rounded bg-white border border-stone/40 divide-y divide-stone/15">
          {!products.length && <p className="p-3 font-body text-body-sm text-stone-text">Loading products…</p>}
          {products.map((p) => (
            <label key={p.id} className="flex items-center gap-2 px-3 py-2 font-body text-body-sm text-ink cursor-pointer">
              <input type="checkbox" checked={productIds.includes(p.id)} onChange={() => onChange({ product_ids: toggle(productIds, p.id) })} className="accent-deep-teal" />
              <img src={p.pic} alt="" className="size-7 rounded object-contain bg-sand" />
              <span className="truncate">{p.name}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
