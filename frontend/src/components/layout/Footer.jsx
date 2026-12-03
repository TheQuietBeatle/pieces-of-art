import { Link } from "react-router-dom";
import logo from "../../assets/logo-light.png";
import { useSiteInfo } from "../../hooks/useSiteInfo";

const linkClass =
  "font-body text-body-sm lg:text-body-md text-on-onyx/85 hover:text-diamond-teal transition-colors";

export default function Footer() {
  const contactLinks = useSiteInfo();
  return (
    <footer className="bg-onyx text-on-onyx border-t border-diamond-teal/40">
      <div className="max-w-7xl mx-auto px-6 py-8 lg:px-8 lg:py-12 flex flex-col items-center text-center gap-5 lg:gap-6">
        <div className="flex flex-col items-center gap-1">
          <img src={logo} alt="Pieces of Art by Youanna" className="h-24 lg:h-28 w-auto object-contain" />
          <p className="font-display text-display-sm text-diamond-teal">Made with love</p>
        </div>

        <nav
          className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 lg:gap-8 border-t border-stone/30 pt-4 lg:pt-6 w-full"
          aria-label="Footer links"
        >
          <Link to="/shipping" className={linkClass}>Shipping</Link>
          <Link to="/returns" className={linkClass}>Returns</Link>
          <Link to="/contact" className={linkClass}>Contact</Link>
          <a href={contactLinks.instagram} target="_blank" rel="noreferrer" className={linkClass}>Instagram</a>
          <a href={contactLinks.whatsapp} target="_blank" rel="noreferrer" className={linkClass}>WhatsApp</a>
        </nav>

        <p className="font-body text-body-sm text-stone">
          © {new Date().getFullYear()} Pieces of Art · Handmade in Egypt ·{" "}
          <Link to="/admin/login" className="hover:text-diamond-teal transition-colors">
            Admin sign in
          </Link>
        </p>
      </div>
    </footer>
  );
}
