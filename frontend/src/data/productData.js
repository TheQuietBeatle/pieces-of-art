// Placeholder product details, used when the backend is off.
// Same shape as toCardProduct() in api/products.js.
import { newArrivals } from "./homeData";

export const sampleProducts = [
  {
    id: "bracelet-stack",
    name: "Gold Layered Bracelet Stack",
    category: "bracelets",
    subtitle: "Set of 5 Bracelets",
    material: "Gold Stainless Steel",
    desc: "A mix of gold chains featuring white and black vancleefs. Perfect for stacking to elevate any outfit.",
    details:
      "Includes 5 individual bracelets designed to be worn stacked together or styled solo: white clover chain, sleek herringbone chain, black clover chain, bold link chain, and textured gold clover bracelet.",
    care: "Crafted from durable gold-toned stainless steel. Tarnish-resistant and gentle on skin; wipe gently with a soft cloth after wearing and store in your pouch.",
    priceEGP: 400,
    priceUSD: 13,
    compareAtEGP: 450,
    compareAtUSD: 15,
    badge: "Set of 5 · Offer",
    // TODO: replace with the real product photos
    image: "/images/cat_bracelets.jpg",
    images: [
      "/images/cat_bracelets.jpg",
      "/images/product_gold_cuff.jpg",
      "/images/product_pearl_bracelet.jpg",
      "/images/cat_earrings.jpg",
    ],
    customizations: [],
    inStock: true,
  },
  {
    id: "name-necklace",
    name: "Custom Name Necklace",
    category: "custom-name-necklaces",
    subtitle: "Made to order",
    material: "Gold Stainless Steel",
    desc: "Your name, or someone you love, in a delicate script pendant.",
    priceEGP: 650,
    priceUSD: 21,
    image: "/images/star-necklace-gold.jpg",
    images: ["/images/star-necklace-gold.jpg", "/images/star-necklace-silver.jpg", "/images/custom-name-necklace.jpg"],
    variants: ["silver", "gold"],
    customizations: [
      { key: "name_on_necklace", type: "text", label: "Name on the necklace", required: true, max_length: 12 },
    ],
    inStock: true,
  },
  ...newArrivals,
];

export const findSampleProduct = (id) => sampleProducts.find((p) => p.id === id);

export const shippingText =
  "Cash on delivery across Egypt (2–4 business days). Easy exchanges within 14 days for unworn pieces.";

export const categoryNames = {
  bracelets: "Bracelets",
  necklaces: "Necklaces",
  rings: "Rings",
  earrings: "Earrings",
  "custom-name-necklaces": "Name Necklaces",
  "custom-keychains": "Photo Keychains",
  men: "Men",
  women: "Women",
  "mini-travel": "Mini & Travel",
  "perfume-sets": "Perfume Sets",
  "accessories-sets": "Accessories Sets",
};
