import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Star } from "lucide-react";
import { fetchAdminProducts, createProduct, updateProduct, deleteProduct } from "../../api/admin";
import { useAdminData } from "../../hooks/useAdminData";
import { useCategories } from "../../hooks/useCategories";
import PageHeader from "../../components/admin/PageHeader";
import ProductEditor from "../../components/admin/ProductEditor";
import Notice from "../../components/admin/Notice";
import { panel, pillInput, primaryBtn, th } from "../../components/admin/adminUi";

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
  return counts.length ? counts.reduce((a, b) => a + b, 0) : null;
};

function StockPill({ p }) {
  const n = stockOf(p);
  if (p.is_active === false)
    return <span className="rounded-full bg-sand text-stone-text border border-stone/30 px-2.5 py-0.5 font-label text-label-sm whitespace-nowrap">Hidden</span>;
  if (!p.in_stock || n === 0)
    return <span className="rounded-full bg-error text-on-error px-2.5 py-0.5 font-label text-label-sm whitespace-nowrap">Out{n != null ? ` (${n})` : ""}</span>;
  return (
    <span className="rounded-full bg-mist-teal text-deep-teal-text px-2.5 py-0.5 font-label text-label-sm tabular-nums whitespace-nowrap">
      {n != null ? `${n} left` : "In stock"}
    </span>
  );
}

const priceText = (p) =>
  `${p.price != null ? Number(p.price).toLocaleString("en-US") : "–"} / ${p.price_usd != null ? `$${p.price_usd}` : "–"}`;

export default function AdminProducts() {
  const [params, setParams] = useSearchParams();
  const { data, error, loading, setData } = useAdminData(loadProducts);
  const categories = useCategories();
  const catName = Object.fromEntries(categories.map((c) => [c.slug, c.name]));
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [notice, setNotice] = useState("");

  const list = data?.list ?? [];
  const editId = params.get("edit");
  const isNew = params.get("new") === "1";
  const editing = useMemo(() => (isNew ? {} : list.find((p) => p.id === editId)), [isNew, list, editId]);

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return list.filter(
      (p) => (!cat || p.category === cat) && (!term || `${p.name} ${p.name_ar ?? ""}`.toLowerCase().includes(term))
    );
  }, [list, q, cat]);

  const open = (id) => {
    setSaveError("");
    setNotice("");
    setParams(id === "new" ? { new: "1" } : id ? { edit: id } : {}, { replace: true });
  };

  const save = async (body) => {
    setBusy(true);
    setSaveError("");
    try {
      if (isNew) {
        const created = await createProduct(body);
        setData((d) => ({ ...d, list: [created, ...d.list] }));
        open(created.id);
      } else {
        const updated = await updateProduct(editing.id, body);
        setData((d) => ({ ...d, list: d.list.map((p) => (p.id === editing.id ? { ...p, ...body, ...(updated ?? {}) } : p)) }));
      }
      setNotice("Saved.");
    } catch (e) {
      setSaveError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await deleteProduct(editing.id);
      setData((d) => ({ ...d, list: d.list.filter((p) => p.id !== editing.id) }));
      open(null);
      setNotice("Product deleted.");
    } catch (e) {
      setSaveError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const showEditor = isNew || !!editing;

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
        <button type="button" onClick={() => open("new")} className={primaryBtn}>+ Add product</button>
      </PageHeader>

      {error && <Notice tone="error">{error.message}</Notice>}
      {data?.readOnly && (
        <Notice>Showing the shop's products. Saving and deleting will work once the admin part of the backend is added.</Notice>
      )}
      {notice && <Notice>{notice}</Notice>}

      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-12 lg:items-start">
        <div className={`lg:col-span-7 ${showEditor ? "hidden lg:block" : ""}`}>
          {!loading && !shown.length && !error && <Notice>No products found.</Notice>}
          {shown.length > 0 && (
            <div className={`${panel} overflow-x-auto`}>
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-sand/60 border-b border-stone/25 text-stone-text">
                    <th className={th}>Product</th>
                    <th className={th}>EGP / USD</th>
                    <th className={th}>Stock</th>
                    <th className={`${th} hidden sm:table-cell`}>Featured</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone/20">
                  {shown.map((p) => (
                    <tr key={p.id} onClick={() => open(p.id)} className={`cursor-pointer ${p.id === editId ? "bg-mist-teal/50" : "hover:bg-sand/40"}`}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <img src={p.pic} alt="" className="size-11 rounded object-contain bg-sand shrink-0" />
                          <div className="min-w-0">
                            <p className="font-headline text-headline-sm text-ink line-clamp-2">{p.name}</p>
                            <span className="font-body text-body-sm text-stone-text">{catName[p.category] ?? p.category}</span>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-label text-label-md text-ink tabular-nums whitespace-nowrap">{priceText(p)}</td>
                      <td className="px-4 py-3"><StockPill p={p} /></td>
                      <td className={`px-4 py-3 hidden sm:table-cell ${p.featured ? "text-deep-teal-text" : "text-stone/60"}`}>
                        <Star size={20} fill={p.featured ? "currentColor" : "none"} aria-label={p.featured ? "Featured" : "Not featured"} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 lg:sticky lg:top-8">
          {showEditor ? (
            <ProductEditor product={editing} onSave={save} onDelete={remove} onClose={() => open(null)} busy={busy} error={saveError} />
          ) : (
            <p className="hidden lg:block rounded-md bg-sand border border-stone/30 p-6 font-body text-body-sm text-stone-text">
              Pick a product to edit it, or add a new one.
            </p>
          )}
        </div>
      </div>
    </>
  );
}
