import { useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

// Controlled gallery: the page owns `active` so picking Silver/Gold can jump to that photo.
// Mobile: swipe + dots + arrows. Desktop: big image + arrows + thumbnail row.
// Photos use object-contain, so images that aren't square are shown whole (never cropped).
export default function ProductGallery({ images, name, badge, active, onChange }) {
  const scroller = useRef(null);
  const count = images.length;
  const go = (i) => onChange((i + count) % count);

  // keep the mobile swipe position in sync when `active` changes from outside (arrows, variant)
  useEffect(() => {
    const el = scroller.current;
    if (!el || !el.clientWidth) return;
    const target = active * el.clientWidth;
    if (Math.abs(el.scrollLeft - target) > 4) el.scrollTo({ left: target, behavior: "smooth" });
  }, [active]);

  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    if (i !== active) onChange(i);
  };

  const badgeEl = badge && (
    <span className="absolute top-3 left-3 lg:top-4 lg:left-4 z-10 rounded-full bg-mist-teal border border-diamond-teal/40 text-deep-teal-text px-3 lg:px-3.5 py-1 font-label text-label-sm lg:text-label-md">
      {badge}
    </span>
  );

  const arrows = count > 1 && (
    <>
      <button
        type="button"
        onClick={() => go(active - 1)}
        aria-label="Previous photo"
        className="absolute left-2 lg:left-3 top-1/2 -translate-y-1/2 z-10 size-9 lg:size-10 rounded-full bg-pearl/90 border border-stone/25 text-ink flex items-center justify-center shadow-sm hover:text-deep-teal-text hover:border-diamond-teal transition-colors"
      >
        <ChevronLeft size={20} className="rtl:rotate-180" />
      </button>
      <button
        type="button"
        onClick={() => go(active + 1)}
        aria-label="Next photo"
        className="absolute right-2 lg:right-3 top-1/2 -translate-y-1/2 z-10 size-9 lg:size-10 rounded-full bg-pearl/90 border border-stone/25 text-ink flex items-center justify-center shadow-sm hover:text-deep-teal-text hover:border-diamond-teal transition-colors"
      >
        <ChevronRight size={20} className="rtl:rotate-180" />
      </button>
    </>
  );

  return (
    <div className="flex flex-col gap-3 lg:gap-4">
      {/* mobile: swipe */}
      <div className="relative lg:hidden">
        <div
          ref={scroller}
          onScroll={onScroll}
          className="flex overflow-x-auto snap-x snap-mandatory no-scrollbar aspect-square w-full rounded-md bg-sand border border-stone/25"
        >
          {images.map((src, i) => (
            <img
              key={src + i}
              src={src}
              alt={i === 0 ? name : `${name}, photo ${i + 1}`}
              className="w-full h-full shrink-0 snap-center object-contain"
            />
          ))}
        </div>
        {badgeEl}
        {arrows}
      </div>
      {count > 1 && (
        <div className="flex items-center justify-center gap-2 lg:hidden">
          {images.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => onChange(i)}
              aria-label={`Show photo ${i + 1}`}
              className={`size-2 rounded-full ${i === active ? "bg-onyx" : "bg-stone/40"}`}
            />
          ))}
        </div>
      )}

      {/* desktop: main + thumbnails */}
      <div className="hidden lg:block relative aspect-square w-full rounded-md bg-sand overflow-hidden border border-stone/25">
        <img src={images[active]} alt={name} className="w-full h-full object-contain" />
        {badgeEl}
        {arrows}
      </div>
      {count > 1 && (
        <div className="hidden lg:grid grid-cols-4 gap-3">
          {images.map((src, i) => (
            <button
              key={src + i}
              type="button"
              onClick={() => onChange(i)}
              aria-label={`Show photo ${i + 1}`}
              className={`aspect-square rounded-md bg-sand overflow-hidden ${
                i === active ? "border-2 border-diamond-teal" : "border border-stone/30 hover:border-diamond-teal"
              }`}
            >
              <img src={src} alt="" className="w-full h-full object-contain" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
