import { Link } from "react-router-dom";
import { Menu, Search, Heart, ShoppingBag } from "lucide-react";
import logo from "../../assets/logo-light.png";
import { useShopStore } from "../../store/useShopStore";

const iconBtn =
  "relative w-8 h-8 lg:w-9 lg:h-9 flex items-center justify-center text-on-onyx hover:text-diamond-teal transition-colors";

function Badge({ count }) {
  if (!count) return null;
  return (
    <span className="absolute top-0.5 right-0 w-4 h-4 rounded-full bg-diamond-teal text-on-diamond-teal flex items-center justify-center font-label text-label-sm tabular-nums">
      {count}
    </span>
  );
}

const navLink =
  "font-label text-label-lg text-on-onyx hover:text-diamond-teal transition-colors duration-150";

export default function Header({ onMenuOpen, onSearchOpen, searchOpen = false }) {
  const wishlistCount = useShopStore((s) => s.wishlist.length);
  const cartCount = useShopStore((s) => s.cart.reduce((sum, i) => sum + i.qty, 0));

  return (
    <header className="bg-onyx text-on-onyx border-b border-diamond-teal/40">
      <div className="max-w-7xl mx-auto px-4 py-1.5 lg:px-8 lg:py-2 grid grid-cols-3 items-center">
        {/* left: hamburger on mobile, category links on desktop */}
        <div className="flex items-center">
          <button
            type="button"
            onClick={onMenuOpen}
            aria-label="Open menu"
            className="lg:hidden w-9 h-9 flex items-center justify-start text-on-onyx hover:text-diamond-teal"
          >
            <Menu size={24} />
          </button>
          <nav className="hidden lg:flex items-center gap-8" aria-label="Primary categories">
            <Link to="/shop" className={navLink}>Shop All</Link>
            <Link to="/shop/jewelry" className={navLink}>Jewelry</Link>
            <Link to="/shop/perfumes" className={navLink}>Perfumes</Link>
          </nav>
        </div>

        {/* center: logo */}
        <Link to="/" className="flex items-center justify-center" aria-label="Pieces of Art home">
          <img src={logo} alt="Pieces of Art by Youanna" className="h-16 lg:h-20 w-auto object-contain" />
        </Link>

        {/* right: icons */}
        <div className="flex items-center justify-end gap-3 lg:gap-4">
          <button
            type="button"
            onClick={onSearchOpen}
            aria-label={searchOpen ? "Close search" : "Search"}
            aria-expanded={searchOpen}
            className={`${iconBtn} ${searchOpen ? "text-diamond-teal!" : ""}`}
          >
            <Search size={21} />
          </button>
          <Link to="/wishlist" aria-label="Wishlist" className={iconBtn}>
            <Heart size={21} />
            <Badge count={wishlistCount} />
          </Link>
          <Link to="/cart" aria-label="Shopping bag" className={iconBtn}>
            <ShoppingBag size={21} />
            <Badge count={cartCount} />
          </Link>
        </div>
      </div>
    </header>
  );
}
