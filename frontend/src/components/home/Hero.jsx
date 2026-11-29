import { Link } from "react-router-dom";
import { heroImage } from "../../data/homeData";

const btn =
  "inline-flex items-center justify-center rounded-full px-5 py-2.5 lg:px-7 lg:py-3 font-label text-label-lg transition-colors duration-150 ease-state-change";

export default function Hero() {
  return (
    <section className="relative w-full h-96 overflow-hidden bg-sand">
      <img
        src={heroImage}
        alt="Handmade silver and gold jewelry on linen"
        className="w-full h-full object-cover"
      />
      <div className="absolute inset-0 bg-pearl/70 flex flex-col items-center justify-center text-center px-6 lg:px-8 gap-3 lg:gap-4">
        <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-onyx text-balance">
          Pieces of Art
        </h1>
        <p className="font-headline text-headline-sm lg:text-headline-md text-ink tracking-wide">
          Made with love
        </p>
        <div className="flex items-center gap-3 lg:gap-4 mt-2">
          <Link to="/shop/jewelry" className={`${btn} bg-onyx text-on-onyx hover:bg-ink`}>
            Shop Jewelry
          </Link>
          <Link to="/shop/perfumes" className={`${btn} border border-onyx bg-pearl text-onyx hover:bg-sand`}>
            Shop Perfumes
          </Link>
        </div>
      </div>
    </section>
  );
}
