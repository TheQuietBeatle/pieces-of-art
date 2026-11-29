import { useEffect } from "react";
import { Link } from "react-router-dom";
import { X } from "lucide-react";
import logo from "../../assets/logo-light.png";

const menu = [
  {
    title: "Jewelry",
    links: [
      { name: "Bracelets", to: "/shop/bracelets" },
      { name: "Necklaces", to: "/shop/necklaces" },
      { name: "Rings", to: "/shop/rings" },
      { name: "Earrings", to: "/shop/earrings" },
    ],
  },
  {
    title: "Perfumes",
    links: [
      { name: "Men", to: "/shop/perfumes/men" },
      { name: "Women", to: "/shop/perfumes/women" },
      { name: "Mini & Travel", to: "/shop/perfumes/mini-travel" },
      { name: "Perfume Sets", to: "/shop/perfumes/perfume-sets" },
      { name: "Accessories Sets", to: "/shop/perfumes/accessories-sets" },
    ],
  },
];

export default function MobileDrawer({ open, onClose }) {
  // close on Escape + lock page scroll while open
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <>
      {/* backdrop */}
      <div className="fixed inset-0 bg-onyx/50 z-40" onClick={onClose} aria-hidden="true" />

      <aside className="fixed inset-y-0 left-0 w-72 bg-onyx text-on-onyx z-50 p-6 flex flex-col justify-between border-r border-diamond-teal/40">
        <div className="flex flex-col gap-6">
          <div className="flex items-center justify-between border-b border-stone/30 pb-4">
            <Link to="/" onClick={onClose} aria-label="Pieces of Art home">
              <img src={logo} alt="Pieces of Art by Youanna" className="h-16 w-auto object-contain" />
            </Link>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close menu"
              className="w-8 h-8 flex items-center justify-center text-on-onyx hover:text-diamond-teal"
            >
              <X size={22} />
            </button>
          </div>

          <nav className="flex flex-col gap-5" aria-label="Mobile categories">
            <Link
              to="/shop"
              onClick={onClose}
              className="font-headline text-headline-sm text-on-onyx hover:text-diamond-teal"
            >
              All Products
            </Link>
            {menu.map((group, i) => (
              <div
                key={group.title}
                className={`flex flex-col gap-2 ${i > 0 ? "border-t border-stone/30 pt-4" : ""}`}
              >
                <span className="font-headline text-headline-sm text-diamond-teal">{group.title}</span>
                <ul className="flex flex-col gap-2 pl-2">
                  {group.links.map((link) => (
                    <li key={link.to}>
                      <Link
                        to={link.to}
                        onClick={onClose}
                        className="font-body text-body-md text-on-onyx hover:text-diamond-teal"
                      >
                        {link.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className="border-t border-stone/30 pt-4 flex items-center justify-between">
          <span className="font-label text-label-md text-stone">Language</span>
          {/* TODO: hook up to react-i18next */}
          <button
            type="button"
            className="rounded-full border border-diamond-teal/60 px-3.5 py-1 font-label text-label-md text-on-onyx"
          >
            EN | العربية
          </button>
        </div>
      </aside>
    </>
  );
}
