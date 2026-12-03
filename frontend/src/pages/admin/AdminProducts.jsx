import { useMemo, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { Pencil, Star } from "lucide-react";
import { fetchAdminProducts } from "../../api/admin";
import { useAdminData } from "../../hooks/useAdminData";
import { useCategories } from "../../hooks/useCategories";
import PageHeader from "../../components/admin/PageHeader";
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

// Admin products may come back with id or _id.
const pid = (p) => p.id ?? p._id;

const priceText = (p) =>
  `${p.price != null ? Number(p.price).toLocaleString("en-US") : "–"} / ${p.price_usd != null ? `$${p.price_usd}` : "–"}`;

export default function AdminProducts() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { data, error, loading } = useAdminData(loadProducts);
  const categories = useCategories();
  const catName = Object.fromEntries(categories.map((c) => [c.slug, c.name]));
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");

  const list = data?.list ?? [];
  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return list.filter(
      (p) => (!cat || p.category === cat) && (!term || `${p.name} ${p.name_ar ?? ""} ${p.sku ?? ""}`.toLowerCase().includes(term))
    );
  }, [list, q, cat]);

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
                  <td className="px-4 py-3"><StockPill p={p} /></td>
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
    </>
  );
}
