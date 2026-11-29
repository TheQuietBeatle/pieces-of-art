import { useShopStore } from "../../store/useShopStore";

export default function UtilityStrip() {
  const currency = useShopStore((s) => s.currency);

  return (
    <div className="bg-mist-teal text-on-mist-teal border-b border-diamond-teal/30">
      <div className="max-w-7xl mx-auto px-4 py-1.5 lg:px-8 lg:py-2 flex items-center justify-between">
        <p className="font-label text-label-md text-deep-teal-text">
          Buy 2 get 1 free on all bracelets
        </p>
        <div className="flex items-center gap-2.5 lg:gap-3 shrink-0">
          {/* TODO: hook up to react-i18next (i18n.changeLanguage + document.dir) */}
          <button type="button" className="font-label text-label-sm text-ink hover:text-deep-teal-text">
            EN | ع
          </button>
          <span className="text-stone/50" aria-hidden="true">|</span>
          <span className="font-label text-label-sm text-deep-teal-text tabular-nums">{currency}</span>
        </div>
      </div>
    </div>
  );
}
