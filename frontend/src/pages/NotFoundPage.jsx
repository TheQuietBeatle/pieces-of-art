import { useEffect } from "react";
import { brandStoryImage } from "../data/homeData";

// 404, exactly Oga's Stitch HTML (Dec 2026): no shop header or footer.
export default function NotFoundPage() {
  useEffect(() => {
    const prev = document.title;
    document.title = "Page not found · Pieces of Art";
    return () => {
      document.title = prev;
    };
  }, []);

  return (
    <div className="min-h-screen w-full bg-pearl text-ink font-body antialiased flex flex-col">
      <main className="relative flex-1 flex items-center justify-center px-4 lg:px-8 py-16 overflow-hidden bg-sand">
        <img src={brandStoryImage} alt="Artisan crafting jewelry by hand" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-pearl/75" aria-hidden="true" />
        <div className="relative z-10 max-w-3xl w-full flex flex-col items-center gap-8">
          <section className="w-full rounded-lg border border-stone/30 bg-sand overflow-hidden">
            <div className="bg-onyx text-on-onyx px-6 py-3 flex items-center justify-between border-b border-diamond-teal/40">
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-diamond-teal inline-block" aria-hidden="true" />
                <span className="font-label text-label-md text-on-onyx/90">Pieces of Art · Archive 404</span>
              </div>
              <div className="flex items-center gap-2" aria-hidden="true">
                <span className="w-2.5 h-2.5 rounded-full bg-stone/60 inline-block" />
                <span className="w-2.5 h-2.5 rounded-full bg-stone/60 inline-block" />
                <span className="w-2.5 h-2.5 rounded-full bg-diamond-teal inline-block" />
              </div>
            </div>

            <div className="bg-sand px-6 lg:px-10 py-16 flex flex-col items-center text-center gap-4">
              <span className="inline-flex items-center rounded-full bg-mist-teal border border-diamond-teal/50 px-4 py-1 font-label text-label-md text-deep-teal-text tabular-nums">
                Error 404
              </span>
              <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-ink text-balance">Page not found</h1>
              <p className="font-body text-body-lg text-stone-text text-pretty max-w-md">
                The link may be broken, or the page may have been moved.
              </p>
            </div>

            <div className="bg-pearl border-t border-stone/25 px-6 py-2.5 flex items-center justify-between">
              <span className="font-body text-body-sm text-stone-text">piecesofart.eg / 404</span>
              <span className="font-label text-label-sm text-deep-teal-text">Made with love</span>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
