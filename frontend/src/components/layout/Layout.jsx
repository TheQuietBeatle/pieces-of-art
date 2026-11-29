import { useState, useCallback } from "react";
import { Outlet } from "react-router-dom";
import UtilityStrip from "./UtilityStrip";
import Header from "./Header";
import MobileDrawer from "./MobileDrawer";
import Footer from "./Footer";

// Mobile layout below 1024px, desktop layout from the `lg:` breakpoint up.
export default function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  return (
    <div className="min-h-screen w-full bg-pearl flex flex-col">
      <UtilityStrip />
      <Header onMenuOpen={() => setMenuOpen(true)} />
      <MobileDrawer open={menuOpen} onClose={closeMenu} />

      <main className="flex-1 flex flex-col gap-10 pb-12 lg:gap-16 lg:pb-16">
        <Outlet />
      </main>

      <Footer />
    </div>
  );
}
