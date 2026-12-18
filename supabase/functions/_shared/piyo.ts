import { createClient } from "npm:@supabase/supabase-js@2";

export type OrderStatus =
  | "pending_payment"
  | "new"
  | "accepted"
  | "preparing"
  | "ready"
  | "completed"
  | "cancelled";

export type OrderMode = "Pickup" | "Dine-In" | "Takeout";
export type PaymentProvider = "paymongo" | "manual_ref" | "counter";
export type PaymentStatus = "unpaid" | "pending" | "paid" | "failed" | "refunded";

export type ReservationStatus =
  | "pending_payment"
  | "pending"
  | "confirmed"
  | "seated"
  | "completed"
  | "cancelled";

export const VALID_ORDER_STATUSES = new Set<OrderStatus>([
  "pending_payment",
  "new",
  "accepted",
  "preparing",
  "ready",
  "completed",
  "cancelled",
]);

export const VALID_ORDER_MODES = new Set<OrderMode>([
  "Pickup",
  "Dine-In",
  "Takeout",
]);

export const VALID_RESERVATION_STATUSES = new Set<ReservationStatus>([
  "pending_payment",
  "pending",
  "confirmed",
  "seated",
  "completed",
  "cancelled",
]);

export const AUTO_SMS_ORDER_STATUSES = new Set<OrderStatus>([
  "new",
  "accepted",
  "ready",
  "completed",
  "cancelled",
]);

const DEFAULT_ALLOWED_ORIGINS = [
  "https://piyo-grill.pages.dev",
  "https://mediqtechsupport-byte.github.io",
  "https://www.piyogrill.com",
  "https://piyogrill.com",
  "http://localhost:5174",
  "http://localhost:5173",
  "http://127.0.0.1:5174",
];

function isAllowedOrigin(origin: string, allowedList: string[]): boolean {
  if (!origin) return false;
  if (allowedList.includes(origin)) return true;
  if (/^https:\/\/([a-z0-9-]+\.)?piyo-grill\.pages\.dev$/i.test(origin)) return true;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return true;
  if (/^http:\/\/(192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3})(:\d+)?$/i.test(origin)) {
    return true;
  }
  return false;
}

export function getCorsHeaders(request: Request): HeadersInit {
  const origin = request.headers.get("Origin") || "";
  const configured = (Deno.env.get("ALLOWED_ORIGINS") || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const allowedList = Array.from(new Set([...DEFAULT_ALLOWED_ORIGINS, ...configured]));
  const allowOrigin = isAllowedOrigin(origin, allowedList)
    ? origin
    : allowedList[0];

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, POST, PATCH, OPTIONS",
    "Access-Control-Allow-Headers":
      "Content-Type, Authorization, apikey, X-Kitchen-Pin, X-Payment-Webhook-Secret",
    "Access-Control-Max-Age": "86400",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-store",
    Vary: "Origin",
  };
}

export function jsonResponse(
  body: unknown,
  status: number,
  request: Request,
  extraHeaders?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...getCorsHeaders(request),
      ...(extraHeaders || {}),
    },
  });
}

export function getServiceSupabase() {
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) {
    throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function getClientIp(request: Request): string {
  const raw =
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0] ||
    request.headers.get("x-real-ip") ||
    "unknown";
  return raw.trim().slice(0, 64) || "unknown";
}

function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export const FIXED_TABLE_COUNT = 12;
export const FIXED_TABLE_NUMBERS = Array.from(
  { length: FIXED_TABLE_COUNT },
  (_, i) => String(i + 1),
);
const FIXED_TABLE_SET = new Set(FIXED_TABLE_NUMBERS);

export function normalizeFixedTableNumber(raw?: string | null): string | null {
  if (!raw) return null;
  const cleaned = String(raw)
    .trim()
    .replace(/^table\s*#?/i, "")
    .replace(/^#/, "");
  return FIXED_TABLE_SET.has(cleaned) ? cleaned : null;
}

async function getTableQrKeyMaterial(): Promise<string> {
  const custom = Deno.env.get("TABLE_QR_SECRET")?.trim();
  if (custom) return custom;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")?.trim() || "";
  return `piyo-fixed-table-qr-v1:${serviceKey}`;
}

export async function signFixedTableNumber(rawTable: string): Promise<string | null> {
  const tableNum = normalizeFixedTableNumber(rawTable);
  if (!tableNum) return null;
  const secret = await getTableQrKeyMaterial();
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sigBuf = await crypto.subtle.sign(
    "HMAC",
    key,
    enc.encode(`piyo-tagaytay-table:${tableNum}`),
  );
  return Array.from(new Uint8Array(sigBuf))
    .slice(0, 8)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function verifyFixedTableSignature(
  rawTable?: string | null,
  rawSig?: string | null,
): Promise<{ valid: true; tableNumber: string } | { valid: false }> {
  const tableNum = normalizeFixedTableNumber(rawTable);
  const provided = String(rawSig || "").trim().toLowerCase();
  if (!tableNum || !/^[0-9a-f]{16}$/.test(provided)) {
    return { valid: false };
  }
  const expected = await signFixedTableNumber(tableNum);
  if (!expected) return { valid: false };
  const enc = new TextEncoder();
  const ok = timingSafeEqualBytes(enc.encode(provided), enc.encode(expected));
  return ok ? { valid: true, tableNumber: tableNum } : { valid: false };
}

export async function verifyKitchenPin(request: Request): Promise<boolean> {
  const expected = Deno.env.get("KITCHEN_PIN")?.trim() || "2025";
  const provided = request.headers.get("X-Kitchen-Pin") || "";
  if (!provided) return false;

  const enc = new TextEncoder();
  const [aBuf, bBuf] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(provided)),
    crypto.subtle.digest("SHA-256", enc.encode(expected)),
  ]);
  return timingSafeEqualBytes(new Uint8Array(aBuf), new Uint8Array(bBuf));
}

export async function consumeRateLimit(
  supabase: ReturnType<typeof getServiceSupabase>,
  bucket: string,
  limit: number,
  windowSeconds: number,
): Promise<{ allowed: boolean; hits: number; retryAfterSeconds: number }> {
  try {
    const { data, error } = await supabase.rpc("consume_rate_limit", {
      p_bucket: bucket,
      p_limit: limit,
      p_window_seconds: windowSeconds,
    });
    if (error || !Array.isArray(data) || !data[0]) {
      return { allowed: true, hits: 1, retryAfterSeconds: 0 };
    }
    return {
      allowed: Boolean(data[0].allowed),
      hits: Number(data[0].current_hits || 1),
      retryAfterSeconds: Number(data[0].retry_after_seconds || 0),
    };
  } catch {
    return { allowed: true, hits: 1, retryAfterSeconds: 0 };
  }
}

export async function verifyKitchenPinWithLockout(
  request: Request,
  supabase: ReturnType<typeof getServiceSupabase>,
): Promise<{
  ok: boolean;
  locked?: boolean;
  retryAfterSeconds?: number;
  remainingAttempts?: number;
}> {
  const ip = getClientIp(request);
  const bucket = `pin_fail:${ip}`;
  const MAX_FAILS = 5;
  const LOCKOUT_SECONDS = 900; // 15 minutes

  try {
    const { data } = await supabase.rpc("check_rate_limit_status", {
      p_bucket: bucket,
      p_limit: MAX_FAILS,
      p_window_seconds: LOCKOUT_SECONDS,
    });
    if (Array.isArray(data) && data[0]?.blocked) {
      return {
        ok: false,
        locked: true,
        retryAfterSeconds: Number(data[0].retry_after_seconds || LOCKOUT_SECONDS),
        remainingAttempts: 0,
      };
    }
  } catch {
    // Proceed to PIN check if RPC temporarily unavailable
  }

  const valid = await verifyKitchenPin(request);
  if (valid) {
    // Clear failed counter on successful login
    await supabase
      .from("api_rate_limits")
      .update({ hits: 0, updated_at: new Date().toISOString() })
      .eq("bucket", bucket);
    return { ok: true };
  }

  const fail = await consumeRateLimit(supabase, bucket, MAX_FAILS - 1, LOCKOUT_SECONDS);
  const remaining = Math.max(0, MAX_FAILS - fail.hits);
  return {
    ok: false,
    locked: remaining === 0,
    retryAfterSeconds: remaining === 0 ? fail.retryAfterSeconds || LOCKOUT_SECONDS : 0,
    remainingAttempts: remaining,
  };
}

export async function verifyPaymentWebhookSecret(request: Request): Promise<boolean> {
  const expected = Deno.env.get("PAYMENT_WEBHOOK_SECRET")?.trim() || "";
  if (!expected) return false;
  const provided = request.headers.get("X-Payment-Webhook-Secret")?.trim() || "";
  if (!provided) return false;

  const enc = new TextEncoder();
  const [aBuf, bBuf] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(provided)),
    crypto.subtle.digest("SHA-256", enc.encode(expected)),
  ]);
  return timingSafeEqualBytes(new Uint8Array(aBuf), new Uint8Array(bBuf));
}

export function isBotTrapTriggered(body: {
  websiteUrl?: unknown;
  formFillMs?: unknown;
}): boolean {
  if (typeof body.websiteUrl === "string" && body.websiteUrl.trim().length > 0) {
    return true;
  }
  if (typeof body.formFillMs === "number" && body.formFillMs >= 0 && body.formFillMs < 900) {
    return true;
  }
  return false;
}

export function normalizePhMobile(raw?: string | null): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("09")) return digits;
  if (digits.length === 12 && digits.startsWith("639")) {
    return `0${digits.slice(2)}`;
  }
  if (digits.length === 10 && digits.startsWith("9")) return `0${digits}`;
  return null;
}

export function normalizePaymentRefKey(raw?: string | null): string {
  return String(raw || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
}

export function isLowEntropyJunkRef(alnumRef: string): boolean {
  if (alnumRef.length < 6) return true;
  // Block obvious troll strings like 00000000, 11111111, AAAAAA
  if (/^([A-Z0-9])\1+$/.test(alnumRef)) return true;
  const uniqueChars = new Set(alnumRef.split("")).size;
  if (uniqueChars <= 2) return true;
  return false;
}

export async function isPaymentRefActiveInTable(
  supabase: ReturnType<typeof getServiceSupabase>,
  table: "orders" | "table_reservations",
  normalizedRefKey: string,
): Promise<boolean> {
  if (!normalizedRefKey) return false;
  try {
    const { data } = await supabase
      .from(table)
      .select("payment_ref")
      .not("payment_ref", "is", null)
      .neq("payment_ref", "")
      .neq("status", "cancelled")
      .neq("payment_status", "failed")
      .order("created_at", { ascending: false })
      .limit(500);
    if (!Array.isArray(data)) return false;
    return data.some(
      (row) => normalizePaymentRefKey(String(row.payment_ref || "")) === normalizedRefKey,
    );
  } catch {
    return false;
  }
}

export function maskPhone(phone?: string): string | undefined {
  if (!phone) return undefined;
  const digits = phone.replace(/\D/g, "");
  if (digits.length >= 8) {
    return `${digits.slice(0, 4)} ••• ${digits.slice(-4)}`;
  }
  return "•••";
}

export function maskEmail(email?: string): string | undefined {
  if (!email) return undefined;
  const at = email.indexOf("@");
  if (at <= 1) return "•••";
  return `${email.slice(0, 2)}•••${email.slice(at)}`;
}

export async function verifyPaymongoWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  webhookSecret: string,
  isLiveMode: boolean,
): Promise<boolean> {
  if (!signatureHeader || !webhookSecret) return false;

  const parts: Record<string, string> = {};
  for (const segment of signatureHeader.split(",")) {
    const idx = segment.indexOf("=");
    if (idx > 0) {
      parts[segment.slice(0, idx).trim()] = segment.slice(idx + 1).trim();
    }
  }

  const timestamp = parts.t;
  const expectedHex = isLiveMode ? parts.li || parts.te : parts.te || parts.li;
  if (!timestamp || !expectedHex) return false;

  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(webhookSecret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sigBuf = await crypto.subtle.sign(
    "HMAC",
    key,
    enc.encode(`${timestamp}.${rawBody}`),
  );
  const computedHex = Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  return timingSafeEqualBytes(
    enc.encode(computedHex.toLowerCase()),
    enc.encode(expectedHex.toLowerCase()),
  );
}

export const PAYMENT_RECEIPTS_BUCKET = "payment-receipts";

export const DEFAULT_PICKUP_PAUSE_MESSAGE =
  "Our Km. 64 kitchen is currently at peak rush. Online Pick-up orders will resume shortly — walk-in dining & Foodpanda remain available.";

export const DEFAULT_RESERVATIONS_PAUSE_MESSAGE =
  "Table reservations are temporarily paused during peak Tagaytay service. Please call 0939 637 4163 for live table availability.";

export type StoreControls = {
  soldOutDishIds: string[];
  pickupPaused: boolean;
  pickupPauseMessage: string;
  reservationsPaused: boolean;
  reservationsPauseMessage: string;
  updatedAt: string;
};

export function mapStoreControlsRow(row?: Record<string, unknown> | null): StoreControls {
  return {
    soldOutDishIds: Array.isArray(row?.sold_out_dish_ids)
      ? row!.sold_out_dish_ids.map((id) => String(id).trim()).filter(Boolean)
      : [],
    pickupPaused: Boolean(row?.pickup_paused),
    pickupPauseMessage:
      typeof row?.pickup_pause_message === "string" && row.pickup_pause_message.trim()
        ? row.pickup_pause_message.trim()
        : DEFAULT_PICKUP_PAUSE_MESSAGE,
    reservationsPaused: Boolean(row?.reservations_paused),
    reservationsPauseMessage:
      typeof row?.reservations_pause_message === "string" &&
      row.reservations_pause_message.trim()
        ? row.reservations_pause_message.trim()
        : DEFAULT_RESERVATIONS_PAUSE_MESSAGE,
    updatedAt: row?.updated_at ? String(row.updated_at) : new Date().toISOString(),
  };
}

export async function fetchStoreControls(
  supabase: ReturnType<typeof getServiceSupabase>,
): Promise<StoreControls> {
  try {
    const { data } = await supabase
      .from("store_controls")
      .select("*")
      .eq("id", "default")
      .maybeSingle();
    return mapStoreControlsRow(data as Record<string, unknown> | null);
  } catch {
    return mapStoreControlsRow(null);
  }
}

export function isValidReceiptPath(raw?: unknown): raw is string {
  if (typeof raw !== "string") return false;
  return /^receipts\/(pickup|reservation)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/i.test(
    raw.trim(),
  );
}

export function detectValidReceiptImage(
  bytes: Uint8Array,
  declaredMime: string,
): { ext: "jpg" | "png" | "webp"; contentType: "image/jpeg" | "image/png" | "image/webp" } | null {
  if (bytes.length < 32 || bytes.length > 3 * 1024 * 1024) return null;
  const mime = declaredMime.trim().toLowerCase();

  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (isJpeg && (mime === "image/jpeg" || mime === "image/jpg")) {
    return { ext: "jpg", contentType: "image/jpeg" };
  }

  const isPng =
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a;
  if (isPng && mime === "image/png") {
    return { ext: "png", contentType: "image/png" };
  }

  const isWebp =
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50;
  if (isWebp && mime === "image/webp") {
    return { ext: "webp", contentType: "image/webp" };
  }

  return null;
}

export async function signReceiptUrlsMap(
  supabase: ReturnType<typeof getServiceSupabase>,
  paths: Array<string | undefined | null>,
  expiresInSeconds = 600,
): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  const uniquePaths = Array.from(
    new Set(
      paths
        .map((p) => (typeof p === "string" ? p.trim() : ""))
        .filter((p) => isValidReceiptPath(p)),
    ),
  );
  if (uniquePaths.length === 0) return result;

  try {
    const { data, error } = await supabase.storage
      .from(PAYMENT_RECEIPTS_BUCKET)
      .createSignedUrls(uniquePaths, expiresInSeconds);
    if (!error && Array.isArray(data)) {
      for (const item of data) {
        if (item?.path && item?.signedUrl) {
          result.set(item.path, item.signedUrl);
        }
      }
    }
  } catch (err) {
    console.error("Failed to sign receipt URLs:", err);
  }
  return result;
}

export async function broadcastRealtimeEvent(
  eventName: "order-updated" | "reservation-updated" | "store-updated",
  payload: Record<string, unknown>,
): Promise<void> {
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return;

  try {
    await fetch(`${url.replace(/\/+$/, "")}/realtime/v1/api/broadcast`, {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messages: [
          {
            topic: "piyo-live-events",
            event: eventName,
            payload: { ...payload, ts: Date.now() },
          },
        ],
      }),
    });
  } catch (err) {
    console.error("Realtime broadcast failed:", err);
  }
}

export function mapOrderRow(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    orderNumber: Number(row.order_number),
    orderType: String(row.order_type) as OrderMode,
    tableNumber: row.table_number ? String(row.table_number) : null,
    customer: String(row.customer || ""),
    phone: row.phone ? String(row.phone) : undefined,
    scheduledFor: row.scheduled_for ? String(row.scheduled_for) : "ASAP (Fastest)",
    items: Array.isArray(row.items) ? row.items : [],
    subtotal: Number(row.subtotal || 0),
    discountAmount: Number(row.discount_amount || 0),
    promoCode: row.promo_code ? String(row.promo_code) : undefined,
    total: Number(row.total || 0),
    paymentProvider: String(row.payment_provider || "paymongo") as PaymentProvider,
    paymentStatus: String(row.payment_status || "unpaid") as PaymentStatus,
    paymentMethod: row.payment_method ? String(row.payment_method) : undefined,
    paymentRef: row.payment_ref ? String(row.payment_ref) : undefined,
    paymentReceiptPath: row.payment_receipt_path
      ? String(row.payment_receipt_path)
      : undefined,
    hasPaymentReceipt: Boolean(row.payment_receipt_path),
    paymongoCheckoutId: row.paymongo_checkout_id
      ? String(row.paymongo_checkout_id)
      : undefined,
    paymongoPaymentId: row.paymongo_payment_id
      ? String(row.paymongo_payment_id)
      : undefined,
    paidAt: row.paid_at ? String(row.paid_at) : undefined,
    status: String(row.status) as OrderStatus,
    smsNotifiedStatus: row.sms_notified_status
      ? (String(row.sms_notified_status) as OrderStatus)
      : undefined,
    smsNotifiedAt: row.sms_notified_at ? String(row.sms_notified_at) : undefined,
    smsNotifiedVia: row.sms_notified_via
      ? (String(row.sms_notified_via) as "Auto" | "SMS")
      : undefined,
    notes: String(row.notes || ""),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function maskOrderForPublic(order: ReturnType<typeof mapOrderRow>) {
  return {
    ...order,
    phone: maskPhone(order.phone),
    paymentReceiptPath: undefined,
  };
}

export function mapReservationRow(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    bookingNumber: Number(row.booking_number),
    bookingCode: String(row.booking_code),
    guestName: String(row.guest_name),
    phone: String(row.phone),
    email: row.email ? String(row.email) : undefined,
    visitDate: String(row.visit_date),
    timeSlot: String(row.time_slot),
    partySize: String(row.party_size),
    occasion: String(row.occasion || "General Dining"),
    notes: String(row.notes || ""),
    preorderItems: Array.isArray(row.preorder_items) ? row.preorder_items : [],
    preorderTotal: Number(row.preorder_total || 0),
    downpaymentAmount: Number(row.downpayment_amount || 0),
    remainingBalance: Number(row.remaining_balance || 0),
    paymentProvider: String(row.payment_provider || "manual_ref") as "manual_ref" | "paymongo",
    paymentStatus: String(row.payment_status || "unpaid") as PaymentStatus,
    paymentMethod: row.payment_method ? String(row.payment_method) : undefined,
    paymentRef: row.payment_ref ? String(row.payment_ref) : undefined,
    paymentReceiptPath: row.payment_receipt_path
      ? String(row.payment_receipt_path)
      : undefined,
    hasPaymentReceipt: Boolean(row.payment_receipt_path),
    downpaymentPaidAt: row.downpayment_paid_at ? String(row.downpayment_paid_at) : undefined,
    assignedTable: row.assigned_table ? String(row.assigned_table) : undefined,
    notifiedAt: row.notified_at ? String(row.notified_at) : undefined,
    notifiedVia: row.notified_via ? String(row.notified_via) : undefined,
    status: String(row.status) as ReservationStatus,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function maskReservationForPublic(
  res: ReturnType<typeof mapReservationRow>,
) {
  return {
    ...res,
    phone: maskPhone(res.phone) || "•••",
    email: maskEmail(res.email),
    paymentReceiptPath: undefined,
  };
}

export function buildCustomerOrderSms(
  order: ReturnType<typeof mapOrderRow>,
  status: OrderStatus,
): string {
  const num = `#${String(order.orderNumber).padStart(4, "0")}`;
  const firstName = (order.customer || "Guest").trim().split(/\s+/)[0];
  const siteUrl = (
    Deno.env.get("PUBLIC_SITE_URL")?.trim() ||
    "https://piyo-grill.pages.dev"
  ).replace(/\/+$/, "");
  const trackUrl = siteUrl ? `${siteUrl}/?order=${encodeURIComponent(order.id)}` : "";
  const isDineIn = order.orderType === "Dine-In";

  switch (status) {
    case "new":
      return `PIYO Grill: Salamat ${firstName}! Payment confirmed for Order ${num} (PHP ${order.total.toLocaleString("en-US")}). Sent to our Tagaytay kitchen!${trackUrl ? ` Track: ${trackUrl}` : ""}`;
    case "accepted":
      return `PIYO Grill: Hi ${firstName}, Order ${num} is confirmed & queued at our Km. 64 kitchen!${trackUrl ? ` Track: ${trackUrl}` : ""}`;
    case "preparing":
      return `PIYO Grill: Order ${num} is now on the charcoal grill & simmering fresh at Km. 64!`;
    case "ready":
      return isDineIn
        ? `PIYO Grill: Your Dine-In Order ${num} is ready and coming out to your table!`
        : `PIYO Grill: Hi ${firstName}, your Pick-up Order ${num} is freshly packed & ready at our Km. 64 Tagaytay counter!`;
    case "completed":
      return `PIYO Grill: Order ${num} completed. Salamat po for dining with PIYO Grill Tagaytay!`;
    case "cancelled":
      return `PIYO Grill: Order ${num} was cancelled. For help, call/text 0939 637 4163.`;
    default:
      return `PIYO Grill: Update on Order ${num}.`;
  }
}

export async function sendSemaphoreSms(
  rawPhone: string | undefined | null,
  message: string,
): Promise<{ sent: boolean; reason?: string }> {
  const apiKey = Deno.env.get("SEMAPHORE_API_KEY");
  if (!apiKey) return { sent: false, reason: "SEMAPHORE_API_KEY not configured" };

  const phNumber = normalizePhMobile(rawPhone);
  if (!phNumber) return { sent: false, reason: "Invalid PH mobile number" };

  const form = new URLSearchParams();
  form.set("apikey", apiKey);
  form.set("number", phNumber);
  form.set("message", message);
  const sender = Deno.env.get("SEMAPHORE_SENDER_NAME")?.trim();
  if (sender) form.set("sendername", sender);

  try {
    const res = await fetch("https://api.semaphore.co/api/v4/messages", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form.toString(),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      console.error("Semaphore SMS failed:", res.status, text.slice(0, 200));
      return { sent: false, reason: `Semaphore HTTP ${res.status}` };
    }
    return { sent: true };
  } catch (err) {
    console.error("Semaphore SMS network error:", err);
    return { sent: false, reason: "Network error reaching Semaphore" };
  }
}
