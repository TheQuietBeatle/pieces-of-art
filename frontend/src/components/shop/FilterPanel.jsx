import Chip from "./Chip";
import { PRICE_RANGES } from "../../utils/catalog";

const select =
  "w-full rounded-[8px] bg-white border border-stone/40 px-3 py-2 font-body text-body-md text-ink outline-none focus:border-diamond-teal focus:ring-1 focus:ring-diamond-teal";
const section = "flex flex-col gap-2 border-t border-stone/25 pt-4";
const title = "font-label text-label-md text-ink";

// Gender / Material / Price / In stock. Used by the desktop sidebar and the mobile sheet.
// `genders` and `materials` are built from the products that exist, so there are no empty options.
export default function FilterPanel({ filters, onChange, genders, materials, chipSize = "sm" }) {
  const set = (patch) => onChange({ ...filters, ...patch });
  const label = (g) => g.charAt(0).toUpperCase() + g.slice(1);

  return (
    <div className="flex flex-col gap-4">
      {genders.length > 0 && (
        <div className="flex flex-col gap-2">
          <span className={title}>Gender</span>
          <div className="flex flex-wrap gap-2">
            {["all", ...genders].map((g) => (
              <Chip key={g} size={chipSize} active={filters.gender === g} onClick={() => set({ gender: g })}>
                {g === "all" ? "All" : label(g)}
              </Chip>
            ))}
          </div>
        </div>
      )}

      {materials.length > 0 && (
        <div className={genders.length ? section : "flex flex-col gap-2"}>
          <label htmlFor={`material-${chipSize}`} className={title}>Material</label>
          <select
            id={`material-${chipSize}`}
            value={filters.material}
            onChange={(e) => set({ material: e.target.value })}
            className={select}
          >
            <option value="all">All materials</option>
            {materials.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>
      )}

      <div className={section}>
        <label htmlFor={`price-${chipSize}`} className={title}>Price range</label>
        <select
          id={`price-${chipSize}`}
          value={filters.price}
          onChange={(e) => set({ price: e.target.value })}
          className={select}
        >
          {PRICE_RANGES.map((r) => (
            <option key={r.value} value={r.value}>{r.label}</option>
          ))}
        </select>
      </div>

      <label className={`${section} !flex-row items-center justify-between cursor-pointer`}>
        <span className={title}>In stock only</span>
        <input
          type="checkbox"
          checked={filters.inStock}
          onChange={(e) => set({ inStock: e.target.checked })}
          className="size-4 accent-onyx"
        />
      </label>
    </div>
  );
}
