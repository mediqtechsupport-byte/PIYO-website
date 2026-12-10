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

export function getCorsHeaders(request: Request): HeadersInit {
  const origin = request.headers.get("Origin") || "";
  const allowed = (Deno.env.get("ALLOWED_ORIGINS") || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const allowOrigin =
    allowed.length === 0 || allowed.includes(origin)
      ? origin || "*"
      : allowed[0];

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, POST, PATCH, OPTIONS",
    "Access-Control-Allow-Headers":
      "Content-Type, Authorization, apikey, X-Kitchen-Pin, X-Payment-Webhook-Secret",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

export function jsonResponse(
  body: unknown,
  status: number,
  request: Request,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...getCorsHeaders(request),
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

function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export async function verifyKitchenPin(request: Request): Promise<boolean> {
  const expected = Deno.env.get("KITCHEN_PIN")?.trim() || "2025";
  const provided = request.headers.get("X-Kitchen-Pin") || "";

  const enc = new TextEncoder();
  const [aBuf, bBuf] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(provided)),
    crypto.subtle.digest("SHA-256", enc.encode(expected)),
  ]);
  return timingSafeEqualBytes(new Uint8Array(aBuf), new Uint8Array(bBuf));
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

/** Normalizes Philippine mobile inputs (+639..., 639..., 09..., 9...) into 11-digit 09XXXXXXXXX. */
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

/**
 * Verifies PayMongo's `Paymongo-Signature` header (`t=<ts>,te=<hex>,li=<hex>`)
 * using HMAC-SHA256 over `${t}.${rawBody}` with constant-time comparison.
 */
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

/** Broadcasts a zero-PII wake-up signal over Supabase Realtime REST so Kitchen & customer UIs update in <150ms. */
export async function broadcastRealtimeEvent(
  eventName: "order-updated" | "reservation-updated",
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
    assignedTable: row.assigned_table ? String(row.assigned_table) : undefined,
    notifiedAt: row.notified_at ? String(row.notified_at) : undefined,
    notifiedVia: row.notified_via ? String(row.notified_via) : undefined,
    status: String(row.status) as ReservationStatus,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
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
    "https://mediqtechsupport-byte.github.io/PIYO-website"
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
