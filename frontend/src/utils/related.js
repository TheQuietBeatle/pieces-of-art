// "You may also like": score every other product against the one being viewed.
// Shared tags count most, then same category / group, gender, material and a similar price.

const norm = (t) => String(t).trim().toLowerCase();

export function relatedProducts(product, all, groupOf = {}, limit = 4) {
  const tags = new Set((product.tags ?? []).map(norm));
  const group = groupOf[product.category];

  const score = (p) => {
    let s = 0;
    for (const t of p.tags ?? []) if (tags.has(norm(t))) s += 3;
    if (p.category && p.category === product.category) s += 4;
    else if (group && groupOf[p.category] === group) s += 2;
    if (p.gender && p.gender === product.gender) s += 1;
    if (p.material && p.material === product.material) s += 1;
    if (p.priceEGP != null && product.priceEGP != null) {
      const ratio = Math.min(p.priceEGP, product.priceEGP) / Math.max(p.priceEGP, product.priceEGP);
      if (ratio > 0.6) s += 1;
    }
    if (p.inStock === false) s -= 2;
    return s;
  };

  return all
    .filter((p) => p.id !== product.id)
    .map((p) => ({ p, s: score(p) }))
    .sort((a, b) => b.s - a.s || Number(!!b.p.featured) - Number(!!a.p.featured))
    .slice(0, limit)
    .map(({ p }) => p);
}
