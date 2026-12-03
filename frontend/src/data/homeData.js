// Placeholder data until the FastAPI + MongoDB backend is ready.

// Images live in frontend/public/images/ (file names match Stitch's export).
// Later these will come from Cloudinary via the backend.
const IMG = {
  hero: "/images/cat_necklaces.jpg", // no hero image in the Stitch export yet; swap for a real one later
  bracelets: "/images/cat_bracelets.jpg",
  necklaces: "/images/cat_necklaces.jpg",
  rings: "/images/cat_rings.jpg",
  earrings: "/images/cat_earrings.jpg",
  pearlBracelet: "/images/product_pearl_bracelet.jpg",
  goldCuff: "/images/product_gold_cuff.jpg",
  pendant: "/images/product_diamond_necklace.jpg",
  perfume: "/images/product_amber_perfume.jpg",
  perfumeMen: "/images/cat_perfumes.jpg",
  artisan: "/images/brand_story_craft.jpg",
};

export const heroImage = IMG.hero;
export const brandStoryImage = IMG.artisan;

export const jewelryCategories = [
  { slug: "bracelets", name: "Bracelets", image: IMG.bracelets },
  { slug: "necklaces", name: "Necklaces", image: IMG.necklaces },
  { slug: "rings", name: "Rings", image: IMG.rings },
  { slug: "earrings", name: "Earrings", image: IMG.earrings },
];

export const perfumeCategories = [
  { slug: "men", name: "Men", image: IMG.perfumeMen },
  { slug: "women", name: "Women", image: IMG.perfume },
  { slug: "mini-travel", name: "Mini & Travel", image: IMG.perfumeMen },
  { slug: "perfume-sets", name: "Perfume Sets", image: IMG.perfume },
  { slug: "accessories-sets", name: "Accessories Sets", image: IMG.earrings, wide: true },
];

export const newArrivals = [
  {
    id: "p1",
    name: "Twisted Pearl Bracelet",
    image: IMG.pearlBracelet,
    priceEGP: 1250,
    priceUSD: 40,
    badge: "Buy 2 get 1",
    variants: ["silver", "gold"],
  },
  {
    id: "p2",
    name: "Hammered Gold Cuff",
    image: IMG.goldCuff,
    priceEGP: 850,
    priceUSD: 28,
    variants: ["silver", "gold"],
  },
  {
    id: "p3",
    name: "Diamond Line Pendant",
    image: IMG.pendant,
    priceEGP: 1450,
    priceUSD: 46,
    variants: ["silver", "gold"],
  },
  {
    id: "p4",
    name: "Nile Musk",
    image: IMG.perfume,
    priceEGP: 1100,
    priceUSD: 35,
    size: "50 ml",
  },
];

// Fallbacks; the live values come from the admin Settings (GET /api/site) via useSiteInfo.
export const contactLinks = {
  instagram: "https://www.instagram.com/pieces._of_.art/",
  whatsapp: "https://wa.me/201206860607",
  whatsappNumber: "01206860607",
};
