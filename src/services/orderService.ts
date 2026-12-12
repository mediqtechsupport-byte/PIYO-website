import {
  IS_SUPABASE_LIVE,
  SUPABASE_FUNCTIONS_URL,
  SUPABASE_PUBLISHABLE_KEY,
  subscribeToSupabaseLiveEvent,
} from "./supabaseClient";

export type OrderStatus =
  | "pending_payment"
  | "new"
  | "accepted"
  | "preparing"
  | "ready"
  | "completed"
  | "cancelled";

export type OrderMode = "Pickup" | "Dine-In" | "Takeout";
export type PaymentMethod = "GCash" | "Maya" | "QRPh" | "Bank" | "Card";
export type PaymentProvider = "paymongo" | "manual_ref" | "counter";
export type PaymentStatus = "unpaid" | "pending" | "paid" | "failed" | "refunded";

export type OnlinePaymentConfig = {
  id: PaymentMethod;
  label: string;
  shortLabel: string;
  subtitle: string;
  accountName: string;
  accountNumber: string;
  refExample: string;
  paymongoType: "gcash" | "paymaya" | "qrph" | "card";
};

export type OnlinePromo = {
  code: string;
  label: string;
  description: string;
  type: "percent" | "flat";
  value: number;
  minSubtotal: number;
};

export type OrderPreferences = {
  orderType: OrderMode;
  tableNumber?: string;
  recipientName: string;
  phone: string;
  paymentMethod: PaymentMethod;
  payAtCounter?: boolean;
  scheduledFor: string;
  promoCode?: string;
};

export type KitchenOrderItem = {
  dishId?: string;
  name: string;
  qty: number;
  price: number;
  variantLabel?: string;
  addonIds?: string[];
  meta?: string;
};

export type KitchenOrder = {
  id: string;
  orderNumber: number;
  orderType: OrderMode;
  tableNumber: string | null;
  customer: string;
  phone?: string;
  scheduledFor?: string;
  items: KitchenOrderItem[];
  subtotal: number;
  discountAmount?: number;
  promoCode?: string;
  total?: number;
  paymentProvider?: PaymentProvider;
  paymentStatus?: PaymentStatus;
  paymentMethod?: string;
  paymentRef?: string;
  paymentReceiptPath?: string;
  paymentReceiptUrl?: string;
  hasPaymentReceipt?: boolean;
  paymongoCheckoutId?: string;
  paymongoPaymentId?: string;
  paidAt?: string;
  smsNotifiedStatus?: OrderStatus;
  smsNotifiedAt?: string;
  smsNotifiedVia?: "Auto" | "SMS";
  notes: string;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
};

export type CreateCheckoutPayload = {
  orderType: OrderMode;
  tableNumber?: string | null;
  tableSig?: string | null;
  customer?: string;
  phone?: string;
  scheduledFor?: string;
  promoCode?: string;
  paymentMethod?: PaymentMethod;
  paymentProvider?: PaymentProvider;
  paymentRef?: string;
  paymentReceiptPath?: string;
  payAtCounter?: boolean;
  notes?: string;
  websiteUrl?: string;
  formFillMs?: number;
  items: KitchenOrderItem[];
  subtotal: number;
  discountAmount?: number;
  total?: number;
};

export type CreateCheckoutResult = {
  order: KitchenOrder;
  checkoutUrl?: string;
  isLivePaymongo?: boolean;
};

export type LiveBackendCapabilities = {
  liveSupabase: boolean;
  paymongoEnabled: boolean;
  paymongoMode: "live" | "test" | "off";
  smsAutoEnabled: boolean;
};

export { IS_SUPABASE_LIVE };
export const IS_CLOUD_API_ENABLED = IS_SUPABASE_LIVE;

export const ONLINE_PAYMENT_METHODS: OnlinePaymentConfig[] = [
  {
    id: "GCash",
    label: "GCash",
    shortLabel: "GCash",
    subtitle: "Send & enter Ref #",
    accountName: "PIYO Grill & Restaurant",
    accountNumber: "0939 637 4163",
    refExample: "e.g. 9014 8237 5123",
    paymongoType: "gcash",
  },
  {
    id: "Maya",
    label: "Maya",
    shortLabel: "Maya",
    subtitle: "Maya Wallet / QR",
    accountName: "PIYO Grill & Restaurant",
    accountNumber: "0939 637 4163",
    refExample: "e.g. MYA-84920143",
    paymongoType: "paymaya",
  },
  {
    id: "QRPh",
    label: "QR Ph",
    shortLabel: "QR Ph",
    subtitle: "BDO · BPI · Any PH Bank",
    accountName: "PIYO Grill & Restaurant",
    accountNumber: "0939 637 4163",
    refExample: "e.g. INSTAPAY-20491827",
    paymongoType: "qrph",
  },
  {
    id: "Bank",
    label: "Bank Transfer",
    shortLabel: "Bank",
    subtitle: "BDO · BPI InstaPay",
    accountName: "PIYO Grill & Restaurant",
    accountNumber: "0939 637 4163",
    refExample: "e.g. INSTAPAY-482910",
    paymongoType: "qrph",
  },
];

export function getPaymentMethodConfig(method?: string | null): OnlinePaymentConfig {
  const lower = (method || "").toLowerCase();
  if (lower === "paymaya" || lower === "maya") return ONLINE_PAYMENT_METHODS[1];
  if (lower === "qrph") return ONLINE_PAYMENT_METHODS[2];
  if (lower === "bank" || lower === "card") return ONLINE_PAYMENT_METHODS[3];
  return (
    ONLINE_PAYMENT_METHODS.find((m) => m.id.toLowerCase() === lower) ||
    ONLINE_PAYMENT_METHODS[0]
  );
}

export function getPaymentMethodLabel(method?: string | null): string {
  if (!method) return "Online Transfer";
  const lower = method.toLowerCase();
  if (lower === "counter") return "Pay at Counter";
  if (lower === "paymongo") return "Online Payment";
  return getPaymentMethodConfig(method).label;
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
  "ASAP (15–20 min)",
  "Lunch · 12:00 PM",
  "Afternoon · 2:30 PM",
  "Merienda · 4:30 PM",
  "Dinner · 6:30 PM",
  "Late Dinner · 8:00 PM",
];

export const FIXED_TABLE_COUNT = 12;
export const FIXED_TABLE_NUMBERS = Array.from(
  { length: FIXED_TABLE_COUNT },
  (_, i) => String(i + 1),
);
const FIXED_TABLE_SET = new Set(FIXED_TABLE_NUMBERS);

export type SignedTableQr = {
  tableNumber: string;
  label: string;
  sig: string;
  url: string;
};

export type LockedTableSession = {
  tableNumber: string;
  tableSig: string;
};

const STORAGE_ORDERS_KEY = "piyo_live_orders_v2";
const STORAGE_SEQ_KEY = "piyo_order_seq_v1";
const STORAGE_TABLE_KEY = "piyo_locked_table_v2";
const STORAGE_CUSTOMER_ORDER_KEY = "piyo_customer_active_order_v1";
const STORAGE_CUSTOMER_ORDERS_KEY = "piyo_customer_orders_v1";
const STORAGE_ORDER_PREFS_KEY = "piyo_order_prefs_v2";
const CHANNEL_NAME = "piyo-kitchen-live-v2";

function supabaseFunctionHeaders(pin?: string): HeadersInit {
  return {
    "Content-Type": "application/json",
    apikey: SUPABASE_PUBLISHABLE_KEY,
    Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
    ...(pin ? { "X-Kitchen-Pin": pin } : {}),
  };
}

export async function parseStaffApiError(
  res: Response,
  fallback: string,
): Promise<Error> {
  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
    locked?: boolean;
    remainingAttempts?: number;
  };
  if (res.status === 429) {
    return new Error(
      `PIN_LOCKED:${data.error || "Too many wrong PIN attempts. Locked for 15 minute(s)."}`,
    );
  }
  if (res.status === 401) {
    if (typeof data.remainingAttempts === "number") {
      return new Error(`INVALID_PIN:${data.remainingAttempts}`);
    }
    return new Error("INVALID_PIN");
  }
  return new Error(data.error || `${fallback} (${res.status})`);
}

export function formatKitchenAuthError(err: unknown): {
  isAuthError: boolean;
  isLocked: boolean;
  message: string;
} {
  const msg = err instanceof Error ? err.message : "";
  if (msg.startsWith("PIN_LOCKED:")) {
    return {
      isAuthError: true,
      isLocked: true,
      message: msg.slice("PIN_LOCKED:".length),
    };
  }
  if (msg.startsWith("INVALID_PIN:")) {
    const rem = Number(msg.slice("INVALID_PIN:".length));
    return {
      isAuthError: true,
      isLocked: false,
      message:
        Number.isFinite(rem) && rem > 0
          ? `Incorrect Kitchen PIN. ${rem} attempt${rem === 1 ? "" : "s"} remaining before 15-min lockout.`
          : "Incorrect Kitchen PIN.",
    };
  }
  if (msg === "INVALID_PIN") {
    return {
      isAuthError: true,
      isLocked: false,
      message: "Incorrect Kitchen PIN.",
    };
  }
  return {
    isAuthError: false,
    isLocked: false,
    message: msg || "Could not verify Kitchen PIN.",
  };
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; customerLabel: string; customerHint: string; stepIndex: number }
> = {
  pending_payment: {
    label: "Awaiting Payment",
    customerLabel: "Waiting for Payment Confirmation",
    customerHint: "Complete your transfer so our Km. 64 team can confirm and send your order to the kitchen",
    stepIndex: 0,
  },
  new: {
    label: "Incoming",
    customerLabel: "Order Received at Kitchen",
    customerHint: "Queued at our Km. 64 Tagaytay counter for confirmation",
    stepIndex: 0,
  },
  accepted: {
    label: "Confirmed",
    customerLabel: "Confirmed by Kitchen",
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
    customerLabel: "Ready for Pick-up!",
    customerHint: "Freshly packed at the PIYO Km. 64 Tagaytay counter",
    stepIndex: 3,
  },
  completed: {
    label: "Completed",
    customerLabel: "Completed · Salamat po!",
    customerHint: "Thank you for dining with PIYO Grill & Restaurant",
    stepIndex: 4,
  },
  cancelled: {
    label: "Declined",
    customerLabel: "Order Cancelled",
    customerHint: "Please check with our staff or call 0939 637 4163",
    stepIndex: -1,
  },
};

export function getDefaultOrderPrefs(activeTable?: string | null): OrderPreferences {
  return {
    orderType: activeTable ? "Dine-In" : "Pickup",
    tableNumber: activeTable || "",
    recipientName: "",
    phone: "",
    paymentMethod: "GCash",
    payAtCounter: Boolean(activeTable),
    scheduledFor: SCHEDULE_SLOTS[0],
  };
}

export function getSavedOrderPrefs(activeTable?: string | null): OrderPreferences {
  const defaults = getDefaultOrderPrefs(activeTable);
  try {
    const raw = window.localStorage.getItem(STORAGE_ORDER_PREFS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<OrderPreferences>;
    const validMode =
      parsed.orderType === "Pickup" ||
      parsed.orderType === "Dine-In" ||
      parsed.orderType === "Takeout";
    const validPayment = ONLINE_PAYMENT_METHODS.some(
      (m) => m.id === parsed.paymentMethod,
    );
    const savedName = (parsed.recipientName || "").trim();
    const cleanRecipient = /^table\s*#?\d+$/i.test(savedName) ? "" : savedName;
    return {
      ...defaults,
      ...parsed,
      orderType: activeTable
        ? "Dine-In"
        : validMode
          ? (parsed.orderType as OrderMode)
          : "Pickup",
      tableNumber: activeTable || "",
      paymentMethod: validPayment
        ? (parsed.paymentMethod as PaymentMethod)
        : "GCash",
      payAtCounter:
        typeof parsed.payAtCounter === "boolean"
          ? parsed.payAtCounter
          : Boolean(activeTable),
      recipientName: cleanRecipient,
    };
  } catch {
    return defaults;
  }
}

export function saveOrderPrefs(prefs: OrderPreferences) {
  try {
    window.localStorage.setItem(STORAGE_ORDER_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors
  }
}

export function calculateOrderTotals({
  subtotal,
  promoCode,
}: {
  subtotal: number;
  orderType?: OrderMode;
  promoCode?: string;
}) {
  const cleanedCode = (promoCode || "").trim().toUpperCase();
  const promo = cleanedCode ? ONLINE_PROMOS[cleanedCode] || null : null;
  const promoEligible = Boolean(promo && subtotal >= promo.minSubtotal);

  let discountAmount = 0;
  if (promoEligible && promo && subtotal > 0) {
    if (promo.type === "percent") {
      discountAmount = Math.round((subtotal * promo.value) / 100);
    } else if (promo.type === "flat") {
      discountAmount = Math.min(subtotal, promo.value);
    }
  }

  const total = Math.max(0, subtotal - discountAmount);

  return {
    subtotal,
    discountAmount,
    appliedPromo: promoEligible ? promo : null,
    total,
  };
}

export function getOrderGrandTotal(
  order?: Pick<KitchenOrder, "subtotal" | "discountAmount" | "total"> | null,
): number {
  if (!order) return 0;
  if (typeof order.total === "number" && Number.isFinite(order.total)) {
    return order.total;
  }
  return Math.max(0, (order.subtotal || 0) - (order.discountAmount || 0));
}

export function getOrderSteps(orderType?: OrderMode) {
  const isDineIn = orderType === "Dine-In";
  return [
    { key: "pending_payment", label: isDineIn ? "Sent" : "Payment" },
    { key: "accepted", label: isDineIn ? "Confirmed" : "Cashier" },
    { key: "preparing", label: "Cooking" },
    { key: "ready", label: isDineIn ? "Serving" : "Ready" },
  ];
}

export function getOrderStatusDisplay(order?: KitchenOrder | null) {
  const status: OrderStatus = order?.status || "new";
  const base = ORDER_STATUS_META[status] || ORDER_STATUS_META.new;
  const isDineIn = order?.orderType === "Dine-In";

  if (status === "ready" && isDineIn) {
    return {
      label: "Ready",
      customerLabel: "Order Ready — Serving Now!",
      customerHint: order?.tableNumber
        ? `Coming straight out to Table #${order.tableNumber}`
        : "Coming straight out from our Km. 64 grill station",
      stepIndex: 3,
    };
  }
  if (status === "pending_payment") {
    return {
      label: "Payment Pending",
      customerLabel: "Waiting for Payment Confirmation",
      customerHint: order?.paymentRef
        ? `Ref #${order.paymentRef} submitted — held until payment is received before sending to our Cashier & Kitchen`
        : "Complete payment first — Pick-up orders enter our Cashier & Kitchen queue only after payment is received",
      stepIndex: 0,
    };
  }
  if (status === "new" && order?.paymentStatus === "paid") {
    return {
      label: "Paid · Incoming",
      customerLabel: "Payment Received · Sent to Cashier",
      customerHint: order?.paymentRef
        ? `Payment confirmed (Ref #${order.paymentRef}) — now queued on our Km. 64 Cashier & Kitchen board`
        : "Payment confirmed — now queued on our Km. 64 Cashier & Kitchen board",
      stepIndex: 1,
    };
  }
  return base;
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
    // Ignore
  }
}

export function getLockedTableSession(): LockedTableSession | null {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_TABLE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LockedTableSession>;
    const tableNumber = String(parsed.tableNumber || "").trim();
    const tableSig = String(parsed.tableSig || "").trim();
    if (!FIXED_TABLE_SET.has(tableNumber) || !tableSig) return null;
    return { tableNumber, tableSig };
  } catch {
    return null;
  }
}

function saveLockedTableSession(session: LockedTableSession | null) {
  try {
    if (!session) {
      window.sessionStorage.removeItem(STORAGE_TABLE_KEY);
    } else {
      window.sessionStorage.setItem(STORAGE_TABLE_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage errors
  }
}

function stripTableParamsFromUrl() {
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("table") && !url.searchParams.has("sig")) return;
    url.searchParams.delete("table");
    url.searchParams.delete("sig");
    const nextSearch = url.searchParams.toString();
    const nextUrl = `${url.pathname}${nextSearch ? `?${nextSearch}` : ""}${url.hash}`;
    window.history.replaceState(null, "", nextUrl);
  } catch {
    // Ignore
  }
}

export async function resolveLockedTableFromUrl(): Promise<{
  table: LockedTableSession | null;
  rejectedTamper: boolean;
}> {
  try {
    const params = new URLSearchParams(window.location.search);
    const rawTable = params.get("table")?.trim() || "";
    const rawSig = params.get("sig")?.trim() || "";

    if (!rawTable) {
      return { table: getLockedTableSession(), rejectedTamper: false };
    }

    // Immediately scrub ?table=&sig= from the browser address bar so customers cannot edit it
    stripTableParamsFromUrl();

    if (!FIXED_TABLE_SET.has(rawTable) || !rawSig) {
      saveLockedTableSession(null);
      return { table: null, rejectedTamper: true };
    }

    if (IS_SUPABASE_LIVE) {
      const res = await fetch(
        `${SUPABASE_FUNCTIONS_URL}/kitchen-api/verify-table?table=${encodeURIComponent(rawTable)}&sig=${encodeURIComponent(rawSig)}`,
        { headers: supabaseFunctionHeaders() },
      );
      const data = (await res.json().catch(() => ({}))) as {
        valid?: boolean;
        tableNumber?: string;
      };
      if (!res.ok || !data.valid || !data.tableNumber) {
        saveLockedTableSession(null);
        return { table: null, rejectedTamper: true };
      }
      const locked: LockedTableSession = {
        tableNumber: data.tableNumber,
        tableSig: rawSig,
      };
      saveLockedTableSession(locked);
      return { table: locked, rejectedTamper: false };
    }

    if (rawSig !== `local-fixed-t${rawTable}`) {
      saveLockedTableSession(null);
      return { table: null, rejectedTamper: true };
    }
    const locked: LockedTableSession = {
      tableNumber: rawTable,
      tableSig: rawSig,
    };
    saveLockedTableSession(locked);
    return { table: locked, rejectedTamper: false };
  } catch {
    return { table: getLockedTableSession(), rejectedTamper: false };
  }
}

export function getActiveTableFromUrl(): string | null {
  return getLockedTableSession()?.tableNumber || null;
}

export async function fetchSignedTableQrs(pin?: string): Promise<{
  fixedTableCount: number;
  baseUrl: string;
  tables: SignedTableQr[];
}> {
  const defaultOrigin =
    typeof window !== "undefined"
      ? `${window.location.origin}${window.location.pathname.replace(/\/kitchen\/?$/i, "/")}`
      : "https://mediqtechsupport-byte.github.io/PIYO-website/";
  const normalizedBase = defaultOrigin.endsWith("/")
    ? defaultOrigin
    : `${defaultOrigin}/`;

  if (IS_SUPABASE_LIVE) {
    const res = await fetch(`${SUPABASE_FUNCTIONS_URL}/kitchen-api/table-qrs`, {
      headers: supabaseFunctionHeaders(pin),
    });
    if (!res.ok) {
      throw await parseStaffApiError(res, "Table QR API error");
    }
    return (await res.json()) as {
      fixedTableCount: number;
      baseUrl: string;
      tables: SignedTableQr[];
    };
  }

  return {
    fixedTableCount: FIXED_TABLE_COUNT,
    baseUrl: normalizedBase,
    tables: FIXED_TABLE_NUMBERS.map((tableNumber) => {
      const sig = `local-fixed-t${tableNumber}`;
      return {
        tableNumber,
        label: `Table #${tableNumber}`,
        sig,
        url: `${normalizedBase}?table=${tableNumber}&sig=${sig}`,
      };
    }),
  };
}

export function getPaymentReturnParams(): {
  orderId: string | null;
  paymentState: "success" | "cancelled" | null;
} {
  if (typeof window === "undefined") {
    return { orderId: null, paymentState: null };
  }
  try {
    const params = new URLSearchParams(window.location.search);
    const orderId = params.get("order")?.trim() || null;
    const pay = params.get("payment")?.trim().toLowerCase();
    const paymentState =
      pay === "success" ? "success" : pay === "cancelled" ? "cancelled" : null;
    return { orderId, paymentState };
  } catch {
    return { orderId: null, paymentState: null };
  }
}

export function clearPaymentReturnParams() {
  if (typeof window === "undefined") return;
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("payment")) return;
    url.searchParams.delete("payment");
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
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
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.14, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.48);
    });

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 1200);
  } catch {
    // Ignore audio restrictions before user gesture
  }
}

export async function getLiveBackendCapabilities(): Promise<LiveBackendCapabilities> {
  if (!IS_SUPABASE_LIVE) {
    return {
      liveSupabase: false,
      paymongoEnabled: false,
      paymongoMode: "off",
      smsAutoEnabled: false,
    };
  }
  try {
    const res = await fetch(`${SUPABASE_FUNCTIONS_URL}/kitchen-api/health`, {
      headers: supabaseFunctionHeaders(),
    });
    if (!res.ok) {
      return {
        liveSupabase: true,
        paymongoEnabled: false,
        paymongoMode: "off",
        smsAutoEnabled: false,
      };
    }
    const data = (await res.json()) as Partial<LiveBackendCapabilities>;
    return {
      liveSupabase: true,
      paymongoEnabled: Boolean(data.paymongoEnabled),
      paymongoMode: data.paymongoMode || "off",
      smsAutoEnabled: Boolean(data.smsAutoEnabled),
    };
  } catch {
    return {
      liveSupabase: true,
      paymongoEnabled: false,
      paymongoMode: "off",
      smsAutoEnabled: false,
    };
  }
}

/**
 * Creates a live order via Supabase Edge Function (`create-checkout`).
 * - Online Pick-up / Takeout (or cashless Dine-In): returns a real PayMongo Checkout URL.
 * - Dine-In (Pay at Counter): inserts directly into Postgres & rings the Kitchen tablet immediately.
 * - Local Preview (when `.env` Supabase keys are not set yet): saves cleanly in browser localStorage.
 */
export async function createCheckoutOrder(
  payload: CreateCheckoutPayload,
  pin?: string,
): Promise<CreateCheckoutResult> {
  if (IS_SUPABASE_LIVE) {
    const returnUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}${window.location.pathname}`
        : undefined;

    const res = await fetch(`${SUPABASE_FUNCTIONS_URL}/create-checkout`, {
      method: "POST",
      headers: supabaseFunctionHeaders(pin),
      body: JSON.stringify({
        ...payload,
        returnUrl,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      order?: KitchenOrder;
      checkoutUrl?: string;
      error?: string;
    };
    if (!res.ok || !data.order) {
      throw new Error(data.error || `Checkout error (${res.status})`);
    }
    return {
      order: data.order,
      checkoutUrl: data.checkoutUrl,
      isLivePaymongo: Boolean(data.checkoutUrl),
    };
  }

  // Local preview mode (before Supabase + PayMongo env vars are added)
  // STRICT PAYMENT-FIRST GATE: Pick-up & online-paid orders ALWAYS start in `pending_payment`
  // and NEVER enter the Cashier/Kitchen Dashboard until payment is confirmed received!
  const now = new Date().toISOString();
  const orderNumber = nextLocalOrderNumber();
  const discountAmount = payload.discountAmount ?? 0;
  const total =
    payload.total ?? Math.max(0, payload.subtotal - discountAmount);
  const isCounter = payload.orderType === "Dine-In" && Boolean(payload.payAtCounter);
  const cleanedRef = (payload.paymentRef || "").trim().toUpperCase().slice(0, 48);
  const isManualRef = !isCounter && (payload.paymentProvider === "manual_ref" || Boolean(cleanedRef));
  const existing = readLocalOrders();

  if (isManualRef && cleanedRef) {
    const refKey = cleanedRef.replace(/[^A-Z0-9]/g, "");
    const uniqueChars = new Set(refKey.split("")).size;
    if (refKey.length < 6 || uniqueChars <= 2) {
      throw new Error(
        "Please enter a valid GCash / Maya / Bank reference number (at least 6 real characters) for payment verification.",
      );
    }
    const duplicate = existing.find(
      (o) =>
        o.status !== "cancelled" &&
        o.paymentStatus !== "failed" &&
        o.paymentRef &&
        o.paymentRef.replace(/[^A-Za-z0-9]/g, "").toUpperCase() === refKey,
    );
    if (duplicate) {
      throw new Error(
        "This payment reference number has already been used for an existing order. Please check your Ref # or call 0939 637 4163.",
      );
    }
  }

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
    scheduledFor: payload.scheduledFor?.trim() || SCHEDULE_SLOTS[0],
    items: payload.items,
    subtotal: payload.subtotal,
    discountAmount,
    promoCode: payload.promoCode?.trim() || undefined,
    total,
    paymentProvider: isCounter
      ? "counter"
      : isManualRef
        ? "manual_ref"
        : "paymongo",
    paymentStatus: isCounter ? "unpaid" : "pending",
    paymentMethod: isCounter ? "counter" : payload.paymentMethod || "GCash",
    paymentRef: isCounter ? undefined : cleanedRef || `PM-${orderNumber}`,
    paymentReceiptPath: payload.paymentReceiptPath,
    paymentReceiptUrl:
      payload.paymentReceiptPath?.startsWith("data:") ? payload.paymentReceiptPath : undefined,
    hasPaymentReceipt: Boolean(payload.paymentReceiptPath),
    paidAt: undefined,
    notes: payload.notes?.trim() || "",
    status: isCounter ? "new" : "pending_payment",
    createdAt: now,
    updatedAt: now,
  };

  writeLocalOrders([order, ...existing].slice(0, 120));
  notifyTabs("orders-updated", order.id);
  return { order, isLivePaymongo: false };
}

/**
 * Lists Cashier & Kitchen Dashboard orders.
 * STRICT PAYMENT-FIRST GATE: Pick-up / Takeout orders ONLY appear once `paymentStatus === 'paid'`.
 */
export async function listOrders(pin?: string): Promise<KitchenOrder[]> {
  if (IS_SUPABASE_LIVE) {
    const res = await fetch(`${SUPABASE_FUNCTIONS_URL}/kitchen-api/orders`, {
      headers: supabaseFunctionHeaders(pin),
    });
    if (!res.ok) throw await parseStaffApiError(res, "Kitchen API error");
    const data = (await res.json()) as { orders: KitchenOrder[] };
    return (data.orders || []).filter(
      (o) =>
        o.status !== "pending_payment" &&
        (o.orderType === "Dine-In" || o.paymentStatus === "paid"),
    );
  }

  return readLocalOrders().filter(
    (o) =>
      o.status !== "pending_payment" &&
      (o.orderType === "Dine-In" || o.paymentStatus === "paid"),
  );
}

/**
 * Lists held Pick-up / online orders awaiting payment receipt confirmation.
 * These are strictly kept OUT of the Cashier & Kitchen Dashboard until confirmed received!
 */
export async function listPendingPayments(pin?: string): Promise<KitchenOrder[]> {
  if (IS_SUPABASE_LIVE) {
    const res = await fetch(`${SUPABASE_FUNCTIONS_URL}/kitchen-api/payments/pending`, {
      headers: supabaseFunctionHeaders(pin),
    });
    if (!res.ok) throw await parseStaffApiError(res, "Payments API error");
    const data = (await res.json()) as { orders: KitchenOrder[] };
    return data.orders || [];
  }

  return readLocalOrders().filter((o) => o.status === "pending_payment");
}

/**
 * Confirms payment was actually received & processed, releasing a held Pick-up order
 * into the Cashier & Kitchen Dashboard (`paymentStatus = 'paid'`, `status = 'new'`).
 */
export async function confirmPaymentReceived(
  id: string,
  pin?: string,
  verifiedRef?: string,
): Promise<KitchenOrder | null> {
  if (IS_SUPABASE_LIVE) {
    const res = await fetch(
      `${SUPABASE_FUNCTIONS_URL}/kitchen-api/orders/${encodeURIComponent(id)}/confirm-payment`,
      {
        method: "POST",
        headers: supabaseFunctionHeaders(pin),
        body: JSON.stringify(verifiedRef ? { paymentRef: verifiedRef } : {}),
      },
    );
    if (!res.ok) throw await parseStaffApiError(res, "Payment confirm error");
    const data = (await res.json()) as { order: KitchenOrder };
    return data.order || null;
  }

  const now = new Date().toISOString();
  const orders = readLocalOrders();
  let updated: KitchenOrder | null = null;
  const next = orders.map((o) => {
    if (o.id !== id) return o;
    updated = {
      ...o,
      paymentStatus: "paid",
      paymentRef: verifiedRef?.trim() ? verifiedRef.trim().toUpperCase() : o.paymentRef,
      paidAt: o.paidAt || now,
      status: o.status === "pending_payment" ? "new" : o.status,
      updatedAt: now,
    };
    return updated;
  });
  writeLocalOrders(next);
  notifyTabs("orders-updated", id);
  return updated;
}

/**
 * Rejects an unpaid / invalid Pick-up order so it never enters the Cashier & Kitchen Dashboard.
 */
export async function rejectUnpaidOrder(
  id: string,
  pin?: string,
): Promise<KitchenOrder | null> {
  if (IS_SUPABASE_LIVE) {
    const res = await fetch(
      `${SUPABASE_FUNCTIONS_URL}/kitchen-api/orders/${encodeURIComponent(id)}/reject-payment`,
      {
        method: "POST",
        headers: supabaseFunctionHeaders(pin),
      },
    );
    if (!res.ok) throw await parseStaffApiError(res, "Payment reject error");
    const data = (await res.json()) as { order: KitchenOrder };
    return data.order || null;
  }

  const now = new Date().toISOString();
  const orders = readLocalOrders();
  let updated: KitchenOrder | null = null;
  const next = orders.map((o) => {
    if (o.id !== id) return o;
    updated = {
      ...o,
      paymentStatus: "failed",
      status: "cancelled",
      updatedAt: now,
    };
    return updated;
  });
  writeLocalOrders(next);
  notifyTabs("orders-updated", id);
  return updated;
}

export async function getOrderById(
  id: string,
  options?: { verifyPaymongo?: boolean },
): Promise<KitchenOrder | null> {
  if (IS_SUPABASE_LIVE) {
    const qs = options?.verifyPaymongo ? "?verify=1" : "";
    const res = await fetch(
      `${SUPABASE_FUNCTIONS_URL}/kitchen-api/orders/${encodeURIComponent(id)}${qs}`,
      { headers: supabaseFunctionHeaders() },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { order: KitchenOrder };
    return data.order || null;
  }

  return readLocalOrders().find((o) => o.id === id) ?? null;
}

export async function updateOrderStatus(
  id: string,
  status: OrderStatus,
  pin?: string,
  extra?: {
    paymentStatus?: "unpaid" | "paid";
    smsNotifiedStatus?: OrderStatus;
    smsNotifiedVia?: "Auto" | "SMS";
  },
): Promise<KitchenOrder | null> {
  if (IS_SUPABASE_LIVE) {
    const res = await fetch(
      `${SUPABASE_FUNCTIONS_URL}/kitchen-api/orders/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: supabaseFunctionHeaders(pin),
        body: JSON.stringify({ status, ...(extra || {}) }),
      },
    );
    if (!res.ok) throw await parseStaffApiError(res, "Kitchen API error");
    const data = (await res.json()) as { order: KitchenOrder };
    return data.order || null;
  }

  const now = new Date().toISOString();
  const orders = readLocalOrders();
  let updated: KitchenOrder | null = null;
  const next = orders.map((o) => {
    if (o.id !== id) return o;
    const willBePaid =
      extra?.paymentStatus === "paid" || o.paymentStatus === "paid";
    if (
      o.orderType !== "Dine-In" &&
      !willBePaid &&
      status !== "pending_payment" &&
      status !== "cancelled"
    ) {
      throw new Error(
        "Pick-up order payment must be received & verified before entering the Cashier/Kitchen queue.",
      );
    }
    updated = {
      ...o,
      status,
      ...(extra?.paymentStatus
        ? {
            paymentStatus: extra.paymentStatus,
            paidAt: extra.paymentStatus === "paid" ? o.paidAt || now : o.paidAt,
          }
        : {}),
      ...(extra?.smsNotifiedStatus
        ? {
            smsNotifiedStatus: extra.smsNotifiedStatus,
            smsNotifiedAt: now,
            smsNotifiedVia: extra.smsNotifiedVia || "SMS",
          }
        : {}),
      updatedAt: now,
    };
    return updated;
  });
  writeLocalOrders(next);
  notifyTabs("orders-updated", id);
  return updated;
}

export function clearLocalCompletedOrders(): KitchenOrder[] {
  const remaining = readLocalOrders().filter(
    (o) => o.status !== "completed" && o.status !== "cancelled",
  );
  writeLocalOrders(remaining);
  notifyTabs("orders-updated");
  return remaining;
}

export function normalizePhMobile(raw?: string | null): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("09")) return digits;
  if (digits.length === 12 && digits.startsWith("639")) return `0${digits.slice(2)}`;
  if (digits.length === 10 && digits.startsWith("9")) return `0${digits}`;
  return null;
}

export function buildCustomerOrderSmsText(
  order: KitchenOrder,
  overrideStatus?: OrderStatus,
): string {
  const status = overrideStatus || order.status;
  const num = `#${String(order.orderNumber).padStart(4, "0")}`;
  const firstName = (order.customer || "Ma'am/Sir").trim().split(/\s+/)[0];
  const isDineIn = order.orderType === "Dine-In";
  const grandTotal = getOrderGrandTotal(order);
  const trackUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${window.location.pathname.replace(/\/kitchen\/?$/i, "/")}?order=${encodeURIComponent(order.id)}`
      : "";

  switch (status) {
    case "new":
      return `PIYO Grill: Salamat ${firstName}! We received Order ${num} (PHP ${grandTotal.toLocaleString("en-US")}).${trackUrl ? ` Track: ${trackUrl}` : ""}`;
    case "accepted":
      return `PIYO Grill: Hi ${firstName}, Order ${num} is confirmed! Our Tagaytay kitchen is preparing your food fresh.${trackUrl ? ` Track: ${trackUrl}` : ""}`;
    case "preparing":
      return `PIYO Grill: Hi ${firstName}, Order ${num} is now on the charcoal grill & simmering fresh at Km. 64!`;
    case "ready":
      return isDineIn
        ? `PIYO Grill: Your Dine-In Order ${num} is ready and coming out to your table!`
        : `PIYO Grill: Hi ${firstName}, your Pick-up Order ${num} is packed & ready at our Km. 64 Tagaytay counter!`;
    case "completed":
      return `PIYO Grill: Order ${num} completed. Salamat po for dining with PIYO Grill Tagaytay!`;
    case "cancelled":
      return `PIYO Grill: Order ${num} was cancelled. For questions, call/text 0939 637 4163.`;
    default:
      return `PIYO Grill: Update on Order ${num}.`;
  }
}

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
      return order.orderType === "Dine-In" ? "SMS Serving" : "SMS Ready";
    case "completed":
      return "SMS Completed";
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

export async function sendAutoCustomerSms(
  id: string,
  status: OrderStatus,
  pin?: string,
): Promise<{ ok: boolean; reason?: string }> {
  if (!IS_SUPABASE_LIVE) {
    return {
      ok: false,
      reason: "Connect Supabase + Semaphore key for automatic SMS.",
    };
  }
  try {
    const res = await fetch(
      `${SUPABASE_FUNCTIONS_URL}/kitchen-api/orders/${encodeURIComponent(id)}/sms`,
      {
        method: "POST",
        headers: supabaseFunctionHeaders(pin),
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

/**
 * Subscribes to live order updates:
 * - Supabase Live mode: instant WebSocket broadcast (`piyo-live-events`) + focus/visibility + backup poll.
 * - Local preview mode: instant BroadcastChannel + storage + fast poll.
 */
export function subscribeToOrderUpdates(
  onChange: () => void,
  pollMs = 2000,
): () => void {
  const cleanups: Array<() => void> = [];

  if (IS_SUPABASE_LIVE) {
    cleanups.push(subscribeToSupabaseLiveEvent("order-updated", () => onChange()));
  } else {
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

  const effectivePollMs = IS_SUPABASE_LIVE ? Math.max(10_000, pollMs) : pollMs;
  const timer = window.setInterval(onChange, effectivePollMs);
  cleanups.push(() => window.clearInterval(timer));

  return () => {
    cleanups.forEach((fn) => fn());
  };
}

export function playKitchenBell() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const ctx = new AudioCtx();
    void ctx.resume().catch(() => {});

    const notes = [
      { freq: 1046.5, delay: 0, dur: 0.45, gain: 0.22 },
      { freq: 1318.5, delay: 0.14, dur: 0.5, gain: 0.22 },
      { freq: 1567.98, delay: 0.28, dur: 0.85, gain: 0.26 },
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
