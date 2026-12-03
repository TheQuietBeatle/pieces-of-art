import { useMemo, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { PackagePlus, Pencil, Star, X } from "lucide-react";
import { fetchAdminProducts, updateProduct } from "../../api/admin";
import { useAdminData } from "../../hooks/useAdminData";
import { useCategories } from "../../hooks/useCategories";
import PageHeader from "../../components/admin/PageHeader";
import Notice from "../../components/admin/Notice";
import { input, panel, pillInput, primaryBtn, th } from "../../components/admin/adminUi";

// Until the admin endpoint exists, list what the shop API returns (read-only).
async function loadProducts() {
  try {
    return { list: await fetchAdminProducts(), readOnly: false };
  } catch (e) {
    if (e.status !== 404 && e.status !== 405) throw e;
    const res = await fetch("/api/products?limit=500");
    if (!res.ok) throw e;
    return { list: await res.json(), readOnly: true };
  }
}

const stockOf = (p) => {
  const counts = (p.variants ?? []).map((v) => v.stock).filter((n) => n != null);
  if (counts.length) return counts.reduce((a, b) => a + b, 0);
  return p.stock ?? null;
};

function StockPill({ p }) {
  const n = stockOf(p);
  if (p.is_active === false)
    return <span className="rounded-full bg-sand text-stone-text border border-stone/30 px-2.5 py-0.5 font-label text-label-sm whitespace-nowrap">Hidden</span>;
  if (!p.in_stock || n === 0)
    return <span className="rounded-full bg-error text-on-error px-2.5 py-0.5 font-label text-label-sm whitespace-nowrap">Out{n != null ? ` (${n})` : ""}</span>;
  if (n != null && n <= 2)
    return <span className="rounded-full bg-sand border border-error/40 text-error px-2.5 py-0.5 font-label text-label-sm tabular-nums whitespace-nowrap">{n} left</span>;
  return (
    <span className="rounded-full bg-mist-teal text-deep-teal-text px-2.5 py-0.5 font-label text-label-sm tabular-nums whitespace-nowrap">
      {n != null ? `${n} left` : "In stock"}
    </span>
  );
}

const LOW = 2; // same threshold as the dashboard "Low stock" KPI
const stockState = (p) => {
  const n = stockOf(p);
  if (!p.in_stock || n === 0) return "out";
  const lowVariant = (p.variants ?? []).some((v) => v.stock != null && v.stock <= LOW);
  if (lowVariant || (n != null && n <= LOW)) return "low";
  return "ok";
};
const FILTERS = [
  { key: "", label: "All" },
  { key: "low", label: "Low stock" },
  { key: "out", label: "Sold out" },
];

// Admin products may come back with id or _id.
const pid = (p) => p.id ?? p._id;

const priceText = (p) =>
  `${p.price != null ? Number(p.price).toLocaleString("en-US") : "–"} / ${p.price_usd != null ? `$${p.price_usd}` : "–"}`;

export default function AdminProducts() {
  const [params, setParams] = useSearchParams();
  const stockFilter = params.get("stock") ?? "";
  const setStockFilter = (k) => setParams(k ? { stock: k } : {}, { replace: true });
  const [restocking, setRestocking] = useState(null);
  const [notice, setNotice] = useState("");
  const navigate = useNavigate();
  const { data, error, loading, setData } = useAdminData(loadProducts);
  const categories = useCategories();
  const catName = Object.fromEntries(categories.map((c) => [c.slug, c.name]));
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");

  const list = data?.list ?? [];
  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return list.filter(
      (p) =>
        (!cat || p.category === cat) &&
        (!term || `${p.name} ${p.name_ar ?? ""} ${p.sku ?? ""}`.toLowerCase().includes(term)) &&
        (!stockFilter || stockState(p) === stockFilter || (stockFilter === "low" && stockState(p) === "out"))
    );
  }, [list, q, cat, stockFilter]);
  const counts = useMemo(
    () => ({ low: list.filter((p) => stockState(p) !== "ok").length, out: list.filter((p) => stockState(p) === "out").length }),
    [list]
  );

  const onRestocked = (id, changes) => {
    setData((d) => ({ ...d, list: d.list.map((p) => (pid(p) === id ? { ...p, ...changes } : p)) }));
    setRestocking(null);
    setNotice("Stock updated.");
  };

  // old ?edit=<id> / ?new=1 links now open the full-page editor
  if (params.get("edit")) return <Navigate to={`/admin/products/${params.get("edit")}`} replace />;
  if (params.get("new") === "1") return <Navigate to="/admin/products/new" replace />;

  const open = (id) => navigate(`/admin/products/${id}`);

  return (
    <>
      <PageHeader title="Products" subtitle="Manage jewelry and perfumes, Arabic copy, and separate EGP / USD prices.">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products…" className={`${pillInput} w-full sm:w-56`} />
        <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Filter by category" className={`${pillInput} font-label text-label-md`}>
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>{c.name}</option>
          ))}
        </select>
        <Link to="/admin/products/new" className={primaryBtn}>+ Add product</Link>
      </PageHeader>

      {error && <Notice tone="error">{error.message}</Notice>}
      {data?.readOnly && (
        <Notice>Showing the shop's products. Saving and deleting will work once the admin part of the backend is added.</Notice>
      )}

      <div className="flex items-center gap-2 flex-wrap" role="group" aria-label="Filter by stock">
        {FILTERS.map((x) => (
          <button
            key={x.key}
            type="button"
            onClick={() => setStockFilter(x.key)}
            aria-pressed={stockFilter === x.key}
            className={`rounded-full border px-4 py-1.5 font-label text-label-md ${
              stockFilter === x.key ? "bg-onyx text-on-onyx border-onyx" : "bg-pearl text-ink border-stone/40 hover:border-diamond-teal"
            }`}
          >
            {x.label}
            {x.key && <span className={`ml-1.5 tabular-nums ${counts[x.key] && stockFilter !== x.key ? "text-error" : ""}`}>{counts[x.key]}</span>}
          </button>
        ))}
      </div>
      {notice && <Notice>{notice}</Notice>}

      {!loading && !shown.length && !error && <Notice>{stockFilter ? "Nothing needs restocking here." : "No products found."}</Notice>}
      {shown.length > 0 && (
        <div className={`${panel} overflow-x-auto`}>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-sand/60 border-b border-stone/25 text-stone-text">
                <th className={th}>Product</th>
                <th className={th}>EGP / USD</th>
                <th className={th}>Stock</th>
                <th className={`${th} hidden sm:table-cell`}>Featured</th>
                <th className={th}><span className="sr-only">Edit</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone/20">
              {shown.map((p) => (
                <tr key={pid(p)} onClick={() => open(pid(p))} className="group cursor-pointer hover:bg-sand/40">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <img src={p.pic} alt="" className="size-11 rounded object-contain bg-sand shrink-0" />
                      <div className="min-w-0">
                        <Link
                          to={`/admin/products/${pid(p)}`}
                          onClick={(e) => e.stopPropagation()}
                          className="block text-left font-headline text-headline-sm text-ink line-clamp-2 group-hover:text-deep-teal-text underline-offset-4 hover:underline"
                        >
                          {p.name}
                        </Link>
                        <span className="font-body text-body-sm text-stone-text">
                          {catName[p.category] ?? p.category}
                          {p.sku ? ` · ${p.sku}` : ""}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-label text-label-md text-ink tabular-nums whitespace-nowrap">{priceText(p)}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <StockPill p={p} />
                      {!data?.readOnly && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setNotice("");
                            setRestocking(p);
                          }}
                          title="Restock"
                          className="inline-flex items-center gap-1 rounded-full border border-stone/40 bg-pearl px-2.5 py-0.5 font-label text-label-sm text-ink hover:border-diamond-teal hover:text-deep-teal-text"
                        >
                          <PackagePlus size={13} /> Restock
                        </button>
                      )}
                    </div>
                  </td>
                  <td className={`px-4 py-3 hidden sm:table-cell ${p.featured ? "text-deep-teal-text" : "text-stone/60"}`}>
                    <Star size={20} fill={p.featured ? "currentColor" : "none"} aria-label={p.featured ? "Featured" : "Not featured"} />
                  </td>
                  <td className="px-3 py-3 text-right">
                    <span className="inline-flex items-center gap-1 rounded-full border border-deep-teal-text/40 px-3 py-1 font-label text-label-sm text-deep-teal-text group-hover:bg-mist-teal">
                      <Pencil size={13} /> Edit
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {restocking && <RestockDialog product={restocking} onClose={() => setRestocking(null)} onDone={onRestocked} />}
    </>
  );
}

// Add units to a product's stock, or to each finish when stock is counted per finish.
function RestockDialog({ product, onClose, onDone }) {
  const variants = product.variants ?? [];
  const perVariant = variants.some((v) => v.stock != null);
  const rows = perVariant ? variants.map((v) => ({ label: v.name, now: v.stock })) : [{ label: "Stock", now: product.stock }];
  const [add, setAdd] = useState(rows.map(() => ""));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const n = (v) => (v === "" ? 0 : Math.max(0, Math.floor(Number(v)) || 0));
  const after = rows.map((r, i) => (r.now ?? 0) + n(add[i]));
  const total = after.reduce((a, b) => a + b, 0);
  const changed = add.some((v) => n(v) > 0);

  const save = async () => {
    setBusy(true);
    setErr("");
    const changes = perVariant
      ? { variants: variants.map((v, i) => ({ ...v, stock: v.stock == null && !n(add[i]) ? v.stock : after[i] })) }
      : { stock: after[0] };
    if (total > 0) changes.in_stock = true; // back on sale once there's stock again
    try {
      await updateProduct(pid(product), changes);
      onDone(pid(product), changes);
    } catch (e) {
      setErr(e.message);
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-onyx/50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="restock-title" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="w-full max-w-md rounded-lg bg-pearl border border-stone/30 p-5 lg:p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between border-b border-stone/25 pb-3 gap-3">
          <h2 id="restock-title" className="font-headline text-headline-sm text-ink min-w-0 truncate">Restock · {product.name}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="size-8 shrink-0 rounded-full flex items-center justify-center text-ink hover:bg-sand">
            <X size={20} />
          </button>
        </div>
        <p className="font-body text-body-md text-stone-text">Enter how many pieces arrived. They're added to what's already in stock.</p>
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-[minmax(0,1fr)_4.5rem_5.5rem_4.5rem] gap-2 font-label text-label-sm text-stone-text">
            <span>{perVariant ? "Finish" : ""}</span>
            <span className="text-right">Now</span>
            <span className="text-center">Add</span>
            <span className="text-right">After</span>
          </div>
          {rows.map((r, i) => (
            <div key={r.label} className="grid grid-cols-[minmax(0,1fr)_4.5rem_5.5rem_4.5rem] gap-2 items-center">
              <span className="font-label text-label-md text-ink capitalize truncate">{r.label}</span>
              <span className={`text-right font-label text-label-md tabular-nums ${r.now === 0 ? "text-error" : "text-ink"}`}>{r.now ?? "–"}</span>
              <input
                type="number"
                min="0"
                inputMode="numeric"
                value={add[i]}
                onChange={(e) => setAdd((a) => a.map((x, j) => (j === i ? e.target.value : x)))}
                onKeyDown={(e) => e.key === "Enter" && changed && !busy && save()}
                aria-label={`Add to ${r.label}`}
                placeholder="0"
                autoFocus={i === 0}
                className={`${input} w-full text-center tabular-nums`}
              />
              <span className="text-right font-label text-label-md text-deep-teal-text tabular-nums">{n(add[i]) ? after[i] : ""}</span>
            </div>
          ))}
        </div>
        {!product.in_stock && <p className="font-body text-body-sm text-stone-text">This product is marked sold out. Restocking puts it back on sale.</p>}
        {err && <p role="alert" className="font-body text-body-sm text-error">{err}</p>}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="rounded-full border border-onyx bg-pearl text-onyx px-5 py-2 font-label text-label-md hover:bg-sand">Cancel</button>
          <button type="button" onClick={save} disabled={!changed || busy} className={primaryBtn}>{busy ? "Saving…" : "Restock"}</button>
        </div>
      </div>
    </div>
  );
}
