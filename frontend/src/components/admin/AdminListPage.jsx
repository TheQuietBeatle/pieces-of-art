import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useAdminData } from "../../hooks/useAdminData";
import PageHeader from "./PageHeader";
import Notice from "./Notice";
import { panel, primaryBtn, th } from "./adminUi";

// Table on the left, editor on the right (same layout as Products).
// columns: [{ label, render(row), className }]; Editor gets { item, onSave, onDelete, onClose, busy, error }.
export default function AdminListPage({ title, subtitle, addLabel, emptyText, load, create, update, remove, columns, Editor }) {
  const [params, setParams] = useSearchParams();
  const { data, error, loading, setData } = useAdminData(load);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [notice, setNotice] = useState("");

  const list = data ?? [];
  const editId = params.get("edit");
  const isNew = params.get("new") === "1";
  const item = useMemo(() => (isNew ? {} : list.find((x) => x.id === editId)), [isNew, list, editId]);
  const showEditor = isNew || !!item;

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
        const created = await create(body);
        setData((d) => [created, ...(d ?? [])]);
        open(created.id);
      } else {
        const updated = await update(item.id, body);
        setData((d) => d.map((x) => (x.id === item.id ? { ...x, ...body, ...(updated ?? {}) } : x)));
      }
      setNotice("Saved.");
    } catch (e) {
      setSaveError(e.status === 409 ? "That code already exists." : e.message);
    } finally {
      setBusy(false);
    }
  };

  const del = async () => {
    setBusy(true);
    try {
      await remove(item.id);
      setData((d) => d.filter((x) => x.id !== item.id));
      open(null);
      setNotice("Deleted.");
    } catch (e) {
      setSaveError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title={title} subtitle={subtitle}>
        <button type="button" onClick={() => open("new")} className={primaryBtn}>{addLabel}</button>
      </PageHeader>
      {error && <Notice tone="error">{error.message}</Notice>}
      {notice && <Notice>{notice}</Notice>}

      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-12 lg:items-start">
        <div className={`lg:col-span-7 ${showEditor ? "hidden lg:block" : ""}`}>
          {!loading && !error && !list.length && <Notice>{emptyText}</Notice>}
          {list.length > 0 && (
            <div className={`${panel} overflow-x-auto`}>
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-sand/60 border-b border-stone/25 text-stone-text">
                    {columns.map((c) => (
                      <th key={c.label} className={`${th} ${c.className ?? ""}`}>{c.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone/20">
                  {list.map((row) => (
                    <tr key={row.id} onClick={() => open(row.id)} className={`cursor-pointer ${row.id === editId ? "bg-mist-teal/50" : "hover:bg-sand/40"}`}>
                      {columns.map((c) => (
                        <td key={c.label} className={`px-4 py-3 font-body text-body-sm text-ink ${c.className ?? ""}`}>{c.render(row)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <div className="lg:col-span-5 lg:sticky lg:top-8">
          {showEditor ? (
            <Editor item={item} onSave={save} onDelete={del} onClose={() => open(null)} busy={busy} error={saveError} />
          ) : (
            <p className="hidden lg:block rounded-md bg-sand border border-stone/30 p-6 font-body text-body-sm text-stone-text">
              Pick one to edit it, or add a new one.
            </p>
          )}
        </div>
      </div>
    </>
  );
}
