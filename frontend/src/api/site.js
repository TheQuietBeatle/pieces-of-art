// Site lock. While the owner has the shop locked, the API answers 423 unless the visitor
// unlocked it with the password; the token from that is sent on every /api call.
const KEY = "pieces-of-art-site-token";
export const LOCK_EVENT = "site-locked";

export function getSiteToken() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}
function setSiteToken(token) {
  try {
    if (token) localStorage.setItem(KEY, token);
    else localStorage.removeItem(KEY);
  } catch {
    /* private mode */
  }
}

// Wrap fetch once: add X-Site-Token to /api requests and announce 423s.
let installed = false;
export function installSiteFetch() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  const original = window.fetch.bind(window);
  window.fetch = async (input, init = {}) => {
    const url = typeof input === "string" ? input : input?.url ?? "";
    const isApi = url.startsWith("/api") || url.startsWith(`${window.location.origin}/api`);
    const token = isApi ? getSiteToken() : null;
    if (token && !url.includes("/api/admin")) {
      const headers = new Headers(init.headers || (typeof input !== "string" ? input.headers : undefined));
      if (!headers.has("X-Site-Token")) headers.set("X-Site-Token", token);
      init = { ...init, headers };
    }
    const res = await original(input, init);
    if (isApi && res.status === 423) window.dispatchEvent(new Event(LOCK_EVENT));
    return res;
  };
}

export async function fetchSite() {
  const res = await fetch("/api/site");
  if (!res.ok) throw new Error(`site ${res.status}`);
  return res.json();
}

export async function unlockSite(password) {
  const res = await fetch("/api/site/unlock", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
  });
  if (res.status === 401) throw new Error("That password isn't right.");
  if (!res.ok) throw new Error("Couldn't unlock right now. Please try again.");
  const { token } = await res.json();
  setSiteToken(token);
  return token;
}

export const clearSiteToken = () => setSiteToken(null);
