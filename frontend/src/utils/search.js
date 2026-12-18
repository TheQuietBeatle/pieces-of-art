// Product name search that works for English and Arabic.
// Arabic is matched loosely: harakat are ignored, أ/إ/آ = ا, ة = ه, ى = ي.

const HARAKAT = /[\u064B-\u0652\u0670\u0640]/g; // tashkeel + tatweel

export function normalize(text) {
  return String(text ?? "")
    .toLowerCase()
    .replace(HARAKAT, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/\s+/g, " ")
    .trim();
}

// true when every word of `query` appears somewhere in the given fields
export function matchesSearch(query, ...fields) {
  const words = normalize(query).split(" ").filter(Boolean);
  if (!words.length) return true;
  const hay = normalize(fields.filter(Boolean).join(" "));
  return words.every((w) => hay.includes(w));
}
