import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { fetchOrders, updateOrderStatus, ORDER_STATUSES } from "../../api/admin";
import { useAdminData } from "../../hooks/useAdminData";
import PageHeader from "../../components/admin/PageHeader";
import StatusPill, { statusLabel } from "../../components/admin/StatusPill";
import OrderDetail from "../../components/admin/OrderDetail";
import Notice from "../../components/admin/Notice";
import { money, pillInput, panel, shortDate, th } from "../../components/admin/adminUi";

export default function AdminOrders() {
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const openId = params.get("open");

  // search after typing stops
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  const { data, error, loading, setData } = useAdminData(() => fetchOrders({ status, q: query }), [status, query]);
  const orders = data ?? [];
  const open = orders.find((o) => String(o.id) === openId);
  const select = (id) => setParams(id ? { open: id } : {}, { replace: true });

  const changeStatus = async (next) => {
    setSaving(true);
    setSaveError("");
    try {
      const updated = await updateOrderStatus(open.id, next);
      setData((list) => list.map((o) => (o.id === open.id ? { ...o, ...(updated ?? {}), status: next } : o)));
    } catch (e) {
      setSaveError(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader title="Orders" subtitle="Track customer orders, custom notes and WhatsApp confirmations.">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or phone…" className={`${pillInput} w-full sm:w-64`} />
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status" className={`${pillInput} font-label text-label-md`}>
          <option value="">All statuses</option>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>{statusLabel(s)}</option>
          ))}
        </select>
      </PageHeader>

      {error && <Notice tone="error">{error.message}</Notice>}
      {saveError && <Notice tone="error">{saveError}</Notice>}
      {!error && !loading && !orders.length && <Notice>No orders{status || query ? " match these filters" : " yet"}.</Notice>}

      {orders.length > 0 && (
        <div className="flex flex-col gap-6 lg:grid lg:grid-cols-12 lg:items-start">
          {/* table on desktop, cards on mobile */}
          <div className={`lg:col-span-7 ${open ? "hidden lg:block" : ""}`}>
            <div className={`${panel} overflow-hidden hidden lg:block`}>
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-sand/60 border-b border-stone/25 text-stone-text">
                    <th className={th}>Order #</th>
                    <th className={th}>Date</th>
                    <th className={th}>Customer</th>
                    <th className={th}>Items</th>
                    <th className={th}>Total</th>
                    <th className={th}>Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone/20">
                  {orders.map((o) => (
                    <tr
                      key={o.id}
                      onClick={() => select(o.id)}
                      className={`cursor-pointer ${o === open ? "bg-mist-teal/50" : "hover:bg-sand/40"}`}
                    >
                      <td className="px-4 py-3.5 font-label text-label-md text-ink tabular-nums">#{o.number ?? o.id}</td>
                      <td className="px-4 py-3.5 font-body text-body-sm text-stone-text">{shortDate(o.created_at)}</td>
                      <td className="px-4 py-3.5 font-body text-body-md text-ink">{o.customer?.name}</td>
                      <td className="px-4 py-3.5 font-body text-body-sm text-stone-text tabular-nums">
                        {(o.items ?? []).reduce((n, i) => n + (i.qty ?? 1), 0)}
                      </td>
                      <td className="px-4 py-3.5 font-label text-label-md text-ink tabular-nums">{money(o.total, o.currency)}</td>
                      <td className="px-4 py-3.5"><StatusPill status={o.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col gap-3 lg:hidden">
              {orders.map((o) => (
                <button
                  type="button"
                  key={o.id}
                  onClick={() => select(o.id)}
                  className="text-left rounded-md bg-pearl border border-stone/25 p-4 flex items-center justify-between gap-3"
                >
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="font-label text-label-md text-ink tabular-nums truncate">#{o.number ?? o.id} · {o.customer?.name}</span>
                    <span className="font-body text-body-sm text-stone-text tabular-nums">
                      {shortDate(o.created_at)} · {money(o.total, o.currency)}
                    </span>
                  </div>
                  <StatusPill status={o.status} />
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 lg:sticky lg:top-8">
            {open ? (
              <OrderDetail order={open} onStatus={changeStatus} onClose={() => select(null)} saving={saving} />
            ) : (
              <p className="hidden lg:block rounded-md bg-sand border border-stone/30 p-6 font-body text-body-sm text-stone-text">
                Select an order to see the customer details and items.
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
