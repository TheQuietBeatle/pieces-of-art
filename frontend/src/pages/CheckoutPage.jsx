import { useRef, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ImagePlus } from "lucide-react";
import Breadcrumb from "../components/product/Breadcrumb";
import { useShopStore } from "../store/useShopStore";
import { useProductMap } from "../hooks/useProductMap";
import { cartTotals, money, unitPrice } from "../utils/cartTotals";
import { useCartPricing } from "../hooks/useCartPricing";
import PriceSummary, { PromoField, PromoMessage } from "../components/cart/PriceSummary";
import { placeOrder, uploadPhoto } from "../api/orders";
import { useTrackOnce } from "../hooks/useTrackOnce";
import { trackBeginCheckout, trackPurchase } from "../utils/analytics";

const field =
  "w-full rounded-md border bg-white px-4 py-2.5 font-body text-body-md text-ink placeholder:text-stone outline-none focus:border-diamond-teal focus:ring-2 focus:ring-diamond-teal/30";
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const isFile = (v) => typeof File !== "undefined" && v instanceof File;

function Input({ label, name, value, onChange, error, required, type = "text", autoComplete, placeholder, as }) {
  const Tag = as ?? "input";
  return (
    <label className="flex flex-col gap-1.5">
      <span className="font-label text-label-md text-ink">
        {label}
        {required && <span className="text-error"> *</span>}
      </span>
      <Tag
        name={name}
        type={type}
        rows={as === "textarea" ? 3 : undefined}
        value={value}
        onChange={onChange}
        autoComplete={autoComplete}
        placeholder={placeholder}
        aria-invalid={!!error}
        className={`${field} ${error ? "border-error" : "border-stone/40"}`}
      />
      {error && <span className="font-body text-body-sm text-error">{error}</span>}
    </label>
  );
}

export default function CheckoutPage() {
  const cart = useShopStore((s) => s.cart);
  const currency = useShopStore((s) => s.currency);
  const clearCart = useShopStore((s) => s.clearCart);
  const promoCode = useShopStore((s) => s.promoCode);
  const { pricing } = useCartPricing();
  const { byId, loading } = useProductMap();
  const navigate = useNavigate();
  useTrackOnce(!loading && cart.length > 0, () => trackBeginCheckout(cart, byId, currency));

  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    address: "",
    city: "",
    country: currency === "EGP" ? "Egypt" : "",
    notes: "",
    payment: "cod",
  });
  const [photos, setPhotos] = useState({}); // { [lineKey]: { [fieldKey]: File } } for photos lost on refresh
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [busy, setBusy] = useState(false);
  const placed = useRef(false); // order went through: don't bounce to /cart when the bag empties

  if (!cart.length) return placed.current ? null : <Navigate to="/cart" replace />;

  const { subtotal, unpriced } = cartTotals(cart, byId, currency);
  const set = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  // Photo fields whose file didn't survive a page refresh need picking again.
  const photoValue = (line, key) => photos[line.key]?.[key] ?? line.customization?.[key];
  const needPhotos = cart.flatMap((line) =>
    (byId[line.id]?.customizations ?? [])
      .filter((f) => f.type === "image" && (f.required || line.customization?.[f.key]))
      .filter((f) => !isFile(line.customization?.[f.key]))
      .map((f) => ({ line, field: f }))
  );

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = "Please enter your name";
    if (form.phone.replace(/\D/g, "").length < 8) e.phone = "Please enter a phone number we can reach on WhatsApp";
    if (form.email && !/^\S+@\S+\.\S+$/.test(form.email)) e.email = "This email doesn't look right";
    if (!form.address.trim()) e.address = "Please enter your address";
    if (!form.city.trim()) e.city = "Please enter your city";
    if (!form.country.trim()) e.country = "Please enter your country";
    for (const { line, field: f } of needPhotos) if (!isFile(photoValue(line, f.key))) e[`photo-${line.key}-${f.key}`] = "Please add the photo";
    setErrors(e);
    return !Object.keys(e).length;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    setSubmitError("");
    if (!validate()) return;
    setBusy(true);
    try {
      const items = [];
      for (const line of cart) {
        const customization = {};
        for (const k of Object.keys(line.customization ?? {})) {
          const value = photoValue(line, k);
          if (isFile(value)) customization[k] = await uploadPhoto(value);
          else if (typeof value === "string" && value.trim()) customization[k] = value.trim();
        }
        for (const [k, v] of Object.entries(photos[line.key] ?? {})) {
          if (!customization[k] && isFile(v)) customization[k] = await uploadPhoto(v);
        }
        items.push({ product_id: line.id, variant: line.variant || null, qty: line.qty, customization });
      }
      const res = await placeOrder({
        customer: {
          name: form.name.trim(),
          phone: form.phone.trim(),
          email: form.email.trim() || null,
          address: form.address.trim(),
          city: form.city.trim(),
          country: form.country.trim(),
          notes: form.notes.trim() || null,
        },
        items,
        currency,
        payment: form.payment,
        promo_code: pricing?.promo && !pricing.promo.valid ? null : promoCode || null,
      });
      placed.current = true;
      trackPurchase(res, cart, byId, pricing?.promo?.valid ? pricing.promo.code : null);
      navigate(`/order/${res.number ?? res.id}`, { replace: true, state: { order: res, name: form.name.trim(), payment: form.payment } });
      clearCart();
    } catch (e) {
      setSubmitError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-7xl w-full mx-auto px-4 lg:px-8 pt-4 lg:pt-10 pb-12 flex flex-col gap-4 lg:gap-8">
      <Breadcrumb items={[{ label: "Home", to: "/" }, { label: "Shopping bag", to: "/cart" }, { label: "Checkout" }]} />
      <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-ink">Checkout</h1>

      <form onSubmit={submit} noValidate className="flex flex-col gap-8 lg:grid lg:grid-cols-12 lg:gap-12 lg:items-start">
        <div className="lg:col-span-7 flex flex-col gap-8">
          <section className="flex flex-col gap-4">
            <h2 className="font-headline text-headline-md text-ink">Your details</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input label="Full name" name="name" value={form.name} onChange={set} error={errors.name} required autoComplete="name" />
              <Input label="Phone (WhatsApp)" name="phone" type="tel" value={form.phone} onChange={set} error={errors.phone} required autoComplete="tel" placeholder="01x xxxx xxxx" />
            </div>
            <Input label="Email" name="email" type="email" value={form.email} onChange={set} error={errors.email} autoComplete="email" placeholder="For your order summary (optional)" />
          </section>

          <section className="flex flex-col gap-4">
            <h2 className="font-headline text-headline-md text-ink">Shipping</h2>
            <Input label="Address" name="address" value={form.address} onChange={set} error={errors.address} required autoComplete="street-address" placeholder="Street, building, floor, apartment" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input label="City / area" name="city" value={form.city} onChange={set} error={errors.city} required autoComplete="address-level2" />
              <Input label="Country" name="country" value={form.country} onChange={set} error={errors.country} required autoComplete="country-name" />
            </div>
            <Input label="Notes" name="notes" as="textarea" value={form.notes} onChange={set} placeholder="Landmark, best time to call, gift message… (optional)" />
          </section>

          {needPhotos.length > 0 && (
            <section className="flex flex-col gap-4">
              <h2 className="font-headline text-headline-md text-ink">Your photos</h2>
              <p className="font-body text-body-sm text-stone-text -mt-2">Please add the photo for these items again.</p>
              {needPhotos.map(({ line, field: f }) => {
                const file = photoValue(line, f.key);
                const err = errors[`photo-${line.key}-${f.key}`];
                return (
                  <label key={`${line.key}-${f.key}`} className={`flex items-center gap-3 rounded-md border bg-white p-3 cursor-pointer ${err ? "border-error" : "border-stone/40"}`}>
                    <ImagePlus size={22} className="text-deep-teal-text shrink-0" />
                    <span className="flex-1 min-w-0">
                      <span className="block font-label text-label-md text-ink">{byId[line.id]?.name} · {f.label}</span>
                      <span className={`block font-body text-body-sm truncate ${err ? "text-error" : "text-stone-text"}`}>
                        {isFile(file) ? file.name : err ?? "Choose a photo"}
                      </span>
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => {
                        const picked = e.target.files?.[0];
                        if (picked) setPhotos((p) => ({ ...p, [line.key]: { ...p[line.key], [f.key]: picked } }));
                      }}
                    />
                  </label>
                );
              })}
            </section>
          )}

          <section className="flex flex-col gap-3">
            <h2 className="font-headline text-headline-md text-ink">Payment</h2>
            {[
              { id: "cod", title: "Cash on delivery", text: "Pay when your order arrives." },
              { id: "instapay", title: "InstaPay", text: "We'll send you the InstaPay details on WhatsApp after you order." },
            ].map((m) => {
              const on = form.payment === m.id;
              return (
                <label
                  key={m.id}
                  className={`rounded-md border p-4 flex items-start gap-3 cursor-pointer ${on ? "border-deep-teal bg-mist-teal/50" : "border-stone/40 bg-white"}`}
                >
                  <input type="radio" name="payment" value={m.id} checked={on} onChange={set} className="mt-1 accent-deep-teal" />
                  <span className="flex flex-col gap-0.5">
                    <span className="font-label text-label-lg text-ink">{m.title}</span>
                    <span className="font-body text-body-sm text-stone-text">{m.text}</span>
                  </span>
                </label>
              );
            })}
            <p className="font-body text-body-sm text-stone-text">
              We confirm every order on WhatsApp before shipping. No returns or exchanges unless there's a problem with the product.{" "}
              <Link to="/returns" className="text-deep-teal-text underline">Details</Link>
            </p>
          </section>
        </div>

        <aside className="lg:col-span-5 lg:sticky lg:top-24 rounded-md bg-pearl border border-stone/25 p-4 lg:p-6 flex flex-col gap-4">
          <h2 className="font-headline text-headline-sm text-ink">Order summary</h2>
          <ul className="flex flex-col gap-3">
            {cart.map((line) => {
              const p = byId[line.id];
              const price = unitPrice(p, currency, line.customization);
              const pic = p?.variantStock?.find((v) => v.name?.toLowerCase() === line.variant?.toLowerCase())?.pic || p?.image;
              const text = Object.entries(line.customization ?? {})
                .filter(([, v]) => typeof v === "string" && v)
                .map(([, v]) => `"${v}"`);
              return (
                <li key={line.key} className="flex items-center gap-3">
                  <div className="relative size-14 shrink-0 rounded bg-sand">
                    {pic && <img src={pic} alt="" className="w-full h-full object-contain rounded" />}
                    <span className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-onyx text-on-onyx flex items-center justify-center font-label text-label-sm tabular-nums">
                      {line.qty}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-label text-label-md text-ink truncate">{p?.name ?? (loading ? "Loading…" : "Item")}</p>
                    <p className="font-body text-body-sm text-stone-text truncate">
                      {[line.variant && cap(line.variant), ...text].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <span className="font-label text-label-md text-ink tabular-nums shrink-0">
                    {price == null ? "On request" : money(price * line.qty, currency)}
                  </span>
                </li>
              );
            })}
          </ul>

          <div className="border-t border-stone/25 pt-4 flex flex-col gap-4">
            <PromoField />
            <PromoMessage pricing={pricing} />
          </div>

          <PriceSummary
            pricing={pricing}
            fallback={subtotal}
            currency={currency}
            unpricedNote={
              unpriced.length > 0 && (
                <p className="rounded-md bg-mist-teal text-deep-teal-text px-3 py-2 font-body text-body-sm">
                  Some items have no price yet{currency === "USD" ? " in USD" : ""}. We'll confirm the final total with you on WhatsApp.
                </p>
              )
            }
          />

          {submitError && <p role="alert" className="rounded-md bg-error/10 text-error px-3 py-2 font-body text-body-sm">{submitError}</p>}
          {Object.keys(errors).length > 0 && !submitError && (
            <p className="font-body text-body-sm text-error">Please check the highlighted fields.</p>
          )}

          <button type="submit" disabled={busy} className="flex items-center justify-center rounded-full bg-onyx text-on-onyx px-6 py-3 font-label text-label-lg hover:bg-ink disabled:bg-stone disabled:cursor-wait">
            {busy ? "Placing your order…" : "Place order"}
          </button>
          <Link to="/cart" className="text-center font-label text-label-md text-deep-teal-text hover:underline">Back to bag</Link>
        </aside>
      </form>
    </div>
  );
}
