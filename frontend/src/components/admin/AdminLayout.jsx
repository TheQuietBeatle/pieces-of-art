import { NavLink, Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  ReceiptText,
  Package,
  Shapes,
  Ticket,
  BadgePercent,
  Lock,
  Settings,
  LogOut,
} from "lucide-react";
import logo from "../../assets/logo-light.png";
import { useAdminAuth } from "../../store/useAdminAuth";

const nav = [
  { to: "/admin", label: "Dashboard", short: "Home", icon: LayoutDashboard, end: true, mobile: true },
  { to: "/admin/orders", label: "Orders", short: "Orders", icon: ReceiptText, mobile: true },
  { to: "/admin/products", label: "Products", short: "Products", icon: Package, mobile: true },
  { label: "Categories", icon: Shapes },
  { to: "/admin/promos", label: "Promo Codes", icon: Ticket },
  { to: "/admin/offers", label: "Offers", short: "Offers", icon: BadgePercent, mobile: true },
  { to: "/admin/settings#lock", label: "Site Lock", short: "Lock", icon: Lock, mobile: true },
  { to: "/admin/settings", label: "Settings", icon: Settings, end: true },
];

const sideLink = (active) =>
  `flex items-center gap-3 rounded-md px-3.5 py-2.5 font-label text-label-md ${
    active ? "bg-deep-teal text-on-deep-teal" : "text-on-onyx/80 hover:text-diamond-teal"
  }`;

export default function AdminLayout() {
  const token = useAdminAuth((s) => s.token);
  const logout = useAdminAuth((s) => s.logout);
  const navigate = useNavigate();
  const { hash } = useLocation();
  // "Site Lock" and "Settings" share a page; the #lock hash decides which one lights up.
  const isOn = (to, isActive) => isActive && (to.includes("#") ? hash === to.slice(to.indexOf("#")) : !(to === "/admin/settings" && hash === "#lock"));
  if (!token) return <Navigate to="/admin/login" replace />;

  const signOut = () => {
    logout();
    navigate("/admin/login");
  };

  return (
    <div className="min-h-screen bg-pearl text-ink font-body flex">
      {/* desktop sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 min-h-screen sticky top-0 h-screen bg-onyx text-on-onyx flex-col justify-between border-r border-diamond-teal/30">
        <div className="flex flex-col gap-6 p-6">
          <NavLink to="/" className="flex justify-center border-b border-stone/30 pb-5" title="Open the shop">
            <img src={logo} alt="Pieces of Art by Youanna" className="h-20 w-auto object-contain" />
          </NavLink>
          <nav className="flex flex-col gap-1" aria-label="Admin navigation">
            {nav.map(({ to, label, icon: Icon, end }) =>
              to ? (
                <NavLink key={label} to={to} end={end} className={({ isActive }) => sideLink(isOn(to, isActive))}>
                  <Icon size={19} aria-hidden="true" />
                  <span>{label}</span>
                </NavLink>
              ) : (
                <span key={label} className={`${sideLink(false)} opacity-45 cursor-default`} title="Coming soon">
                  <Icon size={19} aria-hidden="true" />
                  <span>{label}</span>
                </span>
              )
            )}
          </nav>
        </div>
        <div className="p-6 border-t border-stone/30">
          <button type="button" onClick={signOut} className="flex items-center gap-3 text-stone hover:text-diamond-teal font-label text-label-md">
            <LogOut size={19} aria-hidden="true" />
            <span>Log out</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col pb-20 lg:pb-0">
        {/* mobile header */}
        <header className="lg:hidden bg-onyx text-on-onyx px-4 py-2 flex items-center justify-between sticky top-0 z-30 border-b border-diamond-teal/40">
          <NavLink to="/" title="Open the shop">
            <img src={logo} alt="Pieces of Art by Youanna" className="h-12 w-auto object-contain" />
          </NavLink>
          <button type="button" onClick={signOut} className="flex items-center gap-1.5 text-stone hover:text-diamond-teal font-label text-label-sm">
            <LogOut size={16} aria-hidden="true" /> Log out
          </button>
        </header>

        <main className="flex-1 px-4 py-5 lg:p-8 flex flex-col gap-6">
          <Outlet />
        </main>
      </div>

      {/* mobile bottom tabs */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 bg-onyx text-on-onyx border-t border-diamond-teal/40 grid grid-cols-5 py-2 z-30"
        aria-label="Admin tabs"
      >
        {nav
          .filter((n) => n.mobile)
          .map(({ to, short, icon: Icon, end }) =>
            to ? (
              <NavLink
                key={short}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex flex-col items-center gap-0.5 ${isOn(to, isActive) ? "text-diamond-teal" : "text-on-onyx/80"}`
                }
              >
                <Icon size={20} aria-hidden="true" />
                <span className="font-label text-label-sm">{short}</span>
              </NavLink>
            ) : (
              <span key={short} className="flex flex-col items-center gap-0.5 text-on-onyx/40" title="Coming soon">
                <Icon size={20} aria-hidden="true" />
                <span className="font-label text-label-sm">{short}</span>
              </span>
            )
          )}
      </nav>
    </div>
  );
}
