import { X } from "lucide-react";
import { primaryBtn } from "./adminUi";

// Frame for the right-hand editors: title, delete, close, save.
export default function EditorShell({ title, isNew, onSubmit, onDelete, onClose, busy, error, canSave = true, children, deleteName }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (canSave) onSubmit();
      }}
      className="rounded-md bg-sand border border-stone/30 p-4 lg:p-6 flex flex-col gap-4"
    >
      <div className="flex items-center justify-between gap-3 border-b border-stone/25 pb-3">
        <h2 className="font-headline text-headline-md text-ink min-w-0 truncate">{title}</h2>
        <div className="flex items-center gap-2 shrink-0">
          {!isNew && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                // eslint-disable-next-line no-alert
                if (window.confirm(`Delete ${deleteName}? This can't be undone.`)) onDelete();
              }}
              className="rounded-full bg-error text-on-error px-3.5 py-1 font-label text-label-sm disabled:opacity-50"
            >
              Delete
            </button>
          )}
          <button type="button" onClick={onClose} aria-label="Close editor" className="size-8 flex items-center justify-center text-stone-text hover:text-ink">
            <X size={18} />
          </button>
        </div>
      </div>
      {children}
      {error && <p className="font-body text-body-sm text-error">{error}</p>}
      <div className="flex justify-end pt-2 border-t border-stone/25">
        <button type="submit" disabled={busy || !canSave} className={`${primaryBtn} px-6`}>
          {busy ? "Saving…" : isNew ? "Create" : "Save"}
        </button>
      </div>
    </form>
  );
}
