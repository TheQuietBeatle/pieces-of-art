import { Link } from "react-router-dom";
import { fetchStats, fetchOrders } from "../../api/admin";
import { useAdminData } from "../../hooks/useAdminData";
import StatusPill from "../../components/admin/StatusPill";
import Notice from "../../components/admin/Notice";
import { money, primaryBtn } from "../../components/admin/adminUi";

function Kpi({ label, value, danger }) {
  return (
    <article className="rounded-md bg-sand border border-stone/25 p-4 lg:p-5 flex flex-col gap-1">
      <span className="font-label text-label-sm text-stone-text">{label}</span>
      <span className={`font-headline text-headline-lg-mobile lg:text-headline-lg tabular-nums ${danger ? "text-error" : "text-ink"}`}>
        {value ?? "–"}
      </span>
    </article>
  );
}

export default function AdminDashboard() {
  const stats = useAdminData(fetchStats);
  const orders = useAdminData(() => fetchOrders());
  const s = stats.data ?? {};
  const recent = (orders.data ?? []).slice(0, 5);

  return (
    <>
      <div className="flex items-center justify-between">
        <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-ink">Dashboard</h1>
        <Link to="/admin/products/new" className={primaryBtn}>+ Add product</Link>
      </div>

      {stats.error && <Notice tone="error">{stats.error.message}</Notice>}

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-5">
        <Kpi label="Today's orders" value={s.today_orders} />
        <Kpi label="Pending" value={s.pending_orders} />
        <Kpi label="Revenue (EGP)" value={s.revenue_egp != null ? Number(s.revenue_egp).toLocaleString("en-US") : null} />
        <Link to="/admin/products?stock=low" className="rounded-md hover:ring-2 hover:ring-diamond-teal" title="See and restock low-stock products">
          <Kpi label="Low stock" value={s.low_stock} danger={s.low_stock > 0} />
        </Link>
      </section>

      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-12 lg:gap-6 lg:items-start">
        <section className="lg:col-span-7 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-headline-md text-ink">Recent orders</h2>
            <Link to="/admin/orders" className="font-label text-label-md text-deep-teal-text hover:underline">View all</Link>
          </div>
          {orders.error && <Notice tone="error">{orders.error.message}</Notice>}
          {!orders.error && !orders.loading && !recent.length && <Notice>No orders yet.</Notice>}
          {recent.map((o) => (
            <Link
              key={o.id}
              to={`/admin/orders?open=${o.id}`}
              className="rounded-md bg-pearl border border-stone/25 p-4 flex items-center justify-between gap-3 hover:border-diamond-teal"
            >
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="font-label text-label-md text-ink tabular-nums truncate">
                  #{o.number ?? o.id} · {o.customer?.name}
                </span>
                <span className="font-body text-body-sm text-stone-text tabular-nums">
                  {o.customer?.phone} · {money(o.total, o.currency)}
                </span>
              </div>
              <StatusPill status={o.status} />
            </Link>
          ))}
        </section>

        <section className="lg:col-span-5 rounded-md bg-sand border border-stone/25 p-4 lg:p-5 flex flex-col gap-3">
          <h2 className="font-headline text-headline-md text-ink">Best sellers</h2>
          {!s.best_sellers?.length && <p className="font-body text-body-sm text-stone-text">Sales will show here once orders come in.</p>}
          {(s.best_sellers ?? []).slice(0, 5).map((p) => (
            <div key={p.id} className="flex items-center gap-3">
              <img src={p.pic} alt="" className="size-12 rounded object-contain bg-pearl shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="font-headline text-headline-sm text-ink truncate">{p.name}</p>
                <span className="font-body text-body-sm text-stone-text tabular-nums">
                  {p.sold_count ?? 0} sold{p.price != null ? ` · ${money(p.price)}` : ""}
                </span>
              </div>
            </div>
          ))}
        </section>
      </div>
    </>
  );
}
