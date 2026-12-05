interface Env {
  DB: D1Database;
  ALLOWED_ORIGINS?: string;
  PUBLIC_SITE_URL?: string;
  KITCHEN_PIN?: string;
  SEMAPHORE_API_KEY?: string;
  SEMAPHORE_SENDER_NAME?: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
}

type OrderStatus =
  | "new"
  | "accepted"
  | "preparing"
  | "ready"
  | "out_for_delivery"
  | "completed"
  | "cancelled";

type OrderItem = {
  name: string;
  qty: number;
  price: number;
  meta?: string;
};

type OrderRow = {
  id: string;
  order_number: number;
  order_type: string;
  table_number: string | null;
  customer: string;
  phone: string | null;
  delivery_zone_id: string | null;
  delivery_zone: string | null;
  delivery_address: string | null;
  delivery_landmark: string | null;
  delivery_lat: number | null;
  delivery_lng: number | null;
  delivery_eta: string | null;
  delivery_fee: number;
  discount_amount: number;
  promo_code: string | null;
  total: number;
  payment_method: string | null;
  payment_ref: string | null;
  scheduled_for: string | null;
  rider_name: string | null;
  rider_phone: string | null;
  rider_lat: number | null;
  rider_lng: number | null;
  rider_progress: number;
  rider_checkpoint: string | null;
  dispatched_at: string | null;
  sms_notified_status: string | null;
  sms_notified_at: string | null;
  sms_notified_via: string | null;
  notes: string;
  items_json: string;
  subtotal: number;
  status: OrderStatus;
  created_at: string;
  updated_at: string;
};

const VALID_STATUSES = new Set<OrderStatus>([
  "new",
  "accepted",
  "preparing",
  "ready",
  "out_for_delivery",
  "completed",
  "cancelled",
]);

const VALID_MODES = new Set(["Delivery", "Pickup", "Dine-In", "Takeout"]);

const AUTO_SMS_STATUSES = new Set<OrderStatus>([
  "new",
  "accepted",
  "ready",
  "out_for_delivery",
  "completed",
  "cancelled",
]);

function corsHeaders(request: Request, env: Env): HeadersInit {
  const origin = request.headers.get("Origin") || "";
  const allowed = (env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const allowOrigin =
    allowed.length === 0 || allowed.includes(origin) ? origin || "*" : allowed[0];

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, POST, PATCH, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Kitchen-Pin",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function jsonResponse(
  body: unknown,
  status: number,
  request: Request,
  env: Env,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...corsHeaders(request, env),
    },
  });
}

async function verifyKitchenPin(request: Request, env: Env): Promise<boolean> {
  const expected = env.KITCHEN_PIN;
  if (!expected) return false;
  const provided = request.headers.get("X-Kitchen-Pin") || "";

  const enc = new TextEncoder();
  const [aHash, bHash] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(provided)),
    crypto.subtle.digest("SHA-256", enc.encode(expected)),
  ]);

  return crypto.subtle.timingSafeEqual(aHash, bHash);
}

/** Normalizes Philippine mobile inputs (+639..., 639..., 09..., 9...) into 11-digit 09XXXXXXXXX. */
function normalizePhMobile(raw?: string | null): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("09")) return digits;
  if (digits.length === 12 && digits.startsWith("639")) return `0${digits.slice(2)}`;
  if (digits.length === 10 && digits.startsWith("9")) return `0${digits}`;
  return null;
}

function mapRow(row: OrderRow) {
  let items: OrderItem[] = [];
  try {
    items = JSON.parse(row.items_json) as OrderItem[];
  } catch {
    items = [];
  }
  const grandTotal =
    row.total > 0
      ? row.total
      : Math.max(0, row.subtotal - (row.discount_amount || 0) + (row.delivery_fee || 0));

  return {
    id: row.id,
    orderNumber: row.order_number,
    orderType: row.order_type,
    tableNumber: row.table_number,
    customer: row.customer,
    phone: row.phone || undefined,
    deliveryZoneId: row.delivery_zone_id || undefined,
    deliveryZone: row.delivery_zone || undefined,
    deliveryAddress: row.delivery_address || undefined,
    deliveryLandmark: row.delivery_landmark || undefined,
    deliveryLat: typeof row.delivery_lat === "number" ? row.delivery_lat : undefined,
    deliveryLng: typeof row.delivery_lng === "number" ? row.delivery_lng : undefined,
    deliveryEta: row.delivery_eta || undefined,
    deliveryFee: row.delivery_fee || 0,
    discountAmount: row.discount_amount || 0,
    promoCode: row.promo_code || undefined,
    total: grandTotal,
    paymentMethod: row.payment_method || undefined,
    paymentRef: row.payment_ref || undefined,
    scheduledFor: row.scheduled_for || undefined,
    riderName: row.rider_name || undefined,
    riderPhone: row.rider_phone || undefined,
    riderLat: typeof row.rider_lat === "number" ? row.rider_lat : undefined,
    riderLng: typeof row.rider_lng === "number" ? row.rider_lng : undefined,
    riderProgress: row.rider_progress || 0,
    riderCheckpoint: row.rider_checkpoint || undefined,
    dispatchedAt: row.dispatched_at || undefined,
    smsNotifiedStatus: row.sms_notified_status || undefined,
    smsNotifiedAt: row.sms_notified_at || undefined,
    smsNotifiedVia: row.sms_notified_via || undefined,
    notes: row.notes,
    items,
    subtotal: row.subtotal,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function buildCustomerSmsMessage(
  order: ReturnType<typeof mapRow>,
  status: OrderStatus,
  siteUrl?: string,
): string {
  const num = `#${String(order.orderNumber).padStart(4, "0")}`;
  const firstName = (order.customer || "Guest").trim().split(/\s+/)[0];
  const isDelivery = order.orderType === "Delivery";
  const trackUrl = siteUrl
    ? `${siteUrl.replace(/\/+$/, "")}/?order=${encodeURIComponent(order.id)}`
    : "";

  switch (status) {
    case "new":
      return `PIYO Grill: Salamat ${firstName}! We received Order ${num} (PHP ${order.total.toLocaleString("en-US")}). Verifying payment now.${trackUrl ? ` Track: ${trackUrl}` : ""}`;
    case "accepted":
      return `PIYO Grill: Hi ${firstName}, Order ${num} is confirmed! Our Tagaytay kitchen is preparing your food fresh.${trackUrl ? ` Track: ${trackUrl}` : ""}`;
    case "preparing":
      return `PIYO Grill: Order ${num} is now on the charcoal grill & simmering fresh at Km. 64!`;
    case "ready":
      return isDelivery
        ? `PIYO Grill: Order ${num} is freshly packed! Assigning your PIYO rider now.`
        : `PIYO Grill: Hi ${firstName}, Pick-up Order ${num} is packed & ready at our Km. 64 Tagaytay counter!`;
    case "out_for_delivery": {
      const rider = order.riderName || "Your PIYO Rider";
      const riderContact = order.riderPhone ? ` (${order.riderPhone})` : "";
      return `PIYO Grill: ${rider}${riderContact} is on the way with Order ${num}!${trackUrl ? ` Live map: ${trackUrl}` : ""}`;
    }
    case "completed":
      return isDelivery
        ? `PIYO Grill: Order ${num} has been delivered! Salamat po & enjoy your meal!`
        : `PIYO Grill: Order ${num} completed. Salamat po for dining with us!`;
    case "cancelled":
      return `PIYO Grill: Order ${num} was cancelled. For help, call/text 0939 637 4163.`;
    default:
      return `PIYO Grill: Update on Order ${num} (${status}).`;
  }
}

async function sendSemaphoreCustomerSms(
  env: Env,
  order: ReturnType<typeof mapRow>,
  status: OrderStatus,
): Promise<{ sent: boolean; reason?: string }> {
  if (!env.SEMAPHORE_API_KEY) {
    return { sent: false, reason: "SEMAPHORE_API_KEY not configured" };
  }
  const phNumber = normalizePhMobile(order.phone);
  if (!phNumber) {
    return { sent: false, reason: "Invalid or missing PH mobile number" };
  }

  const message = buildCustomerSmsMessage(order, status, env.PUBLIC_SITE_URL);
  const form = new URLSearchParams();
  form.set("apikey", env.SEMAPHORE_API_KEY);
  form.set("number", phNumber);
  form.set("message", message);
  if (env.SEMAPHORE_SENDER_NAME?.trim()) {
    form.set("sendername", env.SEMAPHORE_SENDER_NAME.trim());
  }

  try {
    const res = await fetch("https://api.semaphore.co/api/v4/messages", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form.toString(),
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      console.error(
        JSON.stringify({
          event: "customer_sms_failed",
          provider: "semaphore",
          status: res.status,
          orderId: order.id,
          orderStatus: status,
          detail: errBody.slice(0, 200),
        }),
      );
      return { sent: false, reason: `Semaphore HTTP ${res.status}` };
    }

    const now = new Date().toISOString();
    await env.DB.prepare(
      "UPDATE orders SET sms_notified_status = ?, sms_notified_at = ?, sms_notified_via = 'Auto' WHERE id = ?",
    )
      .bind(status, now, order.id)
      .run();

    console.log(
      JSON.stringify({
        event: "customer_sms_sent",
        provider: "semaphore",
        orderId: order.id,
        orderNumber: order.orderNumber,
        orderStatus: status,
      }),
    );
    return { sent: true };
  } catch (err) {
    console.error(
      JSON.stringify({
        event: "customer_sms_error",
        provider: "semaphore",
        orderId: order.id,
        error: err instanceof Error ? err.message : String(err),
      }),
    );
    return { sent: false, reason: "Network error reaching Semaphore" };
  }
}

async function sendTelegramAlert(
  env: Env,
  order: ReturnType<typeof mapRow>,
): Promise<void> {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return;

  const lines = [
    `🔔 *NEW PIYO ORDER #${String(order.orderNumber).padStart(4, "0")}*`,
    `Mode: *${order.orderType}*${order.customer ? ` · ${order.customer}` : ""}${order.phone ? ` (${order.phone})` : ""}`,
    order.deliveryAddress ? `📍 ${order.deliveryAddress}` : "",
    "---",
    ...order.items.map(
      (i) =>
        `• ${i.qty}× ${i.name}${i.meta ? ` (${i.meta})` : ""} — ₱${(
          i.qty * i.price
        ).toLocaleString("en-US")}`,
    ),
    "---",
    order.deliveryFee > 0 ? `Delivery Fee: ₱${order.deliveryFee.toLocaleString("en-US")}` : "",
    `*Total: ₱${order.total.toLocaleString("en-US")}*${order.paymentMethod ? ` (${order.paymentMethod})` : ""}`,
    order.notes ? `📝 Note: ${order.notes}` : "",
  ].filter(Boolean);

  try {
    const res = await fetch(
      `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: env.TELEGRAM_CHAT_ID,
          text: lines.join("\n"),
          parse_mode: "Markdown",
        }),
      },
    );
    if (!res.ok) {
      console.error(
        JSON.stringify({
          event: "telegram_alert_failed",
          status: res.status,
          orderId: order.id,
        }),
      );
    }
  } catch (err) {
    console.error(
      JSON.stringify({
        event: "telegram_alert_error",
        orderId: order.id,
        error: err instanceof Error ? err.message : String(err),
      }),
    );
  }
}

export default {
  async fetch(
    request: Request,
    env: Env,
    ctx: ExecutionContext,
  ): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request, env) });
    }

    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\/+$/, "");

    // Health check (reports safe boolean whether Semaphore auto-SMS is configured)
    if (request.method === "GET" && pathname === "/api/health") {
      return jsonResponse(
        {
          ok: true,
          service: "piyo-kitchen-api",
          smsAutoEnabled: Boolean(env.SEMAPHORE_API_KEY),
        },
        200,
        request,
        env,
      );
    }

    // POST /api/orders — Customer submits a new order
    if (request.method === "POST" && pathname === "/api/orders") {
      const contentLength = Number(request.headers.get("content-length") || "0");
      if (contentLength > 64_000) {
        return jsonResponse({ error: "Payload too large" }, 413, request, env);
      }

      let body: {
        orderType?: string;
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
        paymentMethod?: string;
        paymentRef?: string;
        scheduledFor?: string;
        notes?: string;
        items?: OrderItem[];
        subtotal?: number;
      };
      try {
        body = (await request.json()) as typeof body;
      } catch {
        return jsonResponse({ error: "Invalid JSON" }, 400, request, env);
      }

      if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 60) {
        return jsonResponse({ error: "Order must include 1–60 items" }, 400, request, env);
      }

      const orderType = VALID_MODES.has(body.orderType || "")
        ? (body.orderType as string)
        : "Delivery";

      const sanitizedItems: OrderItem[] = body.items.map((it) => ({
        name: String(it.name || "").slice(0, 120),
        qty: Math.max(1, Math.min(99, Math.round(Number(it.qty) || 1))),
        price: Math.max(0, Math.round(Number(it.price) || 0)),
        meta: it.meta ? String(it.meta).slice(0, 160) : undefined,
      }));

      const subtotal = sanitizedItems.reduce((sum, i) => sum + i.qty * i.price, 0);
      const deliveryFee =
        orderType === "Delivery"
          ? Math.max(0, Math.min(5000, Math.round(Number(body.deliveryFee) || 0)))
          : 0;
      const discountAmount = Math.max(
        0,
        Math.min(subtotal, Math.round(Number(body.discountAmount) || 0)),
      );
      const total = Math.max(0, subtotal - discountAmount + deliveryFee);

      const id = crypto.randomUUID();
      const now = new Date().toISOString();

      const counterResult = await env.DB.prepare(
        "UPDATE order_counter SET last_number = last_number + 1 WHERE id = 1 RETURNING last_number",
      ).first<{ last_number: number }>();

      const orderNumber = counterResult?.last_number ?? 427;
      const tableNumber = body.tableNumber ? String(body.tableNumber).slice(0, 24) : null;
      const customer = String(body.customer || "").slice(0, 80);
      const phone = body.phone ? String(body.phone).trim().slice(0, 24) : null;
      const deliveryZoneId = body.deliveryZoneId ? String(body.deliveryZoneId).slice(0, 48) : null;
      const deliveryZone = body.deliveryZone ? String(body.deliveryZone).slice(0, 120) : null;
      const deliveryAddress = body.deliveryAddress ? String(body.deliveryAddress).slice(0, 240) : null;
      const deliveryLandmark = body.deliveryLandmark ? String(body.deliveryLandmark).slice(0, 160) : null;
      const deliveryLat =
        typeof body.deliveryLat === "number" && Number.isFinite(body.deliveryLat)
          ? body.deliveryLat
          : null;
      const deliveryLng =
        typeof body.deliveryLng === "number" && Number.isFinite(body.deliveryLng)
          ? body.deliveryLng
          : null;
      const deliveryEta = body.deliveryEta ? String(body.deliveryEta).slice(0, 48) : null;
      const promoCode = body.promoCode ? String(body.promoCode).slice(0, 24) : null;
      const paymentMethod = body.paymentMethod ? String(body.paymentMethod).slice(0, 32) : "GCash";
      const paymentRef = body.paymentRef ? String(body.paymentRef).slice(0, 64) : null;
      const scheduledFor = body.scheduledFor ? String(body.scheduledFor).slice(0, 48) : null;
      const notes = String(body.notes || "").slice(0, 320);

      await env.DB.prepare(
        `INSERT INTO orders (
          id, order_number, order_type, table_number, customer, phone,
          delivery_zone_id, delivery_zone, delivery_address, delivery_landmark,
          delivery_lat, delivery_lng, delivery_eta, delivery_fee, discount_amount,
          promo_code, total, payment_method, payment_ref, scheduled_for,
          rider_progress, notes, items_json, subtotal, status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, 'new', ?, ?)`,
      )
        .bind(
          id,
          orderNumber,
          orderType,
          tableNumber,
          customer,
          phone,
          deliveryZoneId,
          deliveryZone,
          deliveryAddress,
          deliveryLandmark,
          deliveryLat,
          deliveryLng,
          deliveryEta,
          deliveryFee,
          discountAmount,
          promoCode,
          total,
          paymentMethod,
          paymentRef,
          scheduledFor,
          notes,
          JSON.stringify(sanitizedItems),
          subtotal,
          now,
          now,
        )
        .run();

      const row = await env.DB.prepare("SELECT * FROM orders WHERE id = ?")
        .bind(id)
        .first<OrderRow>();
      if (!row) {
        return jsonResponse({ error: "Failed to create order" }, 500, request, env);
      }

      const created = mapRow(row);
      console.log(
        JSON.stringify({
          event: "order_created",
          orderId: id,
          orderNumber,
          orderType,
          subtotal,
          deliveryFee,
          total,
        }),
      );

      ctx.waitUntil(sendTelegramAlert(env, created));
      if (phone) {
        ctx.waitUntil(sendSemaphoreCustomerSms(env, created, "new"));
      }

      return jsonResponse({ order: created }, 201, request, env);
    }

    // POST /api/orders/:id/sms — Staff manual trigger to send/resend Automatic Semaphore SMS (PIN protected)
    const smsMatch = pathname.match(/^\/api\/orders\/([^/]+)\/sms$/);
    if (request.method === "POST" && smsMatch) {
      if (!(await verifyKitchenPin(request, env))) {
        return jsonResponse({ error: "Unauthorized" }, 401, request, env);
      }

      const id = decodeURIComponent(smsMatch[1]);
      const row = await env.DB.prepare("SELECT * FROM orders WHERE id = ?")
        .bind(id)
        .first<OrderRow>();
      if (!row) {
        return jsonResponse({ error: "Order not found" }, 404, request, env);
      }

      let body: { status?: OrderStatus } = {};
      try {
        body = (await request.json()) as { status?: OrderStatus };
      } catch {
        // Optional body
      }
      const targetStatus =
        body.status && VALID_STATUSES.has(body.status) ? body.status : row.status;
      const mapped = mapRow(row);
      const result = await sendSemaphoreCustomerSms(env, mapped, targetStatus);
      return jsonResponse(
        {
          ok: result.sent,
          reason: result.reason,
          smsAutoEnabled: Boolean(env.SEMAPHORE_API_KEY),
        },
        result.sent ? 200 : 400,
        request,
        env,
      );
    }

    // GET /api/orders/:id — Public live status & rider GPS check for a specific customer receipt
    const orderMatch = pathname.match(/^\/api\/orders\/([^/]+)$/);
    if (request.method === "GET" && orderMatch) {
      const id = decodeURIComponent(orderMatch[1]);
      const row = await env.DB.prepare("SELECT * FROM orders WHERE id = ?")
        .bind(id)
        .first<OrderRow>();
      if (!row) {
        return jsonResponse({ error: "Order not found" }, 404, request, env);
      }
      return jsonResponse({ order: mapRow(row) }, 200, request, env);
    }

    // GET /api/orders — Staff Kitchen & Rider Dashboard queue (PIN protected)
    if (request.method === "GET" && pathname === "/api/orders") {
      if (!(await verifyKitchenPin(request, env))) {
        return jsonResponse({ error: "Unauthorized" }, 401, request, env);
      }
      const { results } = await env.DB.prepare(
        "SELECT * FROM orders ORDER BY created_at DESC LIMIT 100",
      ).all<OrderRow>();
      return jsonResponse({ orders: results.map(mapRow) }, 200, request, env);
    }

    // PATCH /api/orders/:id — Staff Kitchen status transition & live Rider GPS broadcast (PIN protected)
    if (request.method === "PATCH" && orderMatch) {
      if (!(await verifyKitchenPin(request, env))) {
        return jsonResponse({ error: "Unauthorized" }, 401, request, env);
      }

      const id = decodeURIComponent(orderMatch[1]);
      const existing = await env.DB.prepare("SELECT * FROM orders WHERE id = ?")
        .bind(id)
        .first<OrderRow>();
      if (!existing) {
        return jsonResponse({ error: "Order not found" }, 404, request, env);
      }

      let body: {
        status?: OrderStatus;
        riderName?: string;
        riderPhone?: string;
        riderLat?: number;
        riderLng?: number;
        riderProgress?: number;
        riderCheckpoint?: string;
        smsNotifiedStatus?: OrderStatus;
        smsNotifiedVia?: string;
      };
      try {
        body = (await request.json()) as typeof body;
      } catch {
        return jsonResponse({ error: "Invalid JSON" }, 400, request, env);
      }

      const nextStatus = body.status || existing.status;
      if (!VALID_STATUSES.has(nextStatus)) {
        return jsonResponse({ error: "Invalid status" }, 400, request, env);
      }

      const now = new Date().toISOString();
      const nextRiderName = body.riderName
        ? String(body.riderName).slice(0, 80)
        : existing.rider_name;
      const nextRiderPhone = body.riderPhone
        ? String(body.riderPhone).slice(0, 24)
        : existing.rider_phone;
      const nextRiderLat =
        typeof body.riderLat === "number" && Number.isFinite(body.riderLat)
          ? body.riderLat
          : existing.rider_lat;
      const nextRiderLng =
        typeof body.riderLng === "number" && Number.isFinite(body.riderLng)
          ? body.riderLng
          : existing.rider_lng;
      const nextRiderProgress =
        typeof body.riderProgress === "number" && Number.isFinite(body.riderProgress)
          ? Math.max(0, Math.min(100, Math.round(body.riderProgress)))
          : nextStatus === "completed"
            ? 100
            : nextStatus === "out_for_delivery"
              ? Math.max(15, existing.rider_progress || 15)
              : existing.rider_progress;
      const nextCheckpoint = body.riderCheckpoint
        ? String(body.riderCheckpoint).slice(0, 120)
        : existing.rider_checkpoint;
      const nextDispatchedAt =
        nextStatus === "out_for_delivery" && !existing.dispatched_at
          ? now
          : existing.dispatched_at;
      const nextSmsStatus = body.smsNotifiedStatus
        ? String(body.smsNotifiedStatus).slice(0, 32)
        : existing.sms_notified_status;
      const nextSmsVia = body.smsNotifiedVia
        ? String(body.smsNotifiedVia).slice(0, 16)
        : existing.sms_notified_via;
      const nextSmsAt = body.smsNotifiedStatus ? now : existing.sms_notified_at;

      await env.DB.prepare(
        `UPDATE orders SET
          status = ?,
          rider_name = ?,
          rider_phone = ?,
          rider_lat = ?,
          rider_lng = ?,
          rider_progress = ?,
          rider_checkpoint = ?,
          dispatched_at = ?,
          sms_notified_status = ?,
          sms_notified_at = ?,
          sms_notified_via = ?,
          updated_at = ?
        WHERE id = ?`,
      )
        .bind(
          nextStatus,
          nextRiderName,
          nextRiderPhone,
          nextRiderLat,
          nextRiderLng,
          nextRiderProgress,
          nextCheckpoint,
          nextDispatchedAt,
          nextSmsStatus,
          nextSmsAt,
          nextSmsVia,
          now,
          id,
        )
        .run();

      const updatedRow = await env.DB.prepare("SELECT * FROM orders WHERE id = ?")
        .bind(id)
        .first<OrderRow>();
      if (!updatedRow) {
        return jsonResponse({ error: "Order not found" }, 404, request, env);
      }

      const updatedOrder = mapRow(updatedRow);
      const statusChanged = existing.status !== nextStatus;

      console.log(
        JSON.stringify({
          event: statusChanged ? "order_status_updated" : "order_gps_updated",
          orderId: id,
          status: nextStatus,
        }),
      );

      // Only trigger Automatic Semaphore SMS when the order status genuinely changes (never on repeated GPS pings!)
      if (statusChanged && AUTO_SMS_STATUSES.has(nextStatus) && updatedOrder.phone) {
        ctx.waitUntil(sendSemaphoreCustomerSms(env, updatedOrder, nextStatus));
      }

      return jsonResponse({ order: updatedOrder }, 200, request, env);
    }

    return jsonResponse({ error: "Not found" }, 404, request, env);
  },
} satisfies ExportedHandler<Env>;
