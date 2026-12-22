import { BrowserRouter, Routes, Route } from "react-router-dom";
import { SpeedInsights } from "@vercel/speed-insights/react";
import Layout from "./components/layout/Layout";
import Home from "./pages/Home";
import ProductPage from "./pages/ProductPage";
import ShopPage from "./pages/ShopPage";
import CartPage from "./pages/CartPage";
import WishlistPage from "./pages/WishlistPage";
import CheckoutPage from "./pages/CheckoutPage";
import OrderConfirmedPage from "./pages/OrderConfirmedPage";
import InfoPage from "./pages/InfoPage";
import NotFoundPage from "./pages/NotFoundPage";
import AdminLayout from "./components/admin/AdminLayout";
import AdminLogin from "./pages/admin/AdminLogin";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminOrders from "./pages/admin/AdminOrders";
import AdminProducts from "./pages/admin/AdminProducts";
import AdminPromos from "./pages/admin/AdminPromos";
import AdminOffers from "./pages/admin/AdminOffers";
import AdminSettings from "./pages/admin/AdminSettings";
import AdminProductEdit from "./pages/admin/AdminProductEdit";
import AdminOrderDetail from "./pages/admin/AdminOrderDetail";
import SiteLockGate from "./components/layout/SiteLockGate";
import ScrollToTop from "./components/layout/ScrollToTop";
import Analytics from "./components/layout/Analytics";

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Analytics />
      <Routes>
        <Route path="admin/login" element={<AdminLogin />} />
        {/* full-page product editor (its own header, no admin sidebar) */}
        <Route path="admin/products/:id" element={<AdminProductEdit />} />
        <Route path="admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="orders" element={<AdminOrders />} />
          <Route path="orders/:id" element={<AdminOrderDetail />} />
          <Route path="products" element={<AdminProducts />} />
          <Route path="promos" element={<AdminPromos />} />
          <Route path="offers" element={<AdminOffers />} />
          <Route path="settings" element={<AdminSettings />} />
        </Route>
        <Route
          element={
            <SiteLockGate>
              <Layout />
            </SiteLockGate>
          }
        >
          <Route index element={<Home />} />
          <Route path="product/:id" element={<ProductPage />} />
          <Route path="shop/*" element={<ShopPage />} />
          <Route path="cart" element={<CartPage />} />
          <Route path="wishlist" element={<WishlistPage />} />
          <Route path="checkout" element={<CheckoutPage />} />
          <Route path="order/:number" element={<OrderConfirmedPage />} />
          <Route path="shipping" element={<InfoPage page="shipping" />} />
          <Route path="returns" element={<InfoPage page="returns" />} />
          <Route path="contact" element={<InfoPage page="contact" />} />
        </Route>
        {/* 404 stands alone: no shop header or footer */}
        <Route
          path="*"
          element={
            <SiteLockGate>
              <NotFoundPage />
            </SiteLockGate>
          }
        />
      </Routes>
      <SpeedInsights />
    </BrowserRouter>
  );
}
