import { useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Check, Eye, ImagePlus, Pencil, Plus, SquarePen, Trash2, X } from "lucide-react";
import logo from "../../assets/logo-light.png";
import { useAdminAuth } from "../../store/useAdminAuth";
import { useCategories } from "../../hooks/useCategories";
import { createProduct, deleteProduct, fetchAdminProducts, updateProduct, uploadProductPhotos } from "../../api/admin";
import { EMPTY_PRODUCT, missingFor, pidOf, swatchFor, toBody, toForm } from "../../components/admin/productForm";
import { fieldLabel, input, money } from "../../components/admin/adminUi";

// Full-page "Edit Product" from Oga's Stitch design (Dec 2026): the product page laid out
// with Add / Edit / Delete on each section. Changes stay on this screen until Save Changes.

async function loadProducts() {
  try {
    return await fetchAdminProducts();
  } catch (e) {
    if (e.status !== 404 && e.status !== 405) throw e;
    const res = await fetch("/api/products?limit=500");
    if (!res.ok) throw e;
    return res.json();
  }
}

// ---------- small building blocks ----------

const pill = "inline-flex items-center gap-1 rounded-full px-3 py-1 font-label text-label-sm transition-colors disabled:opacity-40";
const addCls = `${pill} bg-mist-teal border border-diamond-teal/50 text-deep-teal-text hover:bg-diamond-teal/20`;
const editCls = `${pill} bg-pearl border border-stone/35 text-ink hover:border-diamond-teal`;
const delCls = `${pill} bg-pearl border border-error/40 text-error hover:bg-error/10`;

function AddBtn({ onClick, children = "Add", disabled }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={addCls}>
      <Plus size={14} /> {children}
    </button>
  );
}
function EditBtn({ onClick, children = "Edit", disabled }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={editCls}>
      <Pencil size={13} /> {children}
    </button>
  );
}
function DelBtn({ onClick, children = "Delete", disabled }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={delCls}>
      <Trash2 size={13} /> {children}
    </button>
  );
}

function Card({ title, actions, children, className = "" }) {
  return (
    <div className={`rounded-lg border border-dashed border-stone/50 bg-sand/40 p-4 lg:p-5 flex flex-col gap-3 ${className}`}>
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="font-label text-label-md text-deep-teal-text">{title}</span>
        {actions && <div className="flex items-center gap-1.5 flex-wrap">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

const Empty = ({ children }) => <p className="font-body text-body-md text-stone-text italic">{children}</p>;

function Field({ label, children, dir, className = "" }) {
  return (
    <label className={`flex flex-col gap-1 ${className}`} dir={dir}>
      <span className={fieldLabel}>{label}</span>
      {children}
    </label>
  );
}

function Modal({ title, desc, children, onApply, onCancel, applyLabel = "Apply", danger }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);
  return (
    <div className="fixed inset-0 z-50 bg-onyx/50 flex items-center justify-center p-4 lg:p-6" role="dialog" aria-modal="true" aria-labelledby="modal-title" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-lg bg-pearl border border-stone/30 p-5 lg:p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between border-b border-stone/25 pb-3">
          <h2 id="modal-title" className="font-headline text-headline-sm text-ink">{title}</h2>
          <button type="button" onClick={onCancel} aria-label="Close" className="size-8 rounded-full flex items-center justify-center text-ink hover:bg-sand">
            <X size={20} />
          </button>
        </div>
        {desc && <p className="font-body text-body-md text-stone-text">{desc}</p>}
        {children}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button type="button" onClick={onCancel} className="rounded-full border border-onyx bg-pearl text-onyx px-5 py-2 font-label text-label-md hover:bg-sand">
            Cancel
          </button>
          <button type="button" onClick={onApply} className={`rounded-full px-5 py-2 font-label text-label-md ${danger ? "bg-error text-on-error" : "bg-onyx text-on-onyx hover:bg-ink"}`}>
            {applyLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

// Hidden file picker + upload; call open() from any button.
function useUploader(onUrls, onError) {
  const ref = useRef(null);
  const [busy, setBusy] = useState(false);
  const onChange = async (e) => {
    const files = [...e.target.files];
    e.target.value = "";
    if (!files.length) return;
    setBusy(true);
    onError("");
    try {
      const out = await uploadProductPhotos(files);
      onUrls(out.map((p) => p.url));
    } catch (err) {
      onError(err.message || "Upload failed");
    } finally {
      setBusy(false);
    }
  };
  const el = <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={onChange} className="sr-only" tabIndex={-1} />;
  return { open: () => ref.current?.click(), busy, el };
}

const isLink = (s) => /^(https?:\/\/|\/)/i.test(s.trim());
const LINK_HINT = "Links must open the image itself (ending in .jpg, .png or .webp). Google Drive and Instagram page links won't show.";

// ---------- page ----------

export default function AdminProductEdit() {
  const token = useAdminAuth((s) => s.token);
  if (!token) return <Navigate to="/admin/login" replace />;
  return <Editor />;
}

function Editor() {
  const { id } = useParams();
  const isNew = id === "new";
  const navigate = useNavigate();
  const categories = useCategories();
  const catName = Object.fromEntries(categories.map((c) => [c.slug, c.name]));

  const [all, setAll] = useState(null); // every product, for "You may also like"
  const [loadError, setLoadError] = useState("");
  const [original, setOriginal] = useState(isNew ? EMPTY_PRODUCT : null);
  const [f, setF] = useState(() => toForm(null));
  const [modal, setModal] = useState(null); // { kind, index?, draft }
  const [selPhoto, setSelPhoto] = useState(0);
  const [selVariant, setSelVariant] = useState(0);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState({ tone: "", text: "" });
  const [photoError, setPhotoError] = useState("");

  useEffect(() => {
    let off = false;
    loadProducts()
      .then((list) => {
        if (off) return;
        setAll(list);
        if (!isNew) {
          const p = list.find((x) => String(pidOf(x)) === id);
          if (!p) return setLoadError("This product wasn't found. It may have been deleted.");
          setOriginal(p);
          setF(toForm(p));
        }
      })
      .catch((e) => !off && setLoadError(e.message));
    return () => {
      off = true;
    };
  }, [id, isNew]);

  useEffect(() => {
    if (isNew) {
      setOriginal(EMPTY_PRODUCT);
      setF(toForm(null));
    }
    setSelPhoto(0);
    setSelVariant(0);
    setMsg({ tone: "", text: "" });
  }, [id, isNew]);

  const dirty = useMemo(() => original && JSON.stringify(toForm(isNew ? null : original)) !== JSON.stringify(f), [original, f, isNew]);
  const missing = missingFor(f);
  const patch = (p) => setF((s) => ({ ...s, ...p }));
  const leaveOk = () => !dirty || window.confirm("You have unsaved changes. Leave without saving?");

  // photos: index 0 is the main photo
  const photos = [f.pic, ...f.pics].filter(Boolean);
  const setPhotos = (list) => patch({ pic: list[0] ?? "", pics: list.slice(1) });
  const addPhotos = (urls) => {
    const next = [...photos, ...urls.filter((u) => !photos.includes(u))];
    setPhotos(next);
    if (!photos.length) setSelPhoto(0);
  };
  const removePhoto = (i) => {
    setPhotos(photos.filter((_, j) => j !== i));
    setSelPhoto(0);
  };
  const uploader = useUploader(addPhotos, setPhotoError);
  const variantUploader = useUploader((urls) => setModal((m) => m && { ...m, draft: { ...m.draft, pic: urls[0] } }), setPhotoError);

  const variantStock = f.variants.filter((v) => v.stock !== "").map((v) => Number(v.stock)).filter((n) => Number.isFinite(n) && n >= 0);
  const hasVariantStock = f.variants.some((v) => v.stock !== "");
  const prodStock = f.stock !== "" && Number.isFinite(Number(f.stock)) && Number(f.stock) >= 0 ? Number(f.stock) : null;
  const stockTotal = hasVariantStock ? variantStock.reduce((a, b) => a + b, 0) : prodStock;
  const stockText = !f.in_stock || stockTotal === 0 ? "Sold out" : stockTotal != null ? `In Stock (${stockTotal})` : "In Stock";

  const price = Number(f.price);
  const was = Number(f.compare_at_price);
  const hasOffer = f.compare_at_price !== "" && was > price;
  const saleEnd = f.sale_ends_at
    ? new Date(f.sale_ends_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
    : null;

  const byId = Object.fromEntries((all ?? []).map((p) => [String(pidOf(p)), p]));
  const related = f.related_ids.map((rid) => byId[String(rid)]).filter(Boolean);

  // ----- modal apply -----
  const open = (kind, draft, index) => {
    setPhotoError("");
    setModal({ kind, draft: structuredClone(draft), index });
  };
  const setDraft = (p) => setModal((m) => ({ ...m, draft: { ...m.draft, ...p } }));
  const draftInput = (k) => ({ value: modal?.draft?.[k] ?? "", onChange: (e) => setDraft({ [k]: e.target.value }) });

  const apply = () => {
    const { kind, draft, index } = modal;
    if (kind === "variant") {
      if (!draft.name.trim()) return setPhotoError("Give the finish a name, like gold or silver.");
      const list = [...f.variants];
      if (index == null) list.push(draft);
      else list[index] = draft;
      patch({ variants: list });
      setSelVariant(index ?? list.length - 1);
    } else if (kind === "section") {
      if (!draft.title.trim()) return setPhotoError("Give the section a title.");
      const list = [...f.sections];
      if (index == null) list.push(draft);
      else list[index] = draft;
      patch({ sections: list });
    } else if (kind === "gallery") {
      setPhotos(draft.photos);
      setSelPhoto(0);
    } else if (kind === "related") {
      patch({ related_ids: draft.ids });
    } else if (kind === "deleteProduct") {
      setModal(null);
      return removeProduct();
    } else {
      patch(draft);
    }
    setModal(null);
  };

  // ----- save / discard / delete -----
  const save = async () => {
    if (missing) return setMsg({ tone: "error", text: `Add ${missing} before saving.` });
    setSaving(true);
    setMsg({ tone: "", text: "" });
    try {
      const body = toBody(f);
      if (isNew) {
        const created = await createProduct(body);
        setAll((a) => [created, ...(a ?? [])]);
        setOriginal(created);
        navigate(`/admin/products/${pidOf(created)}`, { replace: true });
      } else {
        // Leave out stock the admin didn't touch: sending the number loaded when the page opened
        // would undo any sale made while the editor was open.
        const before = toBody(toForm(original));
        if (body.stock === before.stock) delete body.stock;
        if (JSON.stringify(body.variants) === JSON.stringify(before.variants)) delete body.variants;
        const updated = await updateProduct(pidOf(original), body);
        const merged = { ...original, ...body, ...(updated ?? {}) };
        setOriginal(merged);
        setF(toForm(merged));
        setAll((a) => (a ?? []).map((p) => (pidOf(p) === pidOf(original) ? merged : p)));
      }
      setMsg({ tone: "ok", text: "Saved." });
    } catch (e) {
      setMsg({ tone: "error", text: e.message });
    } finally {
      setSaving(false);
    }
  };

  const discard = () => {
    if (!dirty) return isNew && navigate("/admin/products");
    if (!window.confirm("Discard your changes?")) return;
    setF(toForm(isNew ? null : original));
    setSelPhoto(0);
    setMsg({ tone: "", text: "" });
  };

  const removeProduct = async () => {
    setSaving(true);
    try {
      await deleteProduct(pidOf(original));
      navigate("/admin/products", { replace: true });
    } catch (e) {
      setMsg({ tone: "error", text: e.message });
      setSaving(false);
    }
  };

  const goTo = (path) => leaveOk() && navigate(path);

  if (loadError)
    return (
      <div className="min-h-screen bg-pearl flex flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="font-body text-body-lg text-error">{loadError}</p>
        <Link to="/admin/products" className="rounded-full bg-onyx text-on-onyx px-5 py-2 font-label text-label-md">Back to Products</Link>
      </div>
    );
  if (!original) return <div className="min-h-screen bg-pearl flex items-center justify-center font-body text-body-md text-stone-text">Loading…</div>;

  const mainPhoto = photos[selPhoto] ?? photos[0];

  return (
    <div className="min-h-screen w-full bg-pearl text-ink font-body antialiased flex flex-col">
      {uploader.el}
      {variantUploader.el}

      {/* Edit mode strip */}
      <div className="bg-mist-teal text-on-mist-teal border-b border-diamond-teal/40">
        <div className="max-w-7xl mx-auto px-4 lg:px-8 py-2 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <SquarePen size={16} className="text-deep-teal-text" aria-hidden="true" />
            <p className="font-label text-label-md text-deep-teal-text">
              {isNew ? "New product · Fill each section, then save" : "Edit Mode · Changes preview live in the product layout"}
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="font-label text-label-sm text-deep-teal-text tabular-nums">SKU: {f.sku || "–"}</span>
            <span className="text-stone/50" aria-hidden="true">|</span>
            <span className={`font-label text-label-sm ${stockText === "Sold out" ? "text-error" : "text-deep-teal-text"}`}>{stockText}</span>
          </div>
        </div>
      </div>

      {/* Sticky editor header */}
      <header className="bg-onyx text-on-onyx sticky top-0 z-30 border-b border-diamond-teal/40">
        <div className="max-w-7xl mx-auto px-4 lg:px-8 py-3 lg:py-3.5 flex items-center justify-between gap-3 lg:gap-6 flex-wrap">
          <div className="flex items-center gap-4">
            <button type="button" onClick={() => goTo("/admin/products")} className="inline-flex items-center gap-1.5 rounded-full border border-stone/40 px-4 py-1.5 font-label text-label-md text-on-onyx hover:border-diamond-teal hover:text-diamond-teal transition-colors">
              <ArrowLeft size={16} /> <span>Back to Products</span>
            </button>
            <div className="hidden sm:flex items-center gap-2.5 border-l border-stone/30 pl-4">
              <img src={logo} alt="Pieces of Art" className="h-9 w-auto object-contain" />
              <span className="font-label text-label-lg text-on-onyx">{isNew ? "New Product" : "Edit Product"}</span>
            </div>
          </div>
          <div className="flex items-center gap-2 lg:gap-3 flex-wrap">
            {!isNew && (
              <a href={`/product/${pidOf(original)}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-full border border-stone/40 px-4 py-2 font-label text-label-md text-on-onyx hover:border-diamond-teal hover:text-diamond-teal transition-colors" title="Opens the saved version in a new tab">
                <Eye size={16} /> <span>Preview Live</span>
              </a>
            )}
            <button type="button" onClick={discard} disabled={!dirty && !isNew} className="inline-flex items-center justify-center rounded-full border border-onyx bg-pearl text-onyx px-5 py-2 font-label text-label-md hover:bg-sand transition-colors disabled:opacity-50">
              Discard
            </button>
            <button type="button" onClick={save} disabled={saving || (!dirty && !isNew)} title={missing ? `Add ${missing} first` : undefined} className="inline-flex items-center justify-center gap-1.5 rounded-full bg-diamond-teal text-on-diamond-teal px-6 py-2 font-label text-label-md hover:bg-mist-teal transition-colors disabled:opacity-50">
              <Check size={16} /> {saving ? "Saving…" : isNew ? "Add Product" : "Save Changes"}
            </button>
          </div>
        </div>
        {(msg.text || dirty) && (
          <div className={`text-center font-label text-label-sm py-1 ${msg.tone === "error" ? "bg-error text-on-error" : msg.tone === "ok" ? "bg-deep-teal text-on-deep-teal" : "bg-ink text-on-onyx/80"}`} role="status">
            {msg.text || (missing ? `Unsaved changes · still needs ${missing}` : "Unsaved changes")}
          </div>
        )}
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 lg:px-8 py-6 lg:py-10 flex flex-col gap-8 lg:gap-12">
        {/* Breadcrumb */}
        <div className="flex items-center justify-between gap-4 border-b border-stone/25 pb-4">
          <nav className="flex items-center gap-2 flex-wrap font-body text-body-md text-stone-text" aria-label="Breadcrumb">
            <span>Home</span>
            <span>/</span>
            <span className={f.category ? "" : "text-error"}>{catName[f.category] ?? (f.category || "No category")}</span>
            <span>/</span>
            <span className="text-ink">{f.name || "New product"}</span>
          </nav>
          <EditBtn onClick={() => open("path", { category: f.category, gender: f.gender })}>Edit Path</EditBtn>
        </div>

        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start">
          {/* Gallery */}
          <Card
            title="Gallery Section"
            className="lg:col-span-6"
            actions={
              <>
                <AddBtn onClick={uploader.open} disabled={uploader.busy}>{uploader.busy ? "Uploading…" : "Add"}</AddBtn>
                <EditBtn onClick={() => open("gallery", { photos, link: "" })}>Edit</EditBtn>
                <DelBtn onClick={() => removePhoto(selPhoto)} disabled={!photos.length}>Delete</DelBtn>
              </>
            }
          >
            <div className="relative aspect-square w-full rounded-md bg-sand overflow-hidden border border-stone/25">
              {mainPhoto ? (
                <img src={mainPhoto} alt={f.name} className="w-full h-full object-cover" />
              ) : (
                <button type="button" onClick={uploader.open} className="w-full h-full flex flex-col items-center justify-center gap-2 text-deep-teal-text hover:bg-mist-teal">
                  <ImagePlus size={36} />
                  <span className="font-label text-label-md">Upload the main photo</span>
                </button>
              )}
              {f.badge && (
                <span className="absolute top-4 left-4 rounded-full bg-mist-teal border border-diamond-teal/40 text-deep-teal-text px-3.5 py-1 font-label text-label-md">{f.badge}</span>
              )}
            </div>
            <div className="grid grid-cols-4 gap-3">
              {photos.map((url, i) => (
                <div key={url} className={`relative aspect-square rounded-md bg-sand overflow-hidden ${i === selPhoto ? "border-2 border-diamond-teal" : "border border-stone/30"}`}>
                  <button type="button" onClick={() => setSelPhoto(i)} className="w-full h-full" aria-label={`Show photo ${i + 1}`}>
                    <img src={url} alt="" className="w-full h-full object-cover" />
                  </button>
                  {i === 0 && <span className="absolute bottom-1.5 left-1.5 rounded-full bg-onyx/85 text-on-onyx px-2 py-0.5 font-label text-label-sm">Main</span>}
                  <button type="button" onClick={() => removePhoto(i)} aria-label={`Delete photo ${i + 1}`} className="absolute top-1.5 right-1.5 size-6 rounded-full bg-pearl/95 border border-error/40 text-error flex items-center justify-center hover:bg-error hover:text-on-error transition-colors">
                    <X size={14} />
                  </button>
                </div>
              ))}
              <button type="button" onClick={uploader.open} disabled={uploader.busy} className="aspect-square rounded-md bg-pearl border border-dashed border-diamond-teal flex flex-col items-center justify-center gap-1 text-deep-teal-text hover:bg-mist-teal transition-colors disabled:opacity-50">
                <ImagePlus size={22} />
                <span className="font-label text-label-sm">{uploader.busy ? "Uploading…" : "Add Photo"}</span>
              </button>
            </div>
            {photoError && !modal && <p role="alert" className="font-body text-body-sm text-error">{photoError}</p>}
          </Card>

          {/* Right column */}
          <div className="lg:col-span-6 flex flex-col gap-5">
            <Card
              title="Title & Subtitle"
              actions={
                <>
                  <AddBtn onClick={() => open("badge", { badge: f.badge, subtitle: f.subtitle, subtitle_ar: f.subtitle_ar })}>Add</AddBtn>
                  <EditBtn onClick={() => open("title", { name: f.name, name_ar: f.name_ar, subtitle: f.subtitle, subtitle_ar: f.subtitle_ar, sku: f.sku })}>Edit</EditBtn>
                  <DelBtn onClick={() => patch({ subtitle: "", subtitle_ar: "" })} disabled={!f.subtitle && !f.subtitle_ar}>Delete</DelBtn>
                </>
              }
            >
              <div className="flex flex-col gap-1.5">
                {f.subtitle && <span className="font-label text-label-md text-deep-teal-text">{f.subtitle}</span>}
                <h1 className={`font-headline text-headline-lg-mobile lg:text-headline-lg text-balance ${f.name ? "text-ink" : "text-stone-text italic"}`}>{f.name || "Product name"}</h1>
                {f.name_ar && <p dir="rtl" className="font-arabic text-body-lg text-stone-text">{f.name_ar}{f.subtitle_ar ? ` · ${f.subtitle_ar}` : ""}</p>}
              </div>
            </Card>

            <Card
              title="Pricing & Offer"
              actions={
                <>
                  <AddBtn onClick={() => open("offer", { compare_at_price: f.compare_at_price, compare_at_price_usd: f.compare_at_price_usd, sale_ends_at: f.sale_ends_at })}>Add</AddBtn>
                  <EditBtn onClick={() => open("price", { price: f.price, price_usd: f.price_usd, compare_at_price: f.compare_at_price, compare_at_price_usd: f.compare_at_price_usd, sale_ends_at: f.sale_ends_at })}>Edit</EditBtn>
                  <DelBtn onClick={() => patch({ compare_at_price: "", compare_at_price_usd: "", sale_ends_at: "" })} disabled={!f.compare_at_price && !f.compare_at_price_usd}>Delete</DelBtn>
                </>
              }
            >
              <div className="flex flex-wrap items-center gap-3 lg:gap-4">
                <span className="font-headline text-headline-lg-mobile lg:text-headline-lg text-ink tabular-nums">{f.price !== "" ? money(f.price) : "Price on request"}</span>
                {hasOffer && <span className="font-body text-body-lg text-stone-text line-through tabular-nums">{money(f.compare_at_price)}</span>}
                {hasOffer && (
                  <span className="rounded-full bg-mist-teal border border-diamond-teal/40 text-deep-teal-text px-3 py-1 font-label text-label-md">
                    Save {money(was - price)}{saleEnd ? ` · until ${saleEnd}` : ""}
                  </span>
                )}
                <span className="font-body text-body-md text-stone-text tabular-nums">
                  {f.price_usd !== "" ? `(${money(f.price_usd, "USD")} USD${f.compare_at_price_usd ? `, was ${money(f.compare_at_price_usd, "USD")}` : ""})` : "(no USD price)"}
                </span>
              </div>
            </Card>

            <Card
              title="Short Summary"
              actions={
                <>
                  <AddBtn onClick={() => open("summary", { desc: f.desc, desc_ar: f.desc_ar })} disabled={!!f.desc}>Add</AddBtn>
                  <EditBtn onClick={() => open("summary", { desc: f.desc, desc_ar: f.desc_ar })}>Edit</EditBtn>
                  <DelBtn onClick={() => patch({ desc: "", desc_ar: "" })} disabled={!f.desc && !f.desc_ar}>Delete</DelBtn>
                </>
              }
            >
              {f.desc ? <p className="font-body text-body-lg text-ink/90 text-pretty whitespace-pre-line">{f.desc}</p> : <Empty>No summary yet.</Empty>}
              {f.desc_ar && <p dir="rtl" className="font-arabic text-body-md text-stone-text whitespace-pre-line">{f.desc_ar}</p>}
            </Card>

            <Card
              title="Material & Finish"
              actions={
                <>
                  <AddBtn onClick={() => open("variant", { name: "", stock: "", pic: "" })}>Add</AddBtn>
                  <EditBtn onClick={() => open("variant", f.variants[selVariant], selVariant)} disabled={!f.variants.length}>Edit</EditBtn>
                  <DelBtn
                    onClick={() => {
                      patch({ variants: f.variants.filter((_, j) => j !== selVariant) });
                      setSelVariant(0);
                    }}
                    disabled={!f.variants.length}
                  >
                    Delete
                  </DelBtn>
                </>
              }
            >
              {f.variants.length ? (
                <div className="flex flex-wrap items-center gap-3">
                  {f.variants.map((v, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setSelVariant(i)}
                      onDoubleClick={() => open("variant", v, i)}
                      aria-pressed={i === selVariant}
                      className={`inline-flex items-center gap-2 rounded-full border text-ink px-4 py-2 ${i === selVariant ? "bg-mist-teal border-diamond-teal" : "bg-pearl border-stone/35"}`}
                    >
                      <span className="size-3.5 rounded-full border border-stone/50" style={{ background: swatchFor(v.name) }} aria-hidden="true" />
                      <span className="font-label text-label-md capitalize">{v.name}{f.material ? ` ${f.material}` : ""}</span>
                      {v.stock !== "" && <span className="font-label text-label-sm text-stone-text tabular-nums">({v.stock})</span>}
                      {v.pic && <img src={v.pic} alt="" className="size-5 rounded-full object-cover" />}
                    </button>
                  ))}
                </div>
              ) : (
                <Empty>One finish only. Add gold, silver or another colour to let customers choose.</Empty>
              )}
            </Card>

            <Card title="Accordion Sections" actions={<AddBtn onClick={() => open("section", { title: "", body: "", title_ar: "", body_ar: "" })}>Add Section</AddBtn>}>
              {f.sections.length ? (
                <div className="divide-y divide-stone/25 border-t border-stone/25">
                  {f.sections.map((s, i) => (
                    <div key={i} className="py-3 flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-headline text-headline-sm text-ink">{s.title}</span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <EditBtn onClick={() => open("section", s, i)}>Edit</EditBtn>
                          <DelBtn onClick={() => patch({ sections: f.sections.filter((_, j) => j !== i) })}>Delete</DelBtn>
                        </div>
                      </div>
                      <p className="font-body text-body-md text-ink/85 text-pretty whitespace-pre-line">{s.body}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <Empty>No sections yet. The shop shows the summary as "Description" and the standard shipping text until you add some.</Empty>
              )}
            </Card>
          </div>
        </section>

        {/* You may also like */}
        <section className="rounded-lg border border-dashed border-stone/50 bg-sand/40 p-4 lg:p-6 flex flex-col gap-6">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-ink">You may also like</h2>
              <span className="rounded-full bg-mist-teal border border-diamond-teal/40 px-3 py-0.5 font-label text-label-sm text-deep-teal-text">{related.length} linked</span>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <AddBtn onClick={() => open("related", { ids: f.related_ids, q: "" })} disabled={!all}>Add Piece</AddBtn>
              <EditBtn onClick={() => open("related", { ids: f.related_ids, q: "" })} disabled={!all}>Edit Section</EditBtn>
              <DelBtn onClick={() => patch({ related_ids: [] })} disabled={!f.related_ids.length}>Delete Section</DelBtn>
            </div>
          </div>
          {related.length ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6 items-stretch">
              {related.map((p) => (
                <article key={pidOf(p)} className="rounded-md bg-pearl border border-stone/25 overflow-hidden flex flex-col h-full">
                  <div className="relative aspect-square bg-sand overflow-hidden">
                    {p.pic && <img src={p.pic} alt={p.name} className="w-full h-full object-cover" />}
                    {p.badge && <span className="absolute top-3 left-3 rounded-full bg-mist-teal text-deep-teal-text px-2.5 py-0.5 font-label text-label-sm">{p.badge}</span>}
                  </div>
                  <div className="p-3 lg:p-4 flex flex-col gap-2 flex-1">
                    <h3 className="font-headline text-headline-sm text-ink">{p.name}</h3>
                    <span className="font-label text-label-lg text-ink tabular-nums">{p.price != null ? money(p.price) : "Price on request"}</span>
                    <div className="flex items-center gap-2 pt-2 mt-auto border-t border-stone/20">
                      <button type="button" onClick={() => goTo(`/admin/products/${pidOf(p)}`)} className="flex-1 inline-flex items-center justify-center gap-1 rounded-full border border-stone/35 py-1 font-label text-label-sm text-ink hover:border-diamond-teal">
                        <Pencil size={13} /> Edit
                      </button>
                      <button type="button" onClick={() => patch({ related_ids: f.related_ids.filter((r) => String(r) !== String(pidOf(p))) })} className="flex-1 inline-flex items-center justify-center gap-1 rounded-full border border-error/40 py-1 font-label text-label-sm text-error hover:bg-error/10">
                        <Trash2 size={13} /> Delete
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <Empty>No pieces picked. The shop picks related pieces automatically by tags and category.</Empty>
          )}
        </section>

        {/* Not in the design: the rest of the product's settings */}
        <MoreSettings f={f} patch={patch} categories={categories} isNew={isNew} onDelete={() => open("deleteProduct", {})} />
      </main>

      {modal && (
        <Modal
          title={MODAL_TITLES[modal.kind] + (modal.index == null && (modal.kind === "variant" || modal.kind === "section") ? " · new" : "")}
          desc={modal.kind === "deleteProduct" ? `Delete "${f.name}" from the shop? This can't be undone.` : undefined}
          onCancel={() => setModal(null)}
          onApply={apply}
          applyLabel={modal.kind === "deleteProduct" ? "Delete product" : "Apply"}
          danger={modal.kind === "deleteProduct"}
        >
          <ModalBody modal={modal} setDraft={setDraft} draftInput={draftInput} categories={categories} all={all ?? []} selfId={isNew ? null : pidOf(original)} variantUploader={variantUploader} />
          {photoError && <p role="alert" className="font-body text-body-sm text-error">{photoError}</p>}
        </Modal>
      )}
    </div>
  );
}

const MODAL_TITLES = {
  path: "Edit · Breadcrumb & Category",
  title: "Edit · Title & Subtitle",
  badge: "Add · Badge / Subtitle",
  price: "Edit · Pricing & Offer",
  offer: "Add · Offer / Old price",
  summary: "Edit · Short Summary",
  gallery: "Edit · Gallery",
  variant: "Material & Finish",
  section: "Accordion Section",
  related: "You may also like",
  deleteProduct: "Delete product",
};

function ModalBody({ modal, setDraft, draftInput, categories, all, selfId, variantUploader }) {
  const { kind, draft } = modal;
  const [link, setLink] = useState("");
  const [linkError, setLinkError] = useState("");

  if (kind === "path")
    return (
      <div className="grid grid-cols-2 gap-3">
        <Field label="Category">
          <select {...draftInput("category")} className={input}>
            <option value="">Choose…</option>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>{c.name}</option>
            ))}
          </select>
        </Field>
        <Field label="Gender">
          <select {...draftInput("gender")} className={input}>
            <option value="">Not set</option>
            <option value="women">Women</option>
            <option value="men">Men</option>
            <option value="unisex">Unisex</option>
          </select>
        </Field>
      </div>
    );

  if (kind === "title" || kind === "badge")
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {kind === "title" && <Field label="Name (EN)"><input {...draftInput("name")} className={input} /></Field>}
        {kind === "title" && <Field label="الاسم (AR)" dir="rtl"><input {...draftInput("name_ar")} className={`${input} font-arabic`} /></Field>}
        <Field label="Subtitle (EN)"><input {...draftInput("subtitle")} placeholder="Set of 5 Bracelets · Stainless Steel" className={input} /></Field>
        <Field label="العنوان الفرعي (AR)" dir="rtl"><input {...draftInput("subtitle_ar")} className={`${input} font-arabic`} /></Field>
        {kind === "badge" && <Field label="Badge on the photo" className="sm:col-span-2"><input {...draftInput("badge")} placeholder="Set of 5 · Special Offer" className={input} /></Field>}
        {kind === "title" && <Field label="SKU"><input {...draftInput("sku")} placeholder="POA-BR-005" className={input} /></Field>}
      </div>
    );

  if (kind === "price" || kind === "offer")
    return (
      <div className="grid grid-cols-2 gap-3">
        {kind === "price" && <Field label="Price (EGP)"><input type="number" min="0" {...draftInput("price")} placeholder="Empty = on request" className={`${input} tabular-nums`} /></Field>}
        {kind === "price" && <Field label="Price (USD, separate)"><input type="number" min="0" step="0.5" {...draftInput("price_usd")} className={`${input} tabular-nums`} /></Field>}
        <Field label="Old price (EGP, crossed out)"><input type="number" min="0" {...draftInput("compare_at_price")} className={`${input} tabular-nums`} /></Field>
        <Field label="Old price (USD)"><input type="number" min="0" step="0.5" {...draftInput("compare_at_price_usd")} className={`${input} tabular-nums`} /></Field>
        <Field label="Offer ends on (optional)" className="col-span-2"><input type="date" {...draftInput("sale_ends_at")} className={input} /></Field>
      </div>
    );

  if (kind === "summary")
    return (
      <div className="flex flex-col gap-3">
        <Field label="Summary (EN)"><textarea rows={4} {...draftInput("desc")} className={input} /></Field>
        <Field label="الوصف (AR)" dir="rtl"><textarea rows={4} {...draftInput("desc_ar")} className={`${input} font-arabic`} /></Field>
      </div>
    );

  if (kind === "gallery") {
    const list = draft.photos;
    const addLink = () => {
      const url = link.trim();
      if (!url) return;
      if (!isLink(url)) return setLinkError("A photo link should start with https:// (or / for photos already on the site).");
      setLinkError("");
      if (!list.includes(url)) setDraft({ photos: [...list, url] });
      setLink("");
    };
    return (
      <div className="flex flex-col gap-3">
        {list.length ? (
          <ul className="flex flex-col gap-2">
            {list.map((url, i) => (
              <li key={url} className="flex items-center gap-3">
                <img src={url} alt="" className="size-12 rounded object-cover bg-sand border border-stone/25 shrink-0" />
                <span className="flex-1 min-w-0 truncate font-body text-body-sm text-stone-text" title={url}>{url}</span>
                {i === 0 ? (
                  <span className="rounded-full bg-onyx text-on-onyx px-2 py-0.5 font-label text-label-sm">Main</span>
                ) : (
                  <button type="button" onClick={() => setDraft({ photos: [url, ...list.filter((u) => u !== url)] })} className={editCls}>Make main</button>
                )}
                <button type="button" onClick={() => setDraft({ photos: list.filter((u) => u !== url) })} aria-label="Remove photo" className="size-7 rounded-full border border-error/40 text-error flex items-center justify-center hover:bg-error hover:text-on-error">
                  <X size={14} />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>No photos yet.</Empty>
        )}
        <div className="flex gap-2">
          <input
            value={link}
            onChange={(e) => setLink(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addLink())}
            placeholder="Paste a photo link"
            aria-label="Photo link"
            className={`${input} flex-1 min-w-0`}
          />
          <button type="button" onClick={addLink} disabled={!link.trim()} className={addCls}><Plus size={14} /> Add link</button>
        </div>
        <p className="font-body text-body-sm text-stone-text">{LINK_HINT}</p>
        {linkError && <p role="alert" className="font-body text-body-sm text-error">{linkError}</p>}
      </div>
    );
  }

  if (kind === "variant")
    return (
      <div className="grid grid-cols-2 gap-3">
        <Field label="Finish name"><input {...draftInput("name")} placeholder="gold" className={input} /></Field>
        <Field label="Stock (empty = not counted)"><input type="number" min="0" {...draftInput("stock")} className={`${input} tabular-nums`} /></Field>
        <div className="col-span-2 flex flex-col gap-1">
          <span className={fieldLabel}>Photo for this finish</span>
          <div className="flex items-center gap-2">
            {draft.pic && <img src={draft.pic} alt="" className="size-12 rounded object-cover bg-sand border border-stone/25 shrink-0" />}
            <input {...draftInput("pic")} placeholder="Paste a photo link, or upload" className={`${input} flex-1 min-w-0`} />
            <button type="button" onClick={variantUploader.open} disabled={variantUploader.busy} className={addCls}>{variantUploader.busy ? "Uploading…" : "Upload"}</button>
            {draft.pic && (
              <button type="button" onClick={() => setDraft({ pic: "" })} aria-label="Remove finish photo" className="size-7 shrink-0 rounded-full border border-error/40 text-error flex items-center justify-center hover:bg-error hover:text-on-error">
                <X size={14} />
              </button>
            )}
          </div>
        </div>
      </div>
    );

  if (kind === "section")
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Title (EN)"><input {...draftInput("title")} placeholder="Materials & care" className={input} /></Field>
        <Field label="العنوان (AR)" dir="rtl"><input {...draftInput("title_ar")} className={`${input} font-arabic`} /></Field>
        <Field label="Text (EN)" className="sm:col-span-2"><textarea rows={4} {...draftInput("body")} className={input} /></Field>
        <Field label="النص (AR)" dir="rtl" className="sm:col-span-2"><textarea rows={4} {...draftInput("body_ar")} className={`${input} font-arabic`} /></Field>
      </div>
    );

  if (kind === "related") {
    const q = draft.q.trim().toLowerCase();
    const ids = draft.ids.map(String);
    const choices = all.filter((p) => String(pidOf(p)) !== String(selfId) && (!q || `${p.name} ${p.name_ar ?? ""}`.toLowerCase().includes(q)));
    const toggle = (pid) => setDraft({ ids: ids.includes(pid) ? draft.ids.filter((x) => String(x) !== pid) : [...draft.ids, pid] });
    return (
      <div className="flex flex-col gap-3">
        <input type="search" {...draftInput("q")} placeholder="Search products…" className={input} autoFocus />
        <p className="font-label text-label-sm text-deep-teal-text">{ids.length} picked · the shop shows 4, picked ones first</p>
        <ul className="flex flex-col divide-y divide-stone/20 max-h-80 overflow-y-auto border border-stone/25 rounded bg-white">
          {choices.map((p) => {
            const pid = String(pidOf(p));
            return (
              <li key={pid}>
                <label className="flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-sand/50">
                  <input type="checkbox" checked={ids.includes(pid)} onChange={() => toggle(pid)} className="accent-deep-teal" />
                  {p.pic && <img src={p.pic} alt="" className="size-9 rounded object-cover bg-sand" />}
                  <span className="flex-1 min-w-0 truncate font-body text-body-md text-ink">{p.name}</span>
                </label>
              </li>
            );
          })}
          {!choices.length && <li className="px-3 py-4 font-body text-body-sm text-stone-text">No products match.</li>}
        </ul>
      </div>
    );
  }

  return null;
}

// Category, tags, stock and customer-input fields: not in the Stitch design, so they live here.
function MoreSettings({ f, patch, categories, isNew, onDelete }) {
  const set = (k) => (e) => patch({ [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const setRow = (i, k, v) => patch({ customizations: f.customizations.map((r, j) => (j === i ? { ...r, [k]: v } : r)) });
  return (
    <Card title="More settings">
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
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
        <Field label="Stock (empty = unlimited)">
          <input type="number" min="0" value={f.stock ?? ""} onChange={set("stock")} placeholder="Not counted" className={`${input} tabular-nums`} />
        </Field>
        <Field label="Tags (comma separated)" className="col-span-2 lg:col-span-1"><input value={f.tags} onChange={set("tags")} placeholder="gold, gift, minimal" className={input} /></Field>
      </div>

      <div className="flex items-center gap-5 flex-wrap">
        <label className="flex items-center gap-2 font-label text-label-md text-ink">
          <input type="checkbox" checked={f.in_stock} onChange={set("in_stock")} className="accent-deep-teal" /> In stock
        </label>
        <label className="flex items-center gap-2 font-label text-label-md text-ink">
          <input type="checkbox" checked={f.featured} onChange={set("featured")} className="accent-deep-teal" /> Featured on home
        </label>
        <label className="flex items-center gap-2 font-label text-label-md text-ink">
          <input type="checkbox" checked={f.is_active} onChange={set("is_active")} className="accent-deep-teal" /> Visible on site
        </label>
      </div>

      <div className="rounded bg-pearl border border-stone/25 p-3 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <span className="font-label text-label-sm text-deep-teal-text">Customer input (name / photo from the customer, optional extra cost)</span>
          <AddBtn onClick={() => patch({ customizations: [...f.customizations, { key: "", type: "text", label: "", required: true }] })}>Add</AddBtn>
        </div>
        {!f.customizations.length && <Empty>None. Add one for name necklaces, photo keychains and similar.</Empty>}
        {f.customizations.map((c, i) => (
          <div key={i} className="grid grid-cols-[minmax(0,1.5fr)_5.5rem_auto_auto] gap-2 items-center">
            <input value={c.label ?? ""} onChange={(e) => setRow(i, "label", e.target.value)} placeholder="Name on the necklace" aria-label="Field label" className={`${input} min-w-0 w-full`} />
            <select value={c.type} onChange={(e) => setRow(i, "type", e.target.value)} aria-label="Field type" className={`${input} min-w-0 w-full`}>
              <option value="text">Text</option>
              <option value="image">Photo</option>
            </select>
            <label className="flex items-center gap-1 font-label text-label-sm text-ink">
              <input type="checkbox" checked={!!c.required} onChange={(e) => setRow(i, "required", e.target.checked)} /> Required
            </label>
            <button type="button" onClick={() => patch({ customizations: f.customizations.filter((_, j) => j !== i) })} aria-label="Remove field" className="text-stone-text hover:text-error">
              <Trash2 size={16} />
            </button>
            <div className="col-span-4 grid grid-cols-2 gap-2 -mt-1 mb-1">
              <input type="number" min="0" value={c.extra_price ?? ""} onChange={(e) => setRow(i, "extra_price", e.target.value)} placeholder="Extra cost EGP (if filled)" aria-label="Extra cost EGP" className={`${input} min-w-0 w-full tabular-nums`} />
              <input type="number" min="0" value={c.extra_price_usd ?? ""} onChange={(e) => setRow(i, "extra_price_usd", e.target.value)} placeholder="Extra cost USD" aria-label="Extra cost USD" className={`${input} min-w-0 w-full tabular-nums`} />
            </div>
          </div>
        ))}
      </div>

      {!isNew && (
        <div className="flex justify-end pt-2 border-t border-stone/25">
          <DelBtn onClick={onDelete}>Delete this product</DelBtn>
        </div>
      )}
    </Card>
  );
}
