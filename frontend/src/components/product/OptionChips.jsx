const swatch = {
  gold: "bg-gold-swatch",
  silver: "bg-silver-swatch",
};

const label = (v) => v.charAt(0).toUpperCase() + v.slice(1);

// Shows the silver/gold variant picker, or a single material chip if there are no variants.
export default function OptionChips({ variants, selected, onSelect, material }) {
  const chip = "inline-flex items-center gap-2 rounded-full px-4 py-1.5 lg:py-2 font-label text-label-md text-ink";

  if (!variants?.length) {
    if (!material) return null;
    const tone = /silver/i.test(material) ? "silver" : "gold";
    return (
      <div className="flex flex-col gap-2 lg:gap-2.5">
        <span className="font-label text-label-md text-ink">Material &amp; Finish</span>
        <div>
          <span className={`${chip} bg-mist-teal border border-diamond-teal`}>
            <span className={`size-3.5 rounded-full border border-stone/50 ${swatch[tone]}`} aria-hidden="true" />
            {material}
          </span>
        </div>
      </div>
    );
  }

  return (
    <fieldset className="flex flex-col gap-2 lg:gap-2.5">
      <legend className="font-label text-label-md text-ink mb-2">Finish</legend>
      <div className="flex items-center gap-2.5 lg:gap-3">
        {variants.map((v) => {
          const on = v === selected;
          return (
            <button
              key={v}
              type="button"
              aria-pressed={on}
              onClick={() => onSelect(v)}
              className={`${chip} border transition-colors ${
                on ? "bg-mist-teal border-diamond-teal" : "bg-pearl border-stone/40 hover:border-diamond-teal"
              }`}
            >
              <span className={`size-3.5 rounded-full border border-stone/50 ${swatch[v] ?? "bg-sand"}`} aria-hidden="true" />
              {label(v)}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
