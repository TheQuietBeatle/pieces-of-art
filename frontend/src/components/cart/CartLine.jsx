import { Link } from "react-router-dom";
import { Trash2 } from "lucide-react";
import QuantitySelector from "../product/QuantitySelector";
import { useShopStore } from "../../store/useShopStore";
import { unitPrice, money } from "../../utils/cartTotals";
import { trackRemoveFromCart } from "../../utils/analytics";

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function customText(value) {
  if (value == null || value === "") return null;
  if (typeof File !== "undefined" && value instanceof File) return `Photo: ${value.name}`;
  if (typeof value === "object") return value.fileName ? `Photo: ${value.fileName} (add it again at checkout)` : null;
  return String(value);
}

export default function CartLine({ line, product }) {
  const currency = useShopStore((s) => s.currency);
  const setQty = useShopStore((s) => s.setQty);
  const removeFromCart = useShopStore((s) => s.removeFromCart);

  const labels = Object.fromEntries((product?.customizations ?? []).map((f) => [f.key, f.label]));
  const details = [
    line.variant && cap(line.variant),
    ...Object.entries(line.customization ?? {}).map(([k, v]) => {
      const text = customText(v);
      return text && `${labels[k] ?? cap(k.replaceAll("_", " "))}: ${text}`;
    }),
  ].filter(Boolean);

  const variantPic = product?.variantStock?.find((v) => v.name?.toLowerCase() === line.variant?.toLowerCase())?.pic;
  const image = variantPic || product?.image;
  const price = unitPrice(product, currency);
  const to = `/product/${line.id}`;

  return (
    <li className="flex gap-3 lg:gap-5 py-4 lg:py-6 border-b border-stone/25">
      <Link to={to} className="shrink-0 size-24 lg:size-32 rounded-md bg-sand overflow-hidden">
        {image && <img src={image} alt="" className="w-full h-full object-contain" />}
      </Link>

      <div className="flex-1 min-w-0 flex flex-col gap-2">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link to={to} className="font-headline text-headline-sm text-ink hover:text-deep-teal-text">
              {product?.name ?? "Product no longer available"}
            </Link>
            {details.map((d) => (
              <p key={d} className="font-body text-body-sm text-stone-text break-words">{d}</p>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              removeFromCart(line.key);
              trackRemoveFromCart({ ...line, product }, currency);
            }}
            aria-label={`Remove ${product?.name ?? "item"}`}
            className="shrink-0 size-9 flex items-center justify-center text-stone-text hover:text-error"
          >
            <Trash2 size={18} />
          </button>
        </div>

        <div className="mt-auto flex items-center justify-between gap-3 flex-wrap">
          <QuantitySelector value={line.qty} onChange={(q) => setQty(line.key, q)} />
          <div className="text-right">
            <p className="font-label text-label-lg text-ink tabular-nums">
              {price == null ? "Price on request" : money(price * line.qty, currency)}
            </p>
            {price != null && line.qty > 1 && (
              <p className="font-body text-body-sm text-stone-text tabular-nums">{money(price, currency)} each</p>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}
