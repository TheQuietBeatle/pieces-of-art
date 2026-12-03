import { useEffect, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { useShopStore } from "../../store/useShopStore";

// "(+ EGP 50)" next to a paid add-on, in the visitor's currency
function Extra({ field }) {
  const currency = useShopStore((s) => s.currency);
  const usd = currency === "USD" && field.extra_price_usd != null;
  const amount = usd ? field.extra_price_usd : field.extra_price;
  if (!amount) return null;
  return (
    <span className="font-body text-body-sm text-deep-teal-text">
      {" "}(+ {usd ? "USD" : "EGP"} {Number(amount).toLocaleString("en-US")})
    </span>
  );
}

// Renders one input per customization: a text box (e.g. name on necklace)
// or a photo upload (e.g. photo keychain). `values` is { [key]: string | File }.
export default function CustomizationFields({ fields, values, onChange, showErrors }) {
  if (!fields?.length) return null;

  return (
    <div className="flex flex-col gap-4">
      {fields.map((f) =>
        f.type === "image" ? (
          <ImageField key={f.key} field={f} value={values[f.key]} onChange={onChange} showErrors={showErrors} />
        ) : (
          <TextField key={f.key} field={f} value={values[f.key] ?? ""} onChange={onChange} showErrors={showErrors} />
        )
      )}
    </div>
  );
}

function TextField({ field, value, onChange, showErrors }) {
  const missing = showErrors && field.required && !value.trim();
  return (
    <label className="flex flex-col gap-2">
      <span className="font-label text-label-md text-ink">
        {field.label}
        {field.required ? <span className="text-error"> *</span> : <span className="font-body text-body-sm text-stone-text"> (optional)</span>}
        <Extra field={field} />
      </span>
      <input
        type="text"
        value={value}
        maxLength={field.max_length}
        onChange={(e) => onChange(field.key, e.target.value)}
        placeholder="Type here"
        className={`rounded-md border bg-white px-4 py-2.5 font-body text-body-md text-ink placeholder:text-stone outline-none focus:border-diamond-teal focus:ring-2 focus:ring-diamond-teal/30 ${
          missing ? "border-error" : "border-stone/40"
        }`}
      />
      <span className="flex justify-between font-body text-body-sm text-stone-text">
        <span>{missing ? "Please fill this in" : ""}</span>
        {field.max_length && (
          <span className="tabular-nums">
            {value.length}/{field.max_length}
          </span>
        )}
      </span>
    </label>
  );
}

function ImageField({ field, value, onChange, showErrors }) {
  const [preview, setPreview] = useState(null);
  const missing = showErrors && field.required && !value;

  useEffect(() => {
    if (!(value instanceof File)) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(value);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [value]);

  return (
    <div className="flex flex-col gap-2">
      <span className="font-label text-label-md text-ink">
        {field.label}
        {field.required ? <span className="text-error"> *</span> : <span className="font-body text-body-sm text-stone-text"> (optional)</span>}
        <Extra field={field} />
      </span>
      {preview ? (
        <div className="relative w-28 aspect-square rounded-md overflow-hidden border border-stone/40">
          <img src={preview} alt="Your photo" className="w-full h-full object-cover" />
          <button
            type="button"
            onClick={() => onChange(field.key, null)}
            aria-label="Remove photo"
            className="absolute top-1 right-1 size-6 rounded-full bg-pearl/90 text-ink flex items-center justify-center"
          >
            <X size={14} />
          </button>
        </div>
      ) : (
        <label
          className={`flex items-center gap-3 rounded-md border border-dashed bg-white px-4 py-3 cursor-pointer hover:border-diamond-teal ${
            missing ? "border-error" : "border-stone/50"
          }`}
        >
          <ImagePlus size={20} className="text-deep-teal-text" />
          <span className="font-body text-body-md text-ink">Upload a photo</span>
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => onChange(field.key, e.target.files?.[0] ?? null)}
          />
        </label>
      )}
      {missing && <span className="font-body text-body-sm text-error">Please add a photo</span>}
    </div>
  );
}
