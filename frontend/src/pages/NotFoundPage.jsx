import { useEffect } from "react";
import { Link } from "react-router-dom";
import { useSiteInfo } from "../hooks/useSiteInfo";

// Shown for any shop URL that doesn't match a page (the catch-all route).
const links = [
  { to: "/shop", label: "Shop all" },
  { to: "/shop/jewelry", label: "Jewelry" },
  { to: "/shop/perfumes", label: "Perfumes" },
  { to: "/shop/necklaces", label: "Necklaces" },
];

export default function NotFoundPage() {
  const site = useSiteInfo();
  useEffect(() => {
    const prev = document.title;
    document.title = "Page not found · Pieces of Art";
    return () => {
      document.title = prev;
    };
  }, []);

  return (
    <div className="max-w-2xl w-full mx-auto px-4 lg:px-8 py-16 lg:py-24 flex flex-col items-center text-center gap-5">
      <span className="font-display text-[88px] lg:text-[120px] leading-none text-diamond-teal" aria-hidden="true">
        404
      </span>
      <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-ink">This piece has gone missing</h1>
      <p className="font-body text-body-lg text-stone-text max-w-md">
        The page you're looking for was moved, sold out, or never existed. Let's find you something just as lovely.
      </p>
      <div className="flex flex-wrap justify-center gap-3 mt-2">
        <Link to="/" className="rounded-full bg-onyx text-on-onyx px-6 py-3 font-label text-label-lg hover:bg-ink">
          Back to home
        </Link>
        <Link
          to="/shop"
          className="rounded-full border border-onyx text-ink px-6 py-3 font-label text-label-lg hover:bg-sand"
        >
          Continue shopping
        </Link>
      </div>
      <nav aria-label="Popular" className="flex flex-wrap justify-center gap-2 mt-4">
        {links.map((l) => (
          <Link
            key={l.to}
            to={l.to}
            className="rounded-full bg-sand border border-stone/25 px-4 py-1.5 font-label text-label-md text-ink hover:border-deep-teal"
          >
            {l.label}
          </Link>
        ))}
      </nav>
      <p className="font-body text-body-md text-stone-text mt-4">
        Looking for something specific?{" "}
        <a href={site.whatsapp} target="_blank" rel="noreferrer" className="text-deep-teal-text underline">
          Ask us on WhatsApp
        </a>
      </p>
    </div>
  );
}
