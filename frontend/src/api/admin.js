// Admin API (FastAPI /api/admin/*). Every call sends the JWT from the admin login.
// Products here keep the backend's own field names (price, price_usd, in_stock...).
import { useAdminAuth } from "../store/useAdminAuth";

export class AdminError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function request(path, { method = "GET", body } = {}) {
  const token = useAdminAuth.getState().token;
  const isForm = body instanceof FormData;
  let res;
  try {
    res = await fetch(`/api/admin${path}`, {
      method,
      headers: {
        ...(body && !isForm ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: isForm ? body : body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new AdminError("Can't reach the server. Is the backend running?", 0);
  }
  if (res.status === 401) {
    useAdminAuth.getState().logout();
    throw new AdminError("Your session ended. Please log in again.", 401);
  }
  if (!res.ok) {
    let detail = "";
    try {
      detail = (await res.json()).detail;
    } catch {
      /* not json */
    }
    const msg =
      res.status === 404 || res.status === 405
        ? "This admin feature isn't on the server yet."
        : typeof detail === "string" && detail
          ? detail
          : `Request failed (${res.status})`;
    throw new AdminError(msg, res.status);
  }
  return res.status === 204 ? null : res.json();
}

export const adminLogin = (password) => request("/login", { method: "POST", body: { password } });
export const fetchStats = () => request("/stats");

export function fetchOrders({ status, q } = {}) {
  const qs = new URLSearchParams(Object.entries({ status, q }).filter(([, v]) => v));
  return request(`/orders${qs.size ? `?${qs}` : ""}`);
}
export const updateOrderStatus = (id, status) => request(`/orders/${id}`, { method: "PATCH", body: { status } });

export const fetchAdminProducts = () => request("/products");
export const createProduct = (data) => request("/products", { method: "POST", body: data });
export const updateProduct = (id, data) => request(`/products/${id}`, { method: "PATCH", body: data });
// Adds pieces with an atomic $inc on the server: { add } or { variants: { gold: 3 } }
export const restockProduct = (id, data) => request(`/products/${id}/restock`, { method: "POST", body: data });
export const deleteProduct = (id) => request(`/products/${id}`, { method: "DELETE" });

// Upload 1-10 photos (JPG, PNG, WEBP). Resolves to [{ url, name }] in the same order.
export function uploadProductPhotos(files) {
  const form = new FormData();
  [...files].forEach((file) => form.append("files", file));
  return request("/uploads", { method: "POST", body: form });
}

// Order flow, in order. "shipped" only appears on old orders (shown as Out for delivery).
export const ORDER_STATUSES = ["new", "confirmed", "preparing", "picked_up", "out_for_delivery", "delivered", "cancelled", "rejected"];
export const ORDER_FLOW = ["new", "confirmed", "preparing", "picked_up", "out_for_delivery", "delivered"];
export const REJECT_REASONS = ["Out of stock", "Payment not received", "Invalid address", "Customer request", "Other"];

export const fetchOrder = (id) => request(`/orders/${id}`);
// body: { status?, note?, tracking_number?, notify?, customer?, shipping? }
export const updateOrder = (id, body) => request(`/orders/${id}`, { method: "PATCH", body });
export const rejectOrder = (id, body) => request(`/orders/${id}/reject`, { method: "POST", body });
export const reopenOrder = (id) => request(`/orders/${id}/reopen`, { method: "POST", body: {} });
export const setOrderPayment = (id, status) => request(`/orders/${id}/payment`, { method: "POST", body: { status } });
// Confirm one piece of a pending order, or mark it unavailable ("pending" undoes it).
// When every piece is checked the server confirms the whole order.
export const setOrderItemState = (id, index, state, notify = true) =>
  request(`/orders/${id}/items/${index}`, { method: "POST", body: { state, notify } });
export const addOrderNote = (id, text) => request(`/orders/${id}/notes`, { method: "POST", body: { text } });

// Promo codes, offers, store settings
export const fetchPromos = () => request("/promos");
export const createPromo = (data) => request("/promos", { method: "POST", body: data });
// Makes `count` random codes with the same settings; returns the list of new codes.
export const generatePromos = (data) => request("/promos/generate", { method: "POST", body: data });
export const updatePromo = (id, data) => request(`/promos/${id}`, { method: "PATCH", body: data });
export const deletePromo = (id) => request(`/promos/${id}`, { method: "DELETE" });

export const fetchOffers = () => request("/offers");
export const createOffer = (data) => request("/offers", { method: "POST", body: data });
export const updateOffer = (id, data) => request(`/offers/${id}`, { method: "PATCH", body: data });
export const deleteOffer = (id) => request(`/offers/${id}`, { method: "DELETE" });

export const fetchSettings = () => request("/settings");
export const updateSettings = (data) => request("/settings", { method: "PATCH", body: data });
export const testNotify = () => request("/notify/test", { method: "POST" });
