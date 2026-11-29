import { useRef, useState } from "react";

// Mobile: swipeable images with dots. Desktop: big image + thumbnail row.
export default function ProductGallery({ images, name, badge }) {
  const [active, setActive] = useState(0);
  const scroller = useRef(null);

  const onScroll = () => {
    const el = scroller.current;
    if (el) setActive(Math.round(el.scrollLeft / el.clientWidth));
  };

  const goTo = (i) => {
    setActive(i);
    scroller.current?.scrollTo({ left: i * scroller.current.clientWidth, behavior: "smooth" });
  };

  const badgeEl = badge && (
    <span className="absolute top-3 left-3 lg:top-4 lg:left-4 rounded-full bg-mist-teal border border-diamond-teal/40 text-deep-teal-text px-3 lg:px-3.5 py-1 font-label text-label-sm lg:text-label-md">
      {badge}
    </span>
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
              className="w-full h-full shrink-0 snap-center object-cover"
            />
          ))}
        </div>
        {badgeEl}
      </div>
      {images.length > 1 && (
        <div className="flex items-center justify-center gap-2 lg:hidden">
          {images.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => goTo(i)}
              aria-label={`Show photo ${i + 1}`}
              className={`size-2 rounded-full ${i === active ? "bg-onyx" : "bg-stone/40"}`}
            />
          ))}
        </div>
      )}

      {/* desktop: main + thumbnails */}
      <div className="hidden lg:block relative aspect-square w-full rounded-md bg-sand overflow-hidden border border-stone/25">
        <img src={images[active]} alt={name} className="w-full h-full object-cover" />
        {badgeEl}
      </div>
      {images.length > 1 && (
        <div className="hidden lg:grid grid-cols-4 gap-3">
          {images.slice(0, 4).map((src, i) => (
            <button
              key={src + i}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`Show photo ${i + 1}`}
              className={`aspect-square rounded-md bg-sand overflow-hidden ${
                i === active ? "border-2 border-diamond-teal" : "border border-stone/30 hover:border-diamond-teal"
              }`}
            >
              <img src={src} alt="" className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
