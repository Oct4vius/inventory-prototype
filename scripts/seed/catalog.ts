import type { TablesInsert } from "@/lib/database.types";
import type { Rng } from "./rng";

/**
 * Static catalog: suppliers, categories and product names.
 * Reliability numbers here are internal to the generator: they shape the purchase-order
 * history, and the app then measures reliability from that history (it never sees these).
 */

export type Category =
  | "Kitchen"
  | "Home"
  | "Personal Care"
  | "Outdoor"
  | "Pet"
  | "Baby"
  | "Fitness"
  | "Travel";

export type SupplierProfile = TablesInsert<"suppliers"> & {
  domestic: boolean;
  /** Typical quoted lead time; each product option varies a little around it. */
  baseLeadDays: number;
  /** Share of POs received on or before the expected date. */
  onTimeRate: number;
  /** Average days late when a PO is late. */
  meanDaysLateWhenLate: number;
  categories: Category[];
};

export const LATE_SUPPLIER_CODE = "SUP-08";

export const SUPPLIERS: SupplierProfile[] = [
  { code: "SUP-01", name: "Great Lakes Housewares", country: "United States", payment_terms_days: 30, domestic: true, baseLeadDays: 10, onTimeRate: 0.96, meanDaysLateWhenLate: 2, categories: ["Kitchen", "Home"] },
  { code: "SUP-02", name: "Lone Star Plastics", country: "United States", payment_terms_days: 30, domestic: true, baseLeadDays: 8, onTimeRate: 0.93, meanDaysLateWhenLate: 2, categories: ["Kitchen", "Baby", "Pet"] },
  { code: "SUP-03", name: "Carolina Textile Co.", country: "United States", payment_terms_days: 45, domestic: true, baseLeadDays: 14, onTimeRate: 0.92, meanDaysLateWhenLate: 3, categories: ["Home", "Baby", "Travel"] },
  { code: "SUP-04", name: "Cascade Outdoor Supply", country: "United States", payment_terms_days: 30, domestic: true, baseLeadDays: 12, onTimeRate: 0.94, meanDaysLateWhenLate: 2, categories: ["Outdoor", "Fitness"] },
  { code: "SUP-05", name: "Monterrey Manufacturing", country: "Mexico", payment_terms_days: 45, domestic: true, baseLeadDays: 18, onTimeRate: 0.9, meanDaysLateWhenLate: 3, categories: ["Kitchen", "Home", "Fitness"] },
  { code: "SUP-06", name: "Bajio Industrial", country: "Mexico", payment_terms_days: 60, domestic: true, baseLeadDays: 20, onTimeRate: 0.88, meanDaysLateWhenLate: 3, categories: ["Pet", "Outdoor", "Personal Care"] },
  { code: "SUP-07", name: "Shenzhen Brightway Electronics", country: "China", payment_terms_days: 60, domestic: false, baseLeadDays: 45, onTimeRate: 0.91, meanDaysLateWhenLate: 4, categories: ["Personal Care", "Baby", "Travel", "Home"] },
  // The consistently late supplier (scenario 3): about half its POs arrive late, by ~19 days.
  { code: LATE_SUPPLIER_CODE, name: "Ningbo Harbor Trading", country: "China", payment_terms_days: 60, domestic: false, baseLeadDays: 50, onTimeRate: 0.48, meanDaysLateWhenLate: 19, categories: ["Kitchen", "Home", "Outdoor", "Pet"] },
  { code: "SUP-09", name: "Guangzhou Pearl Housewares", country: "China", payment_terms_days: 90, domestic: false, baseLeadDays: 48, onTimeRate: 0.89, meanDaysLateWhenLate: 4, categories: ["Kitchen", "Home"] },
  // Mediocre reliability: the cheap but slow option in scenario 4.
  { code: "SUP-10", name: "Saigon Home Goods", country: "Vietnam", payment_terms_days: 60, domestic: false, baseLeadDays: 55, onTimeRate: 0.78, meanDaysLateWhenLate: 6, categories: ["Home", "Kitchen", "Travel"] },
  { code: "SUP-11", name: "Hanoi Craft Export", country: "Vietnam", payment_terms_days: 90, domestic: false, baseLeadDays: 60, onTimeRate: 0.87, meanDaysLateWhenLate: 4, categories: ["Baby", "Pet", "Home"] },
  { code: "SUP-12", name: "Jaipur Textile Exports", country: "India", payment_terms_days: 60, domestic: false, baseLeadDays: 62, onTimeRate: 0.86, meanDaysLateWhenLate: 5, categories: ["Home", "Travel", "Baby"] },
  { code: "SUP-13", name: "Coimbatore Steelworks", country: "India", payment_terms_days: 90, domestic: false, baseLeadDays: 65, onTimeRate: 0.88, meanDaysLateWhenLate: 4, categories: ["Kitchen", "Fitness"] },
  { code: "SUP-14", name: "Rheinland Precision GmbH", country: "Germany", payment_terms_days: 30, domestic: false, baseLeadDays: 35, onTimeRate: 0.97, meanDaysLateWhenLate: 2, categories: ["Kitchen", "Personal Care"] },
  { code: "SUP-15", name: "Taichung Fitness Works", country: "Taiwan", payment_terms_days: 45, domestic: false, baseLeadDays: 40, onTimeRate: 0.93, meanDaysLateWhenLate: 3, categories: ["Fitness", "Outdoor", "Travel"] },
];

export function supplierByCode(code: string): SupplierProfile {
  const supplier = SUPPLIERS.find((s) => s.code === code);
  if (!supplier) throw new Error(`Unknown supplier ${code}`);
  return supplier;
}

/** Quoted lead-time ranges by region. */
export const LEAD_DAYS = { domestic: { min: 7, max: 21 }, overseas: { min: 35, max: 75 } };

type CategorySpec = {
  /** Day of year when demand peaks (Q4 for most, summer for outdoor/travel, January for fitness). */
  peakDay: number;
  /** Seasonal swing: 0.4 means +-40% around the average. */
  amplitude: number;
  /** [name, typical price in USD] */
  items: [string, number][];
};

export const CATEGORIES: Record<Category, CategorySpec> = {
  Kitchen: { peakDay: 335, amplitude: 0.35, items: [["Chef's Knife 8in", 58], ["Nonstick Skillet 10in", 38], ["Bamboo Cutting Board", 24], ["Silicone Spatula Set", 14], ["Glass Food Storage Set", 34], ["Digital Kitchen Scale", 22], ["Stainless Mixing Bowls", 29], ["Measuring Cup Set", 12], ["Salad Spinner", 25], ["French Press 34oz", 32]] },
  Home: { peakDay: 340, amplitude: 0.4, items: [["Linen Throw Blanket", 55], ["Soy Candle Trio", 28], ["Woven Storage Basket", 32], ["Memory Foam Pillow", 45], ["Blackout Curtain Panel", 36], ["Cotton Bath Towel Set", 42], ["Bamboo Bed Sheet Set", 79], ["Minimalist Wall Clock", 30], ["Coir Doormat", 22], ["Velvet Cushion Cover", 18]] },
  "Personal Care": { peakDay: 345, amplitude: 0.3, items: [["Facial Cleansing Brush", 35], ["Shea Body Butter", 16], ["Beard Trimmer", 45], ["Ionic Hair Dryer", 65], ["Makeup Brush Set", 24], ["Nail Care Kit", 15], ["Silk Sleep Mask", 19], ["Aromatherapy Diffuser", 38], ["Heated Eyelash Curler", 22], ["Bamboo Toothbrush Pack", 10]] },
  Outdoor: { peakDay: 182, amplitude: 0.5, items: [["Camping Hammock", 39], ["LED Camping Lantern", 29], ["Picnic Blanket", 34], ["Folding Camp Chair", 49], ["Soft Cooler Bag", 44], ["Solar Pathway Lights", 36], ["Garden Hose Nozzle", 15], ["Trekking Poles", 54], ["Dry Bag 20L", 26], ["Beach Umbrella", 59]] },
  Pet: { peakDay: 340, amplitude: 0.2, items: [["Orthopedic Dog Bed", 69], ["Cat Scratching Post", 42], ["Pet Grooming Brush", 16], ["Interactive Cat Toy", 18], ["Dog Raincoat", 28], ["Pet Water Fountain", 35], ["Treat Training Pouch", 14], ["Pet Car Seat Cover", 46], ["Chew Toy Bundle", 20], ["Slow Feeder Bowl", 17]] },
  Baby: { peakDay: 335, amplitude: 0.15, items: [["Muslin Swaddle Set", 32], ["Bottle Drying Rack", 19], ["Silicone Teether", 11], ["Baby Carrier Wrap", 48], ["Diaper Caddy", 29], ["Nursery Night Light", 26], ["Baby Bath Seat", 34], ["Foam Play Mat", 62], ["Stroller Organizer", 24], ["Sippy Cup Pair", 13]] },
  Fitness: { peakDay: 10, amplitude: 0.35, items: [["Resistance Band Set", 24], ["Jump Rope Speed", 15], ["Kettlebell 20lb", 45], ["Doorway Pull-up Bar", 34], ["Ab Roller Wheel", 19], ["Gym Duffel Bag", 39], ["Shaker Bottle", 12], ["Workout Gloves", 18], ["Balance Board", 42], ["Massage Ball Set", 16]] },
  Travel: { peakDay: 175, amplitude: 0.3, items: [["Memory Foam Neck Pillow", 27], ["Hanging Toiletry Bag", 29], ["RFID Passport Wallet", 22], ["Universal Travel Adapter", 25], ["Compression Socks", 18], ["Laptop Backpack", 69], ["Leather Luggage Tags", 14], ["Foldable Duffel", 35], ["Travel Jewelry Case", 21], ["Garment Bag", 44]] },
};

export const CATEGORY_ORDER = Object.keys(CATEGORIES) as Category[];

/** Variants turn 10 base items per category into 25 distinct products. */
const VARIANTS: [string, number][] = [
  ["Classic", 1],
  ["Pro", 1.35],
  ["Compact", 0.8],
];

/** Name, category and list price for catalog slot `index` (0-based). Categories interleave. */
export function catalogSlot(index: number): { name: string; category: Category; basePrice: number } {
  const category = CATEGORY_ORDER[index % CATEGORY_ORDER.length];
  const position = Math.floor(index / CATEGORY_ORDER.length);
  const [item, price] = CATEGORIES[category].items[position % 10];
  const [variant, priceFactor] = VARIANTS[Math.floor(position / 10)];
  return { name: `${item} - ${variant}`, category, basePrice: price * priceFactor };
}

/** Picks 1 to 3 distinct suppliers that make this category, mixing domestic and overseas. */
export function pickSuppliers(category: Category, rng: Rng): SupplierProfile[] {
  const pool = SUPPLIERS.filter((s) => s.categories.includes(category));
  const count = rng.chance(0.3) ? 1 : rng.chance(0.65) ? 2 : 3;
  const chosen: SupplierProfile[] = [];
  while (chosen.length < Math.min(count, pool.length)) {
    const candidate = rng.pick(pool);
    if (!chosen.includes(candidate)) chosen.push(candidate);
  }
  return chosen;
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function roundTo(value: number, step: number): number {
  return Math.max(step, Math.round(value / step) * step);
}
