import { Link } from "react-router-dom";

function DiamondOutline({ className = "" }) {
  return (
    <svg
      className={className}
      viewBox="0 0 64 52"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      aria-hidden="true"
    >
      <polygon points="16,6 48,6 60,20 32,46 4,20" />
      <line x1="4" y1="20" x2="60" y2="20" />
      <polyline points="16,6 22,20 32,46 42,20 48,6" />
      <line x1="22" y1="20" x2="32" y2="6" />
      <line x1="42" y1="20" x2="32" y2="6" />
    </svg>
  );
}

export default function OfferBanner() {
  return (
    <section className="max-w-7xl w-full mx-auto px-4 lg:px-8">
      <article className="rounded-md bg-mist-teal border border-diamond-teal/50 px-5 py-5 lg:px-10 lg:py-8 flex items-center justify-between gap-4 lg:gap-8">
        <div className="flex flex-col gap-1 lg:gap-2">
          <h2 className="font-headline text-headline-md lg:text-headline-lg text-ink">
            Buy 2, get <span className="hidden lg:inline">the </span>3rd free
          </h2>
          <p className="font-body text-body-sm lg:text-body-lg text-deep-teal-text">
            Mix &amp; match any handmade bracelets
            <span className="hidden lg:inline">, applied automatically at checkout</span>
          </p>
          <Link
            to="/shop/bracelets"
            className="font-label text-label-md lg:text-label-lg text-deep-teal-text underline underline-offset-4 mt-1 w-fit"
          >
            Shop the offer
          </Link>
        </div>
        <DiamondOutline className="w-14 h-12 lg:w-24 lg:h-20 shrink-0 text-diamond-teal" />
      </article>
    </section>
  );
}
