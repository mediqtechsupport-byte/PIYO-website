export type OrderStatus =
  | "new"
  | "accepted"
  | "preparing"
  | "ready"
  | "out_for_delivery"
  | "completed"
  | "cancelled";

export type OrderMode = "Delivery" | "Pickup" | "Dine-In" | "Takeout";

export type PaymentMethod = "GCash" | "Maya" | "QRPh" | "BankTransfer";

export type OnlinePaymentConfig = {
  id: PaymentMethod;
  label: string;
  shortLabel: string;
  subtitle: string;
  accountName: string;
  accountNumber: string;
  bankLabel?: string;
  instruction: string;
};

export type DeliveryZone = {
  id: string;
  name: string;
  shortName: string;
  fee: number;
  eta: string;
  etaMins: number;
  distanceKm: number;
  /** SVG map coordinates on the 560x300 Tagaytay Ridge route map */
  mapX: number;
  mapY: number;
  /** Optional intermediate highway curve waypoint from PIYO Km. 64 */
  viaX: number;
  viaY: number;
  lat: number;
  lng: number;
};

export type OnlinePromo = {
  code: string;
  label: string;
  description: string;
  type: "percent" | "flat";
  value: number;
  minSubtotal: number;
};

export type DeliveryPreferences = {
  orderType: OrderMode;
  zoneId: string;
  address: string;
  landmark: string;
  lat?: number;
  lng?: number;
  routeDistanceKm?: number;
  recipientName: string;
  phone: string;
  paymentMethod: PaymentMethod;
  scheduledFor: string;
  promoCode?: string;
};

export type KitchenOrderItem = {
  name: string;
  qty: number;
  price: number;
  meta?: string;
};

export type KitchenOrder = {
  id: string;
  orderNumber: number;
  orderType: OrderMode;
  tableNumber: string | null;
  customer: string;
  phone?: string;
  deliveryZoneId?: string;
  deliveryZone?: string;
  deliveryAddress?: string;
  deliveryLandmark?: string;
  deliveryLat?: number;
  deliveryLng?: number;
  deliveryEta?: string;
  deliveryFee?: number;
  discountAmount?: number;
  promoCode?: string;
  total?: number;
  paymentMethod?: PaymentMethod;
  paymentRef?: string;
  scheduledFor?: string;
  riderName?: string;
  riderPhone?: string;
  riderLat?: number;
  riderLng?: number;
  riderProgress?: number; // 0..100 along route from PIYO Km. 64 to delivery pin
  riderCheckpoint?: string;
  dispatchedAt?: string;
  smsNotifiedStatus?: OrderStatus;
  smsNotifiedAt?: string;
  smsNotifiedVia?: "Auto" | "SMS";
  notes: string;
  items: KitchenOrderItem[];
  subtotal: number;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
};

export type CreateOrderPayload = {
  orderType: OrderMode;
  tableNumber?: string | null;
  customer?: string;
  phone?: string;
  deliveryZoneId?: string;
  deliveryZone?: string;
  deliveryAddress?: string;
  deliveryLandmark?: string;
  deliveryLat?: number;
  deliveryLng?: number;
  deliveryEta?: string;
  deliveryFee?: number;
  discountAmount?: number;
  promoCode?: string;
  total?: number;
  paymentMethod?: PaymentMethod;
  paymentRef?: string;
  scheduledFor?: string;
  notes?: string;
  items: KitchenOrderItem[];
  subtotal: number;
};

/**
 * Current Philippines motorcycle delivery rate card (benchmarked to Lalamove / GrabExpress PH
 * Metro Manila & South Luzon motorcycle tiered per-km pricing):
 * - Base dispatch fare: ₱49
 * - 0–3 km: ₱6.50 / km
 * - 3–7 km: ₱6.20 / km
 * - 7–10 km: ₱6.00 / km
 * - 10+ km: ₱5.00 / km
 */
export const PH_DELIVERY_RATE_CARD = {
  providerBenchmark: "PH Motorcycle Standard (Lalamove / GrabExpress)",
  baseFare: 49,
  tiers: [
    { upToKm: 3, ratePerKm: 6.5 },
    { upToKm: 7, ratePerKm: 6.2 },
    { upToKm: 10, ratePerKm: 6.0 },
    { upToKm: Number.POSITIVE_INFINITY, ratePerKm: 5.0 },
  ],
} as const;

export type DeliveryFeeBreakdown = {
  distanceKm: number;
  baseFare: number;
  distanceCharge: number;
  totalFee: number;
  effectiveRatePerKm: number;
  rateLabel: string;
};

/** Computes exact dynamic PH motorcycle delivery fee from real road distance in km. */
export function calculateDistanceDeliveryFee(
  distanceKm: number,
): DeliveryFeeBreakdown {
  const km = Math.max(0.4, Number(distanceKm.toFixed(1)));
  let remaining = km;
  let prevCap = 0;
  let distanceCharge = 0;

  for (const tier of PH_DELIVERY_RATE_CARD.tiers) {
    if (remaining <= 0) break;
    const span =
      tier.upToKm === Number.POSITIVE_INFINITY
        ? remaining
        : Math.min(remaining, tier.upToKm - prevCap);
    distanceCharge += span * tier.ratePerKm;
    remaining -= span;
    prevCap = tier.upToKm;
  }

  const roundedDistCharge = Math.round(distanceCharge);
  const totalFee = PH_DELIVERY_RATE_CARD.baseFare + roundedDistCharge;
  const effectiveRatePerKm = Number((distanceCharge / km).toFixed(2));
  const rateLabel =
    km <= 3
      ? `₱${PH_DELIVERY_RATE_CARD.baseFare} base + ₱6.50/km`
      : km <= 7
        ? `₱${PH_DELIVERY_RATE_CARD.baseFare} base + ₱6.20–₱6.50/km`
        : km <= 10
          ? `₱${PH_DELIVERY_RATE_CARD.baseFare} base + ₱6–₱6.50/km`
          : `₱${PH_DELIVERY_RATE_CARD.baseFare} base + ₱5–₱6.50/km`;

  return {
    distanceKm: km,
    baseFare: PH_DELIVERY_RATE_CARD.baseFare,
    distanceCharge: roundedDistCharge,
    totalFee,
    effectiveRatePerKm,
    rateLabel,
  };
}

export const PIYO_ORIGIN_MAP = {
  name: "PIYO Grill · Km. 64",
  x: 278,
  y: 136,
  // Verified Google Maps / Foodpanda location: Km. 64, Brgy. Bagong Tubig, Tagaytay–Nasugbu Hwy (3WQ4+6F)
  lat: 14.088086,
  lng: 120.906166,
};

export const ONLINE_PAYMENT_METHODS: OnlinePaymentConfig[] = [
  {
    id: "GCash",
    label: "GCash",
    shortLabel: "GCash",
    subtitle: "Instant e-wallet",
    accountName: "PIYO Grill & Restaurant",
    accountNumber: "0939 637 4163",
    instruction: "Scan the QR or send exact total via GCash Express Send, then enter your Ref #.",
  },
  {
    id: "Maya",
    label: "Maya",
    shortLabel: "Maya",
    subtitle: "Maya Wallet / QR",
    accountName: "PIYO Grill & Restaurant",
    accountNumber: "0939 637 4163",
    instruction: "Scan the QR or transfer via Maya Wallet to our Tagaytay merchant mobile, then enter your Ref #.",
  },
  {
    id: "QRPh",
    label: "QR Ph",
    shortLabel: "QR Ph",
    subtitle: "Any PH bank / app",
    accountName: "PIYO Grill & Restaurant (Tagaytay)",
    accountNumber: "0939 637 4163",
    instruction: "Scan our InstaPay QR Ph using GCash, Maya, BDO, BPI, UnionBank, SeaBank, or GoTyme.",
  },
  {
    id: "BankTransfer",
    label: "Bank Transfer",
    shortLabel: "Bank",
    subtitle: "BDO / BPI InstaPay",
    accountName: "PIYO Grill & Restaurant",
    accountNumber: "0046-8895-1330",
    bankLabel: "BDO / InstaPay · Tagaytay Branch",
    instruction: "Transfer via InstaPay (BDO, BPI, UnionBank, Metrobank) or scan the QR, then enter your Ref #.",
  },
];

export function getPaymentMethodConfig(method?: string | null): OnlinePaymentConfig {
  return (
    ONLINE_PAYMENT_METHODS.find((m) => m.id === method) ||
    ONLINE_PAYMENT_METHODS[0]
  );
}

export function getPaymentMethodLabel(method?: string | null): string {
  if (!method) return "Online Payment";
  return getPaymentMethodConfig(method).label;
}

export const DELIVERY_ZONES: DeliveryZone[] = [
  {
    id: "tagaytay-ridge",
    name: "Tagaytay Ridge / Bagong Tubig (Km. 64)",
    shortName: "Tagaytay Ridge · Km. 64",
    fee: 61,
    eta: "20–30 min",
    etaMins: 22,
    distanceKm: 1.8,
    mapX: 332,
    mapY: 122,
    viaX: 306,
    viaY: 128,
    lat: 14.0985,
    lng: 120.9285,
  },
  {
    id: "mahogany-mendez",
    name: "Mahogany / Mendez Crossing / Sky Ranch",
    shortName: "Mahogany / Sky Ranch",
    fee: 71,
    eta: "25–35 min",
    etaMins: 28,
    distanceKm: 3.4,
    mapX: 406,
    mapY: 108,
    viaX: 348,
    viaY: 121,
    lat: 14.1018,
    lng: 120.9412,
  },
  {
    id: "rotonda-serin",
    name: "Tagaytay Rotonda / Ayala Malls Serin",
    shortName: "Rotonda / Serin",
    fee: 85,
    eta: "30–45 min",
    etaMins: 35,
    distanceKm: 5.6,
    mapX: 492,
    mapY: 82,
    viaX: 416,
    viaY: 106,
    lat: 14.1153,
    lng: 120.9621,
  },
  {
    id: "twin-lakes-alfonso",
    name: "Twin Lakes / Splendido / Alfonso",
    shortName: "Twin Lakes / Alfonso",
    fee: 86,
    eta: "30–45 min",
    etaMins: 36,
    distanceKm: 5.9,
    mapX: 162,
    mapY: 166,
    viaX: 218,
    viaY: 152,
    lat: 14.0725,
    lng: 120.8691,
  },
  {
    id: "nasugbu-canyon",
    name: "Nasugbu Border / Canyon Woods / Laurel",
    shortName: "Nasugbu / Canyon Woods",
    fee: 102,
    eta: "40–55 min",
    etaMins: 45,
    distanceKm: 8.4,
    mapX: 78,
    mapY: 194,
    viaX: 168,
    viaY: 168,
    lat: 14.0548,
    lng: 120.855,
  },
  {
    id: "silang-nuvali-cavite",
    name: "Silang / Nuvali / Sta. Rosa / Cavite",
    shortName: "Silang / Nuvali / Cavite",
    fee: 174,
    eta: "45–65 min",
    etaMins: 55,
    distanceKm: 22.5,
    mapX: 515,
    mapY: 64,
    viaX: 460,
    viaY: 92,
    lat: 14.2345,
    lng: 121.0558,
  },
  {
    id: "south-metro-manila",
    name: "South Metro Manila (Alabang / Parañaque / Las Piñas)",
    shortName: "Alabang / South Metro",
    fee: 277,
    eta: "75–100 min",
    etaMins: 85,
    distanceKm: 43.2,
    mapX: 525,
    mapY: 48,
    viaX: 485,
    viaY: 76,
    lat: 14.4234,
    lng: 121.0315,
  },
  {
    id: "metro-manila-central",
    name: "Metro Manila (Makati / BGC / Pasay / Manila)",
    shortName: "Makati / BGC / Pasay",
    fee: 354,
    eta: "90–120 min",
    etaMins: 105,
    distanceKm: 58.6,
    mapX: 535,
    mapY: 34,
    viaX: 500,
    viaY: 64,
    lat: 14.5507,
    lng: 121.0498,
  },
  {
    id: "metro-manila-north",
    name: "North Metro Manila (Ortigas / Mandaluyong / Quezon City)",
    shortName: "Ortigas / Quezon City",
    fee: 398,
    eta: "105–140 min",
    etaMins: 120,
    distanceKm: 67.4,
    mapX: 545,
    mapY: 22,
    viaX: 512,
    viaY: 54,
    lat: 14.5873,
    lng: 121.0615,
  },
];

export const RIDER_CHECKPOINTS = [
  { progress: 15, label: "Departed PIYO Km. 64", short: "Departed" },
  { progress: 55, label: "Cruising Tagaytay–Nasugbu Hwy", short: "Halfway" },
  { progress: 90, label: "Arriving near your drop-off gate", short: "Arriving" },
];

export type TagaytayQuickPlace = {
  id: string;
  name: string;
  address: string;
  zoneId: string;
  lat: number;
  lng: number;
};

export const TAGAYTAY_QUICK_PLACES: TagaytayQuickPlace[] = [
  {
    id: "wind-residences",
    name: "Wind Residences",
    address: "SMDC Wind Residences, Emilio Aguinaldo Hwy, Tagaytay",
    zoneId: "mahogany-mendez",
    lat: 14.1038,
    lng: 120.9462,
  },
  {
    id: "sky-ranch",
    name: "Sky Ranch",
    address: "Sky Ranch Tagaytay, Tagaytay–Nasugbu Hwy",
    zoneId: "mahogany-mendez",
    lat: 14.0955,
    lng: 120.9383,
  },
  {
    id: "ayala-serin",
    name: "Ayala Malls Serin",
    address: "Ayala Malls Serin, Silang Junction South, Tagaytay",
    zoneId: "rotonda-serin",
    lat: 14.1151,
    lng: 120.9616,
  },
  {
    id: "twin-lakes",
    name: "Twin Lakes",
    address: "Twin Lakes Shopping Village, Tagaytay–Nasugbu Hwy",
    zoneId: "twin-lakes-alfonso",
    lat: 14.0725,
    lng: 120.8691,
  },
  {
    id: "bgc-high-street",
    name: "BGC High Street",
    address: "Bonifacio High Street, BGC, Taguig, Metro Manila",
    zoneId: "metro-manila-central",
    lat: 14.5507,
    lng: 121.0498,
  },
  {
    id: "makati-cbd",
    name: "Makati CBD",
    address: "Greenbelt / Ayala Center, Makati, Metro Manila",
    zoneId: "metro-manila-central",
    lat: 14.5529,
    lng: 121.0216,
  },
  {
    id: "sm-moa",
    name: "SM Mall of Asia",
    address: "SM Mall of Asia, Bay City, Pasay, Metro Manila",
    zoneId: "metro-manila-central",
    lat: 14.5352,
    lng: 120.9822,
  },
  {
    id: "alabang-filinvest",
    name: "Alabang",
    address: "Alabang Town Center / Filinvest City, Muntinlupa, Metro Manila",
    zoneId: "south-metro-manila",
    lat: 14.4234,
    lng: 121.0315,
  },
  {
    id: "ortigas-megamall",
    name: "Ortigas",
    address: "SM Megamall, Ortigas Center, Mandaluyong, Metro Manila",
    zoneId: "metro-manila-north",
    lat: 14.5847,
    lng: 121.0567,
  },
  {
    id: "quezon-city",
    name: "Quezon City",
    address: "Trinoma / SM North EDSA, Quezon City, Metro Manila",
    zoneId: "metro-manila-north",
    lat: 14.6534,
    lng: 121.0332,
  },
];

/** Haversine distance in kilometers between two GPS coordinates. */
export function computeDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  // Multiply straight-line distance by ~1.28 to reflect real Luzon highway routes
  return Math.max(0.4, Number((R * c * 1.28).toFixed(1)));
}

/** Auto-selects the matching Tagaytay or Metro Manila delivery zone based on GPS pin coordinates. */
export function inferDeliveryZoneForCoords(lat: number, lng: number): DeliveryZone {
  // North Metro Manila (Ortigas, Mandaluyong, Pasig, San Juan, QC, Marikina, Caloocan)
  if (lat >= 14.575) {
    return DELIVERY_ZONES.find((z) => z.id === "metro-manila-north") || DELIVERY_ZONES[DELIVERY_ZONES.length - 1];
  }
  // Central Metro Manila (Makati, BGC, Taguig, Pasay, Manila, MOA)
  if (lat >= 14.5) {
    return DELIVERY_ZONES.find((z) => z.id === "metro-manila-central") || DELIVERY_ZONES[DELIVERY_ZONES.length - 1];
  }
  // South Metro Manila (Alabang, Muntinlupa, Parañaque, Las Piñas)
  if (lat >= 14.37) {
    return DELIVERY_ZONES.find((z) => z.id === "south-metro-manila") || DELIVERY_ZONES[DELIVERY_ZONES.length - 1];
  }
  // Silang / Nuvali / Sta. Rosa / Cavite corridor
  if (lat >= 14.16) {
    return DELIVERY_ZONES.find((z) => z.id === "silang-nuvali-cavite") || DELIVERY_ZONES[5];
  }

  const distKm = computeDistanceKm(
    PIYO_ORIGIN_MAP.lat,
    PIYO_ORIGIN_MAP.lng,
    lat,
    lng,
  );
  if (distKm <= 2.4) return DELIVERY_ZONES[0]; // Tagaytay Ridge Km. 64
  if (lng < PIYO_ORIGIN_MAP.lng - 0.025) {
    return distKm <= 7.2 ? DELIVERY_ZONES[3] : DELIVERY_ZONES[4]; // Twin Lakes vs Canyon Woods
  }
  if (distKm <= 4.6) return DELIVERY_ZONES[1]; // Mahogany / Sky Ranch
  if (distKm <= 7.8) return DELIVERY_ZONES[2]; // Rotonda / Serin
  if (lat > PIYO_ORIGIN_MAP.lat + 0.035 || lng > PIYO_ORIGIN_MAP.lng + 0.08) {
    return DELIVERY_ZONES.find((z) => z.id === "silang-nuvali-cavite") || DELIVERY_ZONES[4];
  }
  return DELIVERY_ZONES[4];
}

export const ONLINE_PROMOS: Record<string, OnlinePromo> = {
  PIYO10: {
    code: "PIYO10",
    label: "10% Off",
    description: "10% off your food subtotal",
    type: "percent",
    value: 10,
    minSubtotal: 0,
  },
  TAGAYTAY: {
    code: "TAGAYTAY",
    label: "₱100 Off",
    description: "₱100 off orders ₱800+",
    type: "flat",
    value: 100,
    minSubtotal: 800,
  },
};

export const SCHEDULE_SLOTS = [
  "ASAP (Fastest)",
  "Lunch · 12:00 PM",
  "Afternoon · 2:30 PM",
  "Merienda · 4:30 PM",
  "Dinner · 6:30 PM",
  "Late Dinner · 8:00 PM",
];

const STORAGE_ORDERS_KEY = "piyo_live_orders_v1";
const STORAGE_SEQ_KEY = "piyo_order_seq_v1";
const STORAGE_TABLE_KEY = "piyo_active_table_v1";
const STORAGE_CUSTOMER_ORDER_KEY = "piyo_customer_active_order_v1";
const STORAGE_CUSTOMER_ORDERS_KEY = "piyo_customer_orders_v1";
const STORAGE_DELIVERY_PREFS_KEY = "piyo_delivery_prefs_v1";
const CHANNEL_NAME = "piyo-kitchen-live-v1";

/**
 * Optional Cloudflare Worker + D1 or Supabase REST endpoint (e.g. https://piyo-kitchen-api.your-subdomain.workers.dev).
 * When unset, the app seamlessly uses instant browser-synced local mode (BroadcastChannel + localStorage)
 * so you can test Customer Online Delivery and Kitchen/Dispatch Tablet (#kitchen) live across tabs with zero setup.
 */
export const ORDER_API_URL = (
  import.meta.env.VITE_ORDER_API_URL || ""
).replace(/\/+$/, "");

export const IS_CLOUD_API_ENABLED = ORDER_API_URL.length > 0;

export const ORDER_STATUS_META: Record<
  OrderStatus,
  {
    label: string;
    customerLabel: string;
    customerHint: string;
    stepIndex: number;
  }
> = {
  new: {
    label: "Incoming",
    customerLabel: "Order Sent to PIYO",
    customerHint: "Verifying online payment & confirming your order at Km. 64",
    stepIndex: 0,
  },
  accepted: {
    label: "Accepted",
    customerLabel: "Payment Verified & Confirmed",
    customerHint: "Your ticket is queued for our Negrense grill & soup station",
    stepIndex: 1,
  },
  preparing: {
    label: "Preparing",
    customerLabel: "Grilling & Simmering",
    customerHint: "Our kitchen is actively firing and packing your food fresh",
    stepIndex: 2,
  },
  ready: {
    label: "Ready",
    customerLabel: "Ready for Pickup!",
    customerHint: "Freshly packed at the PIYO Km. 64 Tagaytay counter",
    stepIndex: 3,
  },
  out_for_delivery: {
    label: "On Delivery",
    customerLabel: "Rider On the Way!",
    customerHint: "Track your PIYO rider live along Tagaytay–Nasugbu Hwy",
    stepIndex: 3,
  },
  completed: {
    label: "Completed",
    customerLabel: "Completed · Salamat po!",
    customerHint: "Thank you for ordering from PIYO Grill & Restaurant",
    stepIndex: 4,
  },
  cancelled: {
    label: "Declined",
    customerLabel: "Order Cancelled",
    customerHint: "Please check with our staff or call 0939 637 4163",
    stepIndex: -1,
  },
};

export function getDeliveryZoneById(zoneId?: string | null): DeliveryZone {
  return (
    DELIVERY_ZONES.find((z) => z.id === zoneId) || DELIVERY_ZONES[0]
  );
}

export function getDeliveryZoneForOrder(
  order?: Pick<KitchenOrder, "deliveryZoneId" | "deliveryZone"> | null,
): DeliveryZone {
  if (!order) return DELIVERY_ZONES[0];
  if (order.deliveryZoneId) {
    const byId = DELIVERY_ZONES.find((z) => z.id === order.deliveryZoneId);
    if (byId) return byId;
  }
  if (order.deliveryZone) {
    const lower = order.deliveryZone.toLowerCase();
    const byName = DELIVERY_ZONES.find(
      (z) =>
        z.name.toLowerCase() === lower ||
        z.shortName.toLowerCase() === lower ||
        lower.includes(z.shortName.toLowerCase().split(" ")[0]),
    );
    if (byName) return byName;
  }
  return DELIVERY_ZONES[0];
}

export function getDefaultDeliveryPrefs(activeTable?: string | null): DeliveryPreferences {
  return {
    orderType: activeTable ? "Dine-In" : "Delivery",
    zoneId: DELIVERY_ZONES[0].id,
    address: "",
    landmark: "",
    recipientName: activeTable ? `Table #${activeTable}` : "",
    phone: "",
    paymentMethod: "GCash",
    scheduledFor: SCHEDULE_SLOTS[0],
  };
}

export function getSavedDeliveryPrefs(activeTable?: string | null): DeliveryPreferences {
  const defaults = getDefaultDeliveryPrefs(activeTable);
  try {
    const raw = window.localStorage.getItem(STORAGE_DELIVERY_PREFS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<DeliveryPreferences>;
    const validPayment = ONLINE_PAYMENT_METHODS.some(
      (m) => m.id === parsed.paymentMethod,
    );
    return {
      ...defaults,
      ...parsed,
      orderType: activeTable
        ? "Dine-In"
        : parsed.orderType === "Pickup" || parsed.orderType === "Delivery"
          ? parsed.orderType
          : "Delivery",
      zoneId: DELIVERY_ZONES.some((z) => z.id === parsed.zoneId)
        ? (parsed.zoneId as string)
        : defaults.zoneId,
      // Enforce online-only cashless methods (auto-migrates any legacy COD preference to GCash)
      paymentMethod: validPayment
        ? (parsed.paymentMethod as PaymentMethod)
        : "GCash",
      recipientName:
        activeTable && !parsed.recipientName
          ? `Table #${activeTable}`
          : parsed.recipientName || "",
    };
  } catch {
    return defaults;
  }
}

export function saveDeliveryPrefs(prefs: DeliveryPreferences) {
  try {
    window.localStorage.setItem(
      STORAGE_DELIVERY_PREFS_KEY,
      JSON.stringify(prefs),
    );
  } catch {
    // Ignore storage errors
  }
}

export function calculateOrderTotals({
  subtotal,
  orderType,
  zoneId,
  promoCode,
  distanceKm,
  lat,
  lng,
}: {
  subtotal: number;
  orderType: OrderMode;
  zoneId?: string;
  promoCode?: string;
  distanceKm?: number;
  lat?: number;
  lng?: number;
}) {
  const isDelivery = orderType === "Delivery";
  const zone = getDeliveryZoneById(zoneId);

  const resolvedDistanceKm =
    typeof distanceKm === "number" && Number.isFinite(distanceKm) && distanceKm > 0
      ? Number(distanceKm.toFixed(1))
      : typeof lat === "number" &&
          typeof lng === "number" &&
          Number.isFinite(lat) &&
          Number.isFinite(lng)
        ? computeDistanceKm(PIYO_ORIGIN_MAP.lat, PIYO_ORIGIN_MAP.lng, lat, lng)
        : zone.distanceKm;

  const feeBreakdown = calculateDistanceDeliveryFee(resolvedDistanceKm);
  const rawDeliveryFee = isDelivery && subtotal > 0 ? feeBreakdown.totalFee : 0;

  const cleanedCode = (promoCode || "").trim().toUpperCase();
  const promo = cleanedCode ? ONLINE_PROMOS[cleanedCode] || null : null;
  const promoEligible = Boolean(promo && subtotal >= promo.minSubtotal);

  const deliveryFee = isDelivery ? rawDeliveryFee : 0;

  let discountAmount = 0;
  if (promoEligible && promo && subtotal > 0) {
    if (promo.type === "percent") {
      discountAmount = Math.round((subtotal * promo.value) / 100);
    } else if (promo.type === "flat") {
      discountAmount = Math.min(subtotal, promo.value);
    }
  }

  const total = Math.max(0, subtotal - discountAmount + deliveryFee);

  return {
    zone,
    subtotal,
    deliveryDistanceKm: feeBreakdown.distanceKm,
    feeBreakdown,
    rawDeliveryFee,
    deliveryFee,
    discountAmount,
    appliedPromo: promoEligible ? promo : null,
    total,
  };
}

export function getOrderGrandTotal(order: KitchenOrder): number {
  if (typeof order.total === "number" && Number.isFinite(order.total)) {
    return order.total;
  }
  return Math.max(
    0,
    order.subtotal + (order.deliveryFee || 0) - (order.discountAmount || 0),
  );
}

export function getOrderSteps(orderType: OrderMode) {
  if (orderType === "Delivery") {
    return [
      { key: "new", label: "Placed" },
      { key: "accepted", label: "Confirmed" },
      { key: "preparing", label: "Preparing" },
      { key: "out_for_delivery", label: "On the Way" },
      { key: "completed", label: "Delivered" },
    ];
  }
  return [
    { key: "new", label: "Sent" },
    { key: "accepted", label: "Accepted" },
    { key: "preparing", label: "Preparing" },
    { key: "ready", label: "Ready" },
  ];
}

export function getOrderStatusDisplay(
  order: Pick<
    KitchenOrder,
    "status" | "orderType" | "riderName" | "deliveryEta" | "riderCheckpoint"
  >,
) {
  const base = ORDER_STATUS_META[order.status] || ORDER_STATUS_META.new;
  if (order.orderType !== "Delivery") {
    return base;
  }

  switch (order.status) {
    case "new":
      return {
        label: "Incoming",
        customerLabel: "Online Order Placed",
        customerHint: "Verifying online payment & confirming your delivery at Km. 64",
        stepIndex: 0,
      };
    case "accepted":
      return {
        label: "Confirmed",
        customerLabel: "Payment Verified & Confirmed",
        customerHint: `Queued for grill & soup station · ETA ${order.deliveryEta || "25–35 min"}`,
        stepIndex: 1,
      };
    case "preparing":
      return {
        label: "Preparing",
        customerLabel: "Cooking & Packing Fresh",
        customerHint: "Your Negrense favorites are being grilled and packed hot at Km. 64",
        stepIndex: 2,
      };
    case "ready":
      return {
        label: "Packed",
        customerLabel: "Packed · Rider Picking Up",
        customerHint: "Sealed fresh at Km. 64 and waiting for rider dispatch",
        stepIndex: 2,
      };
    case "out_for_delivery":
      return {
        label: "On Delivery",
        customerLabel: order.riderName
          ? `${order.riderName} is On the Way!`
          : "Rider is On the Way!",
        customerHint:
          order.riderCheckpoint ||
          "Live GPS active — headed to your Tagaytay delivery pin",
        stepIndex: 3,
      };
    case "completed":
      return {
        label: "Delivered",
        customerLabel: "Delivered · Salamat po!",
        customerHint: "Enjoy your PIYO feast at home in Tagaytay!",
        stepIndex: 4,
      };
    default:
      return base;
  }
}

function readLocalOrders(): KitchenOrder[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_ORDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalOrders(orders: KitchenOrder[]) {
  try {
    window.localStorage.setItem(STORAGE_ORDERS_KEY, JSON.stringify(orders));
  } catch {
    // Ignore quota errors
  }
}

function nextLocalOrderNumber(): number {
  try {
    const raw = window.localStorage.getItem(STORAGE_SEQ_KEY);
    const current = raw ? parseInt(raw, 10) : 426;
    const next = Number.isFinite(current) ? current + 1 : 427;
    window.localStorage.setItem(STORAGE_SEQ_KEY, String(next));
    return next;
  } catch {
    return Math.floor(427 + (Date.now() % 500));
  }
}

function notifyTabs(eventType: "orders-updated", orderId?: string) {
  try {
    if ("BroadcastChannel" in window) {
      const ch = new BroadcastChannel(CHANNEL_NAME);
      ch.postMessage({ type: eventType, orderId, ts: Date.now() });
      ch.close();
    }
  } catch {
    // Ignore unsupported BroadcastChannel environments
  }
}

/**
 * Reads ?table=5 from the URL (or sessionStorage if they navigated around the page).
 */
export function getActiveTableFromUrl(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get("table")?.trim();
    if (raw) {
      const cleaned = raw.replace(/[^a-zA-Z0-9\-\s]/g, "").slice(0, 16);
      if (cleaned) {
        window.sessionStorage.setItem(STORAGE_TABLE_KEY, cleaned);
        return cleaned;
      }
    }
    return window.sessionStorage.getItem(STORAGE_TABLE_KEY);
  } catch {
    return null;
  }
}

export function clearActiveTable() {
  try {
    window.sessionStorage.removeItem(STORAGE_TABLE_KEY);
  } catch {
    // Ignore
  }
}

export function getSavedCustomerOrderIds(): string[] {
  try {
    const ids: string[] = [];
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get("order")?.trim();
    if (fromUrl) ids.push(fromUrl);

    const rawList = window.localStorage.getItem(STORAGE_CUSTOMER_ORDERS_KEY);
    if (rawList) {
      const parsed = JSON.parse(rawList);
      if (Array.isArray(parsed)) {
        for (const id of parsed) {
          if (typeof id === "string" && id && !ids.includes(id)) {
            ids.push(id);
          }
        }
      }
    }

    const legacy = window.localStorage.getItem(STORAGE_CUSTOMER_ORDER_KEY);
    if (legacy && !ids.includes(legacy)) {
      ids.push(legacy);
    }

    if (ids.length > 0) {
      window.localStorage.setItem(
        STORAGE_CUSTOMER_ORDERS_KEY,
        JSON.stringify(ids.slice(0, 12)),
      );
    }
    return ids.slice(0, 12);
  } catch {
    return [];
  }
}

export function addSavedCustomerOrderId(id: string): string[] {
  try {
    const existing = getSavedCustomerOrderIds().filter((x) => x !== id);
    const next = [id, ...existing].slice(0, 12);
    window.localStorage.setItem(
      STORAGE_CUSTOMER_ORDERS_KEY,
      JSON.stringify(next),
    );
    window.localStorage.setItem(STORAGE_CUSTOMER_ORDER_KEY, id);
    return next;
  } catch {
    return [id];
  }
}

export function removeSavedCustomerOrderId(id: string): string[] {
  try {
    const next = getSavedCustomerOrderIds().filter((x) => x !== id);
    window.localStorage.setItem(
      STORAGE_CUSTOMER_ORDERS_KEY,
      JSON.stringify(next),
    );
    if (next.length === 0) {
      window.localStorage.removeItem(STORAGE_CUSTOMER_ORDER_KEY);
    } else {
      window.localStorage.setItem(STORAGE_CUSTOMER_ORDER_KEY, next[0]);
    }
    return next;
  } catch {
    return [];
  }
}

export function getSavedCustomerOrderId(): string | null {
  return getSavedCustomerOrderIds()[0] ?? null;
}

export function saveCustomerOrderId(id: string | null) {
  if (!id) {
    try {
      window.localStorage.removeItem(STORAGE_CUSTOMER_ORDER_KEY);
      window.localStorage.removeItem(STORAGE_CUSTOMER_ORDERS_KEY);
    } catch {
      // Ignore
    }
    return;
  }
  addSavedCustomerOrderId(id);
}

/**
 * Gentle chime for the customer's phone when their order moves to Preparing, On Delivery, or Ready.
 */
export function playCustomerReadyChime(isReady = false) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const ctx = new AudioCtx();
    void ctx.resume().catch(() => {});

    const freqs = isReady ? [880, 1174.66, 1760] : [783.99, 1046.5];
    freqs.forEach((freq, idx) => {
      const t = ctx.currentTime + idx * 0.12;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(isReady ? 0.16 : 0.1, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.5);
    });

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 1200);
  } catch {
    // Ignore audio restrictions before user gesture
  }
}

export async function createOrder(
  payload: CreateOrderPayload,
): Promise<KitchenOrder> {
  if (IS_CLOUD_API_ENABLED) {
    const res = await fetch(`${ORDER_API_URL}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      throw new Error(`Order API error (${res.status})`);
    }
    const data = (await res.json()) as { order: KitchenOrder };
    return data.order;
  }

  const now = new Date().toISOString();
  const orderNumber = nextLocalOrderNumber();
  const deliveryFee = payload.deliveryFee ?? 0;
  const discountAmount = payload.discountAmount ?? 0;
  const total =
    payload.total ??
    Math.max(0, payload.subtotal - discountAmount + deliveryFee);

  const order: KitchenOrder = {
    id:
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `ord_${Date.now()}_${orderNumber}`,
    orderNumber,
    orderType: payload.orderType,
    tableNumber: payload.tableNumber?.trim() || null,
    customer: payload.customer?.trim() || "",
    phone: payload.phone?.trim() || undefined,
    deliveryZoneId: payload.deliveryZoneId?.trim() || undefined,
    deliveryZone: payload.deliveryZone?.trim() || undefined,
    deliveryAddress: payload.deliveryAddress?.trim() || undefined,
    deliveryLandmark: payload.deliveryLandmark?.trim() || undefined,
    deliveryLat:
      typeof payload.deliveryLat === "number" ? payload.deliveryLat : undefined,
    deliveryLng:
      typeof payload.deliveryLng === "number" ? payload.deliveryLng : undefined,
    deliveryEta: payload.deliveryEta?.trim() || undefined,
    deliveryFee,
    discountAmount,
    promoCode: payload.promoCode?.trim() || undefined,
    total,
    paymentMethod: payload.paymentMethod || "GCash",
    paymentRef: payload.paymentRef?.trim() || undefined,
    scheduledFor: payload.scheduledFor?.trim() || undefined,
    riderProgress: 0,
    notes: payload.notes?.trim() || "",
    items: payload.items,
    subtotal: payload.subtotal,
    status: "new",
    createdAt: now,
    updatedAt: now,
  };

  const existing = readLocalOrders();
  writeLocalOrders([order, ...existing].slice(0, 120));
  notifyTabs("orders-updated", order.id);
  return order;
}

export async function listOrders(pin?: string): Promise<KitchenOrder[]> {
  if (IS_CLOUD_API_ENABLED) {
    const res = await fetch(`${ORDER_API_URL}/api/orders`, {
      headers: pin ? { "X-Kitchen-Pin": pin } : undefined,
    });
    if (res.status === 401) {
      throw new Error("INVALID_PIN");
    }
    if (!res.ok) {
      throw new Error(`Order API error (${res.status})`);
    }
    const data = (await res.json()) as { orders: KitchenOrder[] };
    return data.orders;
  }

  return readLocalOrders();
}

export async function getOrderById(id: string): Promise<KitchenOrder | null> {
  if (IS_CLOUD_API_ENABLED) {
    const res = await fetch(
      `${ORDER_API_URL}/api/orders/${encodeURIComponent(id)}`,
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { order: KitchenOrder };
    return data.order;
  }

  return readLocalOrders().find((o) => o.id === id) ?? null;
}

export async function updateOrderStatus(
  id: string,
  status: OrderStatus,
  pin?: string,
  extra?: {
    riderName?: string;
    riderPhone?: string;
    riderLat?: number;
    riderLng?: number;
    riderProgress?: number;
    riderCheckpoint?: string;
    smsNotifiedStatus?: OrderStatus;
    smsNotifiedVia?: "Auto" | "SMS";
  },
): Promise<KitchenOrder | null> {
  if (IS_CLOUD_API_ENABLED) {
    const res = await fetch(
      `${ORDER_API_URL}/api/orders/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(pin ? { "X-Kitchen-Pin": pin } : {}),
        },
        body: JSON.stringify({ status, ...(extra || {}) }),
      },
    );
    if (res.status === 401) {
      throw new Error("INVALID_PIN");
    }
    if (!res.ok) {
      throw new Error(`Order API error (${res.status})`);
    }
    const data = (await res.json()) as { order: KitchenOrder };
    return data.order;
  }

  const now = new Date().toISOString();
  const orders = readLocalOrders();
  let updated: KitchenOrder | null = null;
  const next = orders.map((o) => {
    if (o.id !== id) return o;
    const nextProgress =
      typeof extra?.riderProgress === "number"
        ? Math.max(0, Math.min(100, extra.riderProgress))
        : status === "completed"
          ? 100
          : status === "out_for_delivery"
            ? Math.max(15, o.riderProgress || 15)
            : o.riderProgress ?? 0;

    updated = {
      ...o,
      status,
      ...(extra?.riderName ? { riderName: extra.riderName } : {}),
      ...(extra?.riderPhone ? { riderPhone: extra.riderPhone } : {}),
      ...(typeof extra?.riderLat === "number" ? { riderLat: extra.riderLat } : {}),
      ...(typeof extra?.riderLng === "number" ? { riderLng: extra.riderLng } : {}),
      ...(extra?.riderCheckpoint ? { riderCheckpoint: extra.riderCheckpoint } : {}),
      ...(extra?.smsNotifiedStatus
        ? {
            smsNotifiedStatus: extra.smsNotifiedStatus,
            smsNotifiedAt: now,
            smsNotifiedVia: extra.smsNotifiedVia || "SMS",
          }
        : {}),
      ...(status === "out_for_delivery" && !o.dispatchedAt
        ? { dispatchedAt: now }
        : {}),
      riderProgress: nextProgress,
      updatedAt: now,
    };
    return updated;
  });
  writeLocalOrders(next);
  notifyTabs("orders-updated", id);
  return updated;
}

/** Normalizes Philippine mobile inputs (+639..., 639..., 09..., 9...) into 11-digit 09XXXXXXXXX. */
export function normalizePhMobile(raw?: string | null): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("09")) return digits;
  if (digits.length === 12 && digits.startsWith("639")) return `0${digits.slice(2)}`;
  if (digits.length === 10 && digits.startsWith("9")) return `0${digits}`;
  return null;
}

/** Builds a crisp customer-facing SMS notification for any PIYO order stage. */
export function buildCustomerOrderSmsText(
  order: KitchenOrder,
  overrideStatus?: OrderStatus,
): string {
  const status = overrideStatus || order.status;
  const num = `#${String(order.orderNumber).padStart(4, "0")}`;
  const firstName = (order.customer || "Ma'am/Sir").trim().split(/\s+/)[0];
  const isDelivery = order.orderType === "Delivery";
  const grandTotal = getOrderGrandTotal(order);
  const trackUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${window.location.pathname.replace(/\/(kitchen|rider)\/?$/i, "/")}?order=${encodeURIComponent(order.id)}`
      : "";

  switch (status) {
    case "new":
      return `PIYO Grill: Salamat ${firstName}! We received Order ${num} (PHP ${grandTotal.toLocaleString("en-US")}). Verifying your payment now.${trackUrl ? ` Track: ${trackUrl}` : ""}`;
    case "accepted":
      return `PIYO Grill: Hi ${firstName}, payment confirmed for Order ${num}! Our Tagaytay kitchen is preparing your food fresh.${trackUrl ? ` Track: ${trackUrl}` : ""}`;
    case "preparing":
      return `PIYO Grill: Hi ${firstName}, Order ${num} is now on the charcoal grill & simmering fresh at Km. 64!`;
    case "ready":
      return isDelivery
        ? `PIYO Grill: Order ${num} is freshly packed! Assigning your PIYO rider now.`
        : `PIYO Grill: Hi ${firstName}, your Pick-up Order ${num} is packed & ready at our Km. 64 Tagaytay counter!`;
    case "out_for_delivery": {
      const rider = order.riderName || "Your PIYO Rider";
      const riderContact = order.riderPhone ? ` (${order.riderPhone})` : "";
      return `PIYO Grill: ${rider}${riderContact} is on the way with Order ${num}!${trackUrl ? ` Live map: ${trackUrl}` : ""}`;
    }
    case "completed":
      return isDelivery
        ? `PIYO Grill: Order ${num} has been delivered! Salamat po & enjoy your meal!`
        : `PIYO Grill: Order ${num} completed. Salamat po for dining with PIYO Grill!`;
    case "cancelled":
      return `PIYO Grill: Order ${num} was cancelled. For questions, call/text 0939 637 4163.`;
    default:
      return `PIYO Grill: Update on Order ${num}.`;
  }
}

/** Builds a native 1-tap `sms:` link addressed to the customer's normalized PH mobile number. */
export function buildCustomerOrderSmsHref(
  order: KitchenOrder,
  overrideStatus?: OrderStatus,
  customBody?: string,
): string | null {
  const phNumber = normalizePhMobile(order.phone);
  if (!phNumber) return null;
  const body = customBody || buildCustomerOrderSmsText(order, overrideStatus);
  return `sms:${phNumber}?body=${encodeURIComponent(body)}`;
}

export function getOrderSmsStageLabel(order: KitchenOrder): string {
  switch (order.status) {
    case "new":
      return "SMS Received";
    case "accepted":
      return "SMS Confirmed";
    case "preparing":
      return "SMS Cooking";
    case "ready":
      return order.orderType === "Pickup" ? "SMS Ready" : "SMS Packed";
    case "out_for_delivery":
      return "SMS On Way";
    case "completed":
      return "SMS Delivered";
    case "cancelled":
      return "SMS Cancelled";
    default:
      return "SMS Customer";
  }
}

export async function markOrderSmsNotified(
  id: string,
  status: OrderStatus,
  via: "Auto" | "SMS" = "SMS",
  pin?: string,
): Promise<KitchenOrder | null> {
  return updateOrderStatus(id, status, pin, {
    smsNotifiedStatus: status,
    smsNotifiedVia: via,
  });
}

/** Triggers Automatic Semaphore SMS via the deployed kitchen-api Cloudflare Worker (PIN protected). */
export async function sendAutoCustomerSms(
  id: string,
  status: OrderStatus,
  pin?: string,
): Promise<{ ok: boolean; reason?: string }> {
  if (!IS_CLOUD_API_ENABLED) {
    return {
      ok: false,
      reason: "Connect VITE_ORDER_API_URL + Semaphore key for automatic SMS.",
    };
  }
  try {
    const res = await fetch(
      `${ORDER_API_URL}/api/orders/${encodeURIComponent(id)}/sms`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(pin ? { "X-Kitchen-Pin": pin } : {}),
        },
        body: JSON.stringify({ status }),
      },
    );
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      reason?: string;
      error?: string;
    };
    return {
      ok: Boolean(res.ok && data.ok),
      reason: data.reason || data.error,
    };
  } catch {
    return { ok: false, reason: "Could not reach SMS server" };
  }
}

/** Safely checks whether the connected kitchen-api Worker has Semaphore Automatic SMS enabled. */
export async function checkCloudSmsAutoEnabled(): Promise<boolean> {
  if (!IS_CLOUD_API_ENABLED) return false;
  try {
    const res = await fetch(`${ORDER_API_URL}/api/health`);
    if (!res.ok) return false;
    const data = (await res.json()) as { smsAutoEnabled?: boolean };
    return Boolean(data.smsAutoEnabled);
  } catch {
    return false;
  }
}

export function clearLocalCompletedOrders(): KitchenOrder[] {
  const remaining = readLocalOrders().filter(
    (o) => o.status !== "completed" && o.status !== "cancelled",
  );
  writeLocalOrders(remaining);
  notifyTabs("orders-updated");
  return remaining;
}

/**
 * Subscribes to live order updates across browser tabs (local mode) or polls the cloud API.
 */
export function subscribeToOrderUpdates(
  onChange: () => void,
  pollMs = 2000,
): () => void {
  const cleanups: Array<() => void> = [];

  if (!IS_CLOUD_API_ENABLED) {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_ORDERS_KEY) onChange();
    };
    window.addEventListener("storage", onStorage);
    cleanups.push(() => window.removeEventListener("storage", onStorage));

    try {
      if ("BroadcastChannel" in window) {
        const ch = new BroadcastChannel(CHANNEL_NAME);
        ch.onmessage = () => onChange();
        cleanups.push(() => ch.close());
      }
    } catch {
      // Ignore
    }
  }

  const onVisibility = () => {
    if (document.visibilityState === "visible") onChange();
  };
  const onFocus = () => onChange();
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("focus", onFocus);
  cleanups.push(() => {
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("focus", onFocus);
  });

  const timer = window.setInterval(onChange, pollMs);
  cleanups.push(() => window.clearInterval(timer));

  return () => {
    cleanups.forEach((fn) => fn());
  };
}

/**
 * Plays a crisp, unmistakable 3-note brass kitchen service bell via WebAudio.
 */
export function playKitchenBell() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const ctx = new AudioCtx();
    void ctx.resume().catch(() => {});

    const notes = [
      { freq: 1046.5, delay: 0, dur: 0.45, gain: 0.22 }, // C6
      { freq: 1318.5, delay: 0.14, dur: 0.5, gain: 0.22 }, // E6
      { freq: 1567.98, delay: 0.28, dur: 0.85, gain: 0.26 }, // G6
    ];

    for (const n of notes) {
      const t = ctx.currentTime + n.delay;
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const g = ctx.createGain();
      const gOver = ctx.createGain();

      osc.type = "triangle";
      osc.frequency.setValueAtTime(n.freq, t);

      overtone.type = "sine";
      overtone.frequency.setValueAtTime(n.freq * 2.0, t);

      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(n.gain, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + n.dur);

      gOver.gain.setValueAtTime(0.0001, t);
      gOver.gain.exponentialRampToValueAtTime(n.gain * 0.3, t + 0.008);
      gOver.gain.exponentialRampToValueAtTime(0.0001, t + n.dur * 0.65);

      osc.connect(g).connect(ctx.destination);
      overtone.connect(gOver).connect(ctx.destination);

      osc.start(t);
      overtone.start(t);
      osc.stop(t + n.dur + 0.05);
      overtone.stop(t + n.dur + 0.05);
    }

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 1500);
  } catch {
    // Ignore audio context blocks prior to user gesture
  }
}
