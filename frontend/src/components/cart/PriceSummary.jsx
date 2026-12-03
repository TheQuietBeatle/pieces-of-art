import { useEffect, useState } from "react";
import { useShopStore } from "../../store/useShopStore";
import { money } from "../../utils/cartTotals";

// Promo field + subtotal / discounts / shipping / total, shared by bag and checkout.
// `pricing` comes from the backend; `fallback` is the local sum if the backend didn't answer.
export function PromoField() {
  const promoCode = useShopStore((s) => s.promoCode);
  const setPromoCode = useShopStore((s) => s.setPromoCode);
  const [value, setValue] = useState(promoCode);
  useEffect(() => setValue(promoCode), [promoCode]);

  return (
    // not a <form>: this sits inside the checkout form
    <div className="flex gap-2">
      <input
        value={value}
        onChange={(e) => setValue(e.target.value.toUpperCase())}
        placeholder="Promo code"
        aria-label="Promo code"
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            if (value.trim()) setPromoCode(value);
          }
        }}
        className="flex-1 min-w-0 rounded-full border border-stone/40 bg-white px-4 py-2.5 font-body text-body-md text-ink placeholder:text-stone-text focus:outline-none focus:border-deep-teal"
      />
      {promoCode && value === promoCode ? (
        <button type="button" onClick={() => setPromoCode("")} className="rounded-full border border-stone/50 px-4 font-label text-label-md text-ink hover:border-error hover:text-error">
          Remove
        </button>
      ) : (
        <button type="button" onClick={() => setPromoCode(value)} disabled={!value.trim()} className="rounded-full border border-onyx px-4 font-label text-label-md text-ink hover:bg-onyx hover:text-on-onyx disabled:opacity-40">
          Apply
        </button>
      )}
    </div>
  );
}

export function PromoMessage({ pricing }) {
  const promoCode = useShopStore((s) => s.promoCode);
  const promo = pricing?.promo;
  if (!promoCode || !promo) return null;
  return (
    <p className={`font-body text-body-sm -mt-2 ${promo.valid ? "text-deep-teal-text" : "text-error"}`}>
      {promo.message || (promo.valid ? `${promo.code} applied` : "This code can't be used")}
    </p>
  );
}

export default function PriceSummary({ pricing, fallback, currency, unpricedNote }) {
  const cur = pricing?.currency ?? currency;
  const subtotal = pricing?.subtotal ?? fallback;
  const total = pricing?.total ?? fallback;
  const shipping = pricing?.shipping;

  return (
    <>
      <dl className="flex flex-col gap-2 font-body text-body-md">
        <div className="flex justify-between">
          <dt className="text-stone-text">Subtotal</dt>
          <dd className="text-ink tabular-nums">{money(subtotal, cur)}</dd>
        </div>
        {(pricing?.discounts ?? []).map((d, i) => (
          <div key={i} className="flex justify-between gap-3">
            <dt className="text-deep-teal-text">{d.label}</dt>
            <dd className="text-deep-teal-text tabular-nums shrink-0">− {money(d.amount, cur)}</dd>
          </div>
        ))}
        <div className="flex justify-between">
          <dt className="text-stone-text">Shipping</dt>
          <dd className="text-ink tabular-nums">
            {shipping == null ? "Confirmed on WhatsApp" : shipping === 0 ? "Free" : money(shipping, cur)}
          </dd>
        </div>
      </dl>
      {pricing && cur !== currency && (
        <p className="rounded-md bg-mist-teal text-deep-teal-text px-3 py-2 font-body text-body-sm">
          Some items don't have a {currency} price yet, so this order is in {cur}.
        </p>
      )}
      {unpricedNote}
      {(pricing?.warnings ?? []).length > 0 && (
        <ul className="rounded-md bg-error/10 text-error px-3 py-2 font-body text-body-sm flex flex-col gap-1">
          {pricing.warnings.map((w, i) => (
            <li key={i}>{typeof w === "string" ? w : w.message ?? w.detail}</li>
          ))}
        </ul>
      )}
      <div className="flex justify-between items-baseline border-t border-stone/25 pt-4">
        <span className="font-label text-label-lg text-ink">Total</span>
        <span className="font-headline text-headline-md text-ink tabular-nums">{money(total, cur)}</span>
      </div>
    </>
  );
}
