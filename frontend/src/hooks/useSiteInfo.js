import { useEffect, useState } from "react";
import { contactLinks } from "../data/homeData";

// WhatsApp / Instagram / InstaPay from the admin Settings, with built-in fallbacks.
let cache = null;
let pending = null;

export const whatsappUrl = (number) => {
  let digits = String(number ?? "").replace(/\D/g, "");
  if (!digits) return contactLinks.whatsapp;
  if (digits.startsWith("0")) digits = `20${digits.slice(1)}`; // Egyptian local number
  return `https://wa.me/${digits}`;
};

const instagramUrl = (v) =>
  !v ? contactLinks.instagram : v.startsWith("http") ? v : `https://www.instagram.com/${v.replace(/^@/, "")}/`;

function shape(site) {
  return {
    whatsapp: whatsappUrl(site?.whatsapp_number || contactLinks.whatsappNumber),
    whatsappNumber: site?.whatsapp_number || contactLinks.whatsappNumber,
    instagram: instagramUrl(site?.instagram),
    instapay: site?.instapay_handle || null,
  };
}

export function useSiteInfo() {
  const [info, setInfo] = useState(() => shape(cache));
  useEffect(() => {
    if (cache) return undefined;
    let alive = true;
    pending ??= fetch("/api/site")
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((s) => (cache = s ?? {}));
    pending.then((s) => {
      if (alive) setInfo(shape(s));
    });
    return () => {
      alive = false;
    };
  }, []);
  return info;
}
