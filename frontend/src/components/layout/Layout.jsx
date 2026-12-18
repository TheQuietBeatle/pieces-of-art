import { useState, useCallback } from "react";
import { Outlet, useLocation } from "react-router-dom";
import UtilityStrip from "./UtilityStrip";
import Header from "./Header";
import MobileDrawer from "./MobileDrawer";
import Footer from "./Footer";
import SearchBar from "./SearchBar";

// Mobile layout below 1024px, desktop layout from the `lg:` breakpoint up.
export default function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  // Search stays open only on the page it was opened on, so any navigation closes it.
  const { pathname } = useLocation();
  const [searchPath, setSearchPath] = useState(null);
  const searchOpen = searchPath === pathname;
  const closeSearch = useCallback(() => setSearchPath(null), []);

  return (
    <div className="min-h-screen w-full bg-pearl flex flex-col">
      <UtilityStrip />
      <div className="sticky top-0 z-30">
        <Header
          onMenuOpen={() => setMenuOpen(true)}
          onSearchOpen={() => setSearchPath(searchOpen ? null : pathname)}
          searchOpen={searchOpen}
        />
        <SearchBar open={searchOpen} onClose={closeSearch} />
      </div>
      <MobileDrawer open={menuOpen} onClose={closeMenu} />

      <main className="flex-1 flex flex-col gap-10 pb-12 lg:gap-16 lg:pb-16">
        <Outlet />
      </main>

      <Footer />
    </div>
  );
}
