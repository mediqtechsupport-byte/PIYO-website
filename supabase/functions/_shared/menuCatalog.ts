/**
 * Authoritative Server-Side PIYO Grill & Restaurant Menu Price Catalog.
 * Prevents client-side DevTools / curl price tampering (e.g. changing ₱666 Bacolod Cansi to ₱1).
 * Synced directly with `src/data/menuData.js`.
 */

export type CatalogDish = {
  id: string;
  name: string;
  price: number;
  variants?: Record<string, number>;
};

export const AUTHORITATIVE_ADDONS: Record<string, { label: string; price: number }> = {
  "garlic-rice": { label: "Garlic Rice", price: 86 },
  "plain-rice": { label: "Plain Rice", price: 63 },
  atchara: { label: "Atchara", price: 33 },
  "mashed-potato": { label: "Mashed Potato", price: 148 },
  "calamansi-patis": { label: "Extra Calamansi & Sili", price: 0 },
  "chili-oil": { label: "House Chili Garlic Oil", price: 0 },
};

const ADDON_LABEL_TO_ID: Record<string, string> = {
  "add garlic rice": "garlic-rice",
  "extra garlic rice": "garlic-rice",
  "garlic rice": "garlic-rice",
  "add plain rice": "plain-rice",
  "plain rice": "plain-rice",
  "add atchara": "atchara",
  atchara: "atchara",
  "add mashed potato": "mashed-potato",
  "extra mashed potato": "mashed-potato",
  "mashed potato": "mashed-potato",
  "extra calamansi & sili": "calamansi-patis",
  "house chili garlic oil": "chili-oil",
};

export const AUTHORITATIVE_MENU: CatalogDish[] = [
  // Soups
  { id: "bacolod-cansi", name: "Bacolod Cansi", price: 666 },
  { id: "tagaytay-bulalo", name: "Bulalo", price: 666 },
  { id: "kbl-negros", name: "KBL (Kadyos, Baboy, Langka)", price: 666 },
  { id: "linutik", name: "Linutik", price: 401 },
  { id: "batchoy-overload", name: "Batchoy Overload", price: 286 },
  { id: "laswa-soup", name: "Laswa", price: 286 },
  { id: "pancit-molo", name: "Pancit Molo", price: 345 },
  { id: "sinigang-na-corned-beef", name: "Sinigang na Corned Beef", price: 666 },

  // Sinugba & Specials
  {
    id: "bacolod-chicken-inasal",
    name: "Bacolod Chicken Inasal",
    price: 366,
    variants: {
      "paa (leg quarter · ala carte)": 0,
      "pechopak (breast & wing · ala carte)": 0,
      "rice meal (rm · w/ rice)": 35,
    },
  },
  {
    id: "grilled-liempo",
    name: "Grilled Liempo",
    price: 516,
    variants: {
      "sinugba ala carte": 0,
      "rice meal (rm · ₱401)": -115,
    },
  },
  { id: "grilled-bangus", name: "Grilled Bangus", price: 447 },
  { id: "crispy-pata", name: "Crispy Pata", price: 1379 },
  { id: "boneless-lechon", name: "Boneless Lechon", price: 1138 },
  { id: "sizzling-bulalo-steak", name: "Sizzling Bulalo Steak", price: 953 },
  {
    id: "back-ribs",
    name: "Back Ribs",
    price: 976,
    variants: {
      "full sharing slab": 0,
      "rice meal (rm · ₱401)": -575,
    },
  },
  { id: "crispy-kare-kare", name: "Crispy Kare-Kare", price: 976 },
  { id: "sizzling-pork-sisig", name: "Sizzling Pork Sisig", price: 436 },
  { id: "homestyle-fried-chicken", name: "Piyo's Homestyle Fried Chicken", price: 369 },
  {
    id: "pork-barbecue",
    name: "Pork Barbecue",
    price: 366,
    variants: {
      "ala carte (3 skewers)": 0,
      "rice meal (rm · w/ steamed rice)": 35,
    },
  },
  { id: "corned-beef-and-cabbage", name: "Special Corned Beef & Cabbage", price: 695 },
  { id: "bisaya-style-pork-adobo", name: "Bisaya-Style Pork Adobo", price: 425 },
  { id: "daing-na-bangus-silog", name: "Daing na Bangus Silog", price: 385 },

  // Pasta & Pizza
  { id: "truffle-mushroom-pasta", name: "Truffle Mushroom Pasta", price: 401 },
  { id: "creamy-carbonara", name: "Creamy Carbonara", price: 401 },
  { id: "chicken-pesto-pasta", name: "Chicken Pesto Pasta", price: 401 },
  { id: "truffle-mushroom-pizza", name: 'Truffle Mushroom Pizza (10")', price: 677 },
  { id: "pork-adobo-pizza", name: 'Pork Adobo Pizza (10")', price: 677 },
  { id: "cuatro-quezo-pizza", name: 'Cuatro Quezo Pizza (10")', price: 677 },
  { id: "hawaiian-pizza", name: 'Hawaiian Pizza (10")', price: 677 },
  { id: "spicy-seafood-marinara", name: "Spicy Seafood Marinara", price: 465 },
  { id: "margherita-pizza", name: 'Margherita Pizza (10")', price: 677 },

  // Appetizers
  { id: "piyo-savory-wings", name: "Piyo Savory Wings", price: 552 },
  { id: "cheesy-beef-lumpia", name: "Cheesy Beef Lumpia", price: 309 },
  { id: "cheesy-chicken-lumpia", name: "Cheesy Chicken Lumpia", price: 309 },
  { id: "chicharon-bulaklak", name: "Chicharon Bulaklak", price: 247 },
  { id: "crispy-eggplant-sticks", name: "Crispy Eggplant Sticks", price: 217 },
  { id: "salted-egg-savory-wings", name: "Salted Egg Savory Wings", price: 575 },
  { id: "vegetable-lumpia", name: "Vegetable Lumpia", price: 265 },

  // Desserts
  { id: "biscoff-cheesecake", name: "Biscoff Cheesecake", price: 288 },
  { id: "triple-chocolate-cheesecake", name: "Triple Chocolate Cheesecake", price: 288 },
  { id: "ube-cheesecake", name: "Ube Cheesecake", price: 288 },

  // Refreshers & Drinks
  { id: "mango-dragon-swirl", name: "Mango Dragon Swirl", price: 197 },
  { id: "avocado-chill", name: "Avocado Chill", price: 175 },
  { id: "berry-burst", name: "Berry Burst", price: 175 },
  { id: "melon-breeze", name: "Melon Breeze", price: 175 },
  { id: "mango-dream", name: "Mango Dream", price: 175 },
  { id: "guyabano-breeze", name: "Guyabano Breeze", price: 164 },
  { id: "cucumber-lemonade", name: "Cucumber Lemonade (16 oz)", price: 102 },
  { id: "lemon-iced-tea", name: "Lemon Iced Tea (16 oz)", price: 102 },
  { id: "canned-softdrinks", name: "Canned Softdrinks (320 ml)", price: 91 },
  { id: "natures-spring-water", name: "Nature's Spring Water (500 ml)", price: 68 },

  // Coffee
  { id: "coffee-americano", name: "Americano", price: 171 },
  { id: "coffee-latte", name: "Latte", price: 183 },
  { id: "coffee-spanish-latte", name: "Spanish Latte", price: 183 },
  { id: "coffee-cappuccino", name: "Cappuccino", price: 183 },

  // Rice & Sides
  { id: "garlic-rice-side", name: "Garlic Rice", price: 86 },
  { id: "plain-rice-side", name: "Plain Rice", price: 63 },
  { id: "mashed-potato-side", name: "Mashed Potato", price: 148 },
  { id: "atchara-side", name: "Atchara", price: 33 },
];

const BY_ID = new Map<string, CatalogDish>();
const BY_NAME = new Map<string, CatalogDish>();
export const VALID_DISH_IDS = new Set<string>();
for (const d of AUTHORITATIVE_MENU) {
  BY_ID.set(d.id.toLowerCase(), d);
  BY_NAME.set(d.name.toLowerCase(), d);
  VALID_DISH_IDS.add(d.id);
}

export type IncomingOrderItem = {
  dishId?: string;
  name?: string;
  qty?: number;
  price?: number;
  variantLabel?: string;
  addonIds?: string[];
  meta?: string;
};

/**
 * Resolves an incoming item strictly against PIYO's authoritative menu prices.
 * Client-supplied `price` is NEVER trusted.
 */
export function resolveAuthoritativeItem(
  raw: IncomingOrderItem,
): { dishId: string; name: string; qty: number; price: number; meta?: string } | { error: string } {
  const byId = raw.dishId ? BY_ID.get(String(raw.dishId).trim().toLowerCase()) : undefined;
  const byName = raw.name ? BY_NAME.get(String(raw.name).trim().toLowerCase()) : undefined;
  const dish = byId || byName;

  if (!dish) {
    return {
      error: `Unknown menu item: "${String(raw.name || raw.dishId || "").slice(0, 60)}"`,
    };
  }

  const qty = Math.round(Number(raw.qty) || 1);
  if (!Number.isFinite(qty) || qty < 1 || qty > 15) {
    return { error: `Quantity for "${dish.name}" must be between 1 and 15.` };
  }

  // Resolve variant delta
  let variantDelta = 0;
  const variantCandidate = (raw.variantLabel || "").trim().toLowerCase();
  const metaText = String(raw.meta || "").trim();
  const metaLower = metaText.toLowerCase();

  if (dish.variants) {
    if (variantCandidate && variantCandidate in dish.variants) {
      variantDelta = dish.variants[variantCandidate];
    } else if (metaLower) {
      for (const [vLabel, delta] of Object.entries(dish.variants)) {
        if (metaLower.includes(vLabel)) {
          variantDelta = delta;
          break;
        }
      }
    }
  }

  // Resolve add-on total (deduplicated)
  const resolvedAddonIds = new Set<string>();
  if (Array.isArray(raw.addonIds)) {
    for (const id of raw.addonIds) {
      const key = String(id || "").trim().toLowerCase();
      if (key in AUTHORITATIVE_ADDONS) {
        resolvedAddonIds.add(key);
      }
    }
  } else if (metaLower.includes("+ ")) {
    const plusIdx = metaLower.indexOf("+ ");
    const addonPart = metaLower.slice(plusIdx + 2);
    for (const part of addonPart.split(",")) {
      const cleaned = part.trim();
      const mappedId = ADDON_LABEL_TO_ID[cleaned];
      if (mappedId) resolvedAddonIds.add(mappedId);
    }
  }

  let addonsTotal = 0;
  for (const id of resolvedAddonIds) {
    addonsTotal += AUTHORITATIVE_ADDONS[id].price;
  }

  const authoritativePrice = Math.max(1, dish.price + variantDelta + addonsTotal);

  return {
    dishId: dish.id,
    name: dish.name,
    qty,
    price: authoritativePrice,
    meta: metaText ? metaText.slice(0, 160) : undefined,
  };
}
