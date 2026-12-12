import {
  AUTO_SMS_ORDER_STATUSES,
  broadcastRealtimeEvent,
  buildCustomerOrderSms,
  consumeRateLimit,
  DEFAULT_PICKUP_PAUSE_MESSAGE,
  DEFAULT_RESERVATIONS_PAUSE_MESSAGE,
  detectValidReceiptImage,
  fetchStoreControls,
  FIXED_TABLE_COUNT,
  FIXED_TABLE_NUMBERS,
  getClientIp,
  getCorsHeaders,
  getServiceSupabase,
  isBotTrapTriggered,
  isLowEntropyJunkRef,
  isPaymentRefActiveInTable,
  isValidReceiptPath,
  jsonResponse,
  mapOrderRow,
  mapReservationRow,
  mapStoreControlsRow,
  maskOrderForPublic,
  maskReservationForPublic,
  normalizePaymentRefKey,
  normalizePhMobile,
  PAYMENT_RECEIPTS_BUCKET,
  sendSemaphoreSms,
  signFixedTableNumber,
  signReceiptUrlsMap,
  VALID_ORDER_STATUSES,
  VALID_RESERVATION_STATUSES,
  verifyFixedTableSignature,
  verifyKitchenPin,
  verifyKitchenPinWithLockout,
  verifyPaymentWebhookSecret,
  type OrderStatus,
  type ReservationStatus,
} from "../_shared/piyo.ts";
import {
  resolveAuthoritativeItem,
  VALID_DISH_IDS,
  type IncomingOrderItem,
} from "../_shared/menuCatalog.ts";

async function syncPendingPaymongoOrder(
  row: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  if (
    row.payment_provider !== "paymongo" ||
    row.payment_status === "paid" ||
    !row.paymongo_checkout_id
  ) {
    return row;
  }

  const secret = Deno.env.get("PAYMONGO_SECRET_KEY")?.trim();
  if (!secret) return row;

  try {
    const res = await fetch(
      `https://api.paymongo.com/v1/checkout_sessions/${encodeURIComponent(
        String(row.paymongo_checkout_id),
      )}`,
      {
        headers: {
          Authorization: `Basic ${btoa(`${secret}:`)}`,
          Accept: "application/json",
        },
      },
    );
    if (!res.ok) return row;
    const json = await res.json();
    const attrs = json?.data?.attributes || {};
    const payments = Array.isArray(attrs.payments) ? attrs.payments : [];
    const paidPayment = payments.find(
      (p: Record<string, unknown>) =>
        (p.attributes as Record<string, unknown> | undefined)?.status === "paid",
    );

    if (!paidPayment && attrs.payment_intent?.attributes?.status !== "succeeded") {
      return row;
    }

    const paymentId = paidPayment?.id
      ? String(paidPayment.id)
      : String(row.paymongo_checkout_id);
    const paidMethod = String(
      paidPayment?.attributes?.source?.type || attrs.payment_method_used || "paymongo",
    ).toLowerCase();

    const supabase = getServiceSupabase();
    const nowIso = new Date().toISOString();
    const nextStatus = row.status === "pending_payment" ? "new" : String(row.status);
    const { data: updated } = await supabase
      .from("orders")
      .update({
        payment_status: "paid",
        payment_method: paidMethod,
        paymongo_payment_id: paymentId,
        payment_ref: paymentId,
        paid_at: row.paid_at || nowIso,
        status: nextStatus,
      })
      .eq("id", String(row.id))
      .select("*")
      .single();

    if (updated) {
      const mapped = mapOrderRow(updated);
      await broadcastRealtimeEvent("order-updated", {
        orderId: mapped.id,
        orderNumber: mapped.orderNumber,
        status: mapped.status,
        paymentStatus: mapped.paymentStatus,
      });
      if (mapped.phone && mapped.smsNotifiedStatus !== "new") {
        const smsRes = await sendSemaphoreSms(
          mapped.phone,
          buildCustomerOrderSms(mapped, "new"),
        );
        if (smsRes.sent) {
          await supabase
            .from("orders")
            .update({
              sms_notified_status: "new",
              sms_notified_at: new Date().toISOString(),
              sms_notified_via: "Auto",
            })
            .eq("id", mapped.id);
        }
      }
      return updated;
    }
  } catch (err) {
    console.error("PayMongo live verify error:", err);
  }
  return row;
}

function extractRoutePath(pathname: string): string {
  const idx = pathname.indexOf("/kitchen-api");
  const sub = idx >= 0 ? pathname.slice(idx + "/kitchen-api".length) : pathname;
  return sub.replace(/\/+$/, "") || "/";
}

async function requireStaffPin(
  request: Request,
  supabase: ReturnType<typeof getServiceSupabase>,
): Promise<Response | null> {
  const auth = await verifyKitchenPinWithLockout(request, supabase);
  if (auth.ok) return null;
  if (auth.locked) {
    const mins = Math.max(1, Math.ceil((auth.retryAfterSeconds || 900) / 60));
    return jsonResponse(
      {
        error: `Too many wrong PIN attempts. Locked for ${mins} minute(s).`,
        locked: true,
        retryAfterSeconds: auth.retryAfterSeconds || 900,
      },
      429,
      request,
      { "Retry-After": String(auth.retryAfterSeconds || 900) },
    );
  }
  return jsonResponse(
    {
      error: "Unauthorized",
      remainingAttempts: auth.remainingAttempts,
    },
    401,
    request,
  );
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: getCorsHeaders(request) });
  }

  const url = new URL(request.url);
  const route = extractRoutePath(url.pathname);
  const supabase = getServiceSupabase();

  // 1. GET /health — Safe public capability discovery
  if (request.method === "GET" && (route === "/health" || route === "/")) {
    const pmKey = Deno.env.get("PAYMONGO_SECRET_KEY")?.trim() || "";
    return jsonResponse(
      {
        ok: true,
        service: "piyo-supabase-kitchen",
        paymongoEnabled: Boolean(pmKey),
        paymongoMode: pmKey.startsWith("sk_live_") ? "live" : pmKey ? "test" : "off",
        smsAutoEnabled: Boolean(Deno.env.get("SEMAPHORE_API_KEY")?.trim()),
        fixedTableCount: FIXED_TABLE_COUNT,
        hardened: true,
      },
      200,
      request,
    );
  }

  // 1s. GET /store-state — Public live operational status (Sold Out dishes + Rush-Hour Pause flags; zero PII)
  if (request.method === "GET" && route === "/store-state") {
    const store = await fetchStoreControls(supabase);
    return jsonResponse({ store }, 200, request);
  }

  // 1s-staff. PATCH /store-state — Staff 1-tap Sold Out & Rush-Hour Pause switches (PIN protected + lockout)
  if (request.method === "PATCH" && route === "/store-state") {
    const denied = await requireStaffPin(request, supabase);
    if (denied) return denied;

    let body: {
      soldOutDishIds?: unknown;
      pickupPaused?: unknown;
      pickupPauseMessage?: unknown;
      reservationsPaused?: unknown;
      reservationsPauseMessage?: unknown;
    };
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: "Invalid JSON" }, 400, request);
    }

    const patch: Record<string, unknown> = {};
    if (Array.isArray(body.soldOutDishIds)) {
      const cleanedIds = Array.from(
        new Set(
          body.soldOutDishIds
            .map((id) => String(id || "").trim())
            .filter((id) => VALID_DISH_IDS.has(id)),
        ),
      );
      patch.sold_out_dish_ids = cleanedIds;
    }
    if (typeof body.pickupPaused === "boolean") {
      patch.pickup_paused = body.pickupPaused;
    }
    if (typeof body.pickupPauseMessage === "string") {
      const cleaned = body.pickupPauseMessage.trim().slice(0, 260);
      patch.pickup_pause_message = cleaned || DEFAULT_PICKUP_PAUSE_MESSAGE;
    }
    if (typeof body.reservationsPaused === "boolean") {
      patch.reservations_paused = body.reservationsPaused;
    }
    if (typeof body.reservationsPauseMessage === "string") {
      const cleaned = body.reservationsPauseMessage.trim().slice(0, 260);
      patch.reservations_pause_message = cleaned || DEFAULT_RESERVATIONS_PAUSE_MESSAGE;
    }

    if (Object.keys(patch).length === 0) {
      const store = await fetchStoreControls(supabase);
      return jsonResponse({ store }, 200, request);
    }

    const { data: updated, error } = await supabase
      .from("store_controls")
      .upsert({ id: "default", ...patch }, { onConflict: "id" })
      .select("*")
      .single();

    if (error || !updated) {
      console.error("Failed to update store_controls:", error);
      return jsonResponse({ error: "Could not update store controls" }, 500, request);
    }

    const store = mapStoreControlsRow(updated as Record<string, unknown>);
    await broadcastRealtimeEvent("store-updated", {
      soldOutCount: store.soldOutDishIds.length,
      pickupPaused: store.pickupPaused,
      reservationsPaused: store.reservationsPaused,
    });
    return jsonResponse({ store }, 200, request);
  }

  // 1r. POST /receipts/upload — Customer optional payment receipt screenshot upload (strict private bucket + magic bytes check + rate-limited)
  if (request.method === "POST" && route === "/receipts/upload") {
    const ip = getClientIp(request);
    const rate = await consumeRateLimit(supabase, `receipt_upload:${ip}`, 10, 900);
    if (!rate.allowed) {
      return jsonResponse(
        {
          error: `Too many receipt uploads. Please wait ${Math.max(1, Math.ceil(rate.retryAfterSeconds / 60))} minute(s) or submit your Reference # directly.`,
        },
        429,
        request,
        { "Retry-After": String(rate.retryAfterSeconds) },
      );
    }

    let body: {
      kind?: string;
      mimeType?: string;
      base64Data?: string;
    };
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: "Invalid receipt upload payload." }, 400, request);
    }

    const kind = body.kind === "reservation" ? "reservation" : "pickup";
    const declaredMime = String(body.mimeType || "").trim().toLowerCase();
    const rawBase64 = String(body.base64Data || "")
      .trim()
      .replace(/^data:image\/[a-z0-9.+-]+;base64,/i, "")
      .replace(/\s+/g, "");

    if (!rawBase64 || rawBase64.length > 4_300_000) {
      return jsonResponse(
        { error: "Receipt screenshot must be a valid image under 3 MB (JPG, PNG, or WebP)." },
        400,
        request,
      );
    }

    let bytes: Uint8Array;
    try {
      const bin = atob(rawBase64);
      bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i += 1) {
        bytes[i] = bin.charCodeAt(i);
      }
    } catch {
      return jsonResponse({ error: "Could not decode receipt image data." }, 400, request);
    }

    const detected = detectValidReceiptImage(bytes, declaredMime);
    if (!detected) {
      return jsonResponse(
        { error: "Invalid image format. Please upload a real JPG, PNG, or WebP screenshot under 3 MB." },
        400,
        request,
      );
    }

    const receiptPath = `receipts/${kind}/${crypto.randomUUID()}.${detected.ext}`;
    const { error: uploadErr } = await supabase.storage
      .from(PAYMENT_RECEIPTS_BUCKET)
      .upload(receiptPath, bytes, {
        contentType: detected.contentType,
        upsert: false,
      });

    if (uploadErr) {
      console.error("Receipt storage upload failed:", uploadErr);
      return jsonResponse({ error: "Could not save receipt screenshot right now." }, 500, request);
    }

    return jsonResponse({ receiptPath }, 201, request);
  }

  // 1r-staff. POST /receipts/signed-url — PIN-verified short-lived signed URL for inspecting private receipt screenshots
  if (request.method === "POST" && route === "/receipts/signed-url") {
    const denied = await requireStaffPin(request, supabase);
    if (denied) return denied;

    let body: { path?: unknown };
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: "Invalid JSON" }, 400, request);
    }

    if (!isValidReceiptPath(body.path)) {
      return jsonResponse({ error: "Invalid receipt path" }, 400, request);
    }

    const { data, error } = await supabase.storage
      .from(PAYMENT_RECEIPTS_BUCKET)
      .createSignedUrl(body.path.trim(), 600);

    if (error || !data?.signedUrl) {
      return jsonResponse({ error: "Receipt image not found or expired" }, 404, request);
    }

    return jsonResponse({ signedUrl: data.signedUrl, expiresIn: 600 }, 200, request);
  }

  // 1a. GET /table-qrs — Fixed Tables #1–#12 with server-signed anti-tamper tokens (PIN protected + lockout)
  if (request.method === "GET" && route === "/table-qrs") {
    const denied = await requireStaffPin(request, supabase);
    if (denied) return denied;

    const baseUrl = (
      Deno.env.get("PUBLIC_SITE_URL")?.trim() ||
      "https://mediqtechsupport-byte.github.io/PIYO-website/"
    ).replace(/\?.*$/, "");
    const normalizedBase = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;

    const tables = await Promise.all(
      FIXED_TABLE_NUMBERS.map(async (tableNumber) => {
        const sig = (await signFixedTableNumber(tableNumber)) || "";
        return {
          tableNumber,
          label: `Table #${tableNumber}`,
          sig,
          url: `${normalizedBase}?table=${tableNumber}&sig=${sig}`,
        };
      }),
    );

    return jsonResponse(
      {
        fixedTableCount: FIXED_TABLE_COUNT,
        baseUrl: normalizedBase,
        tables,
      },
      200,
      request,
    );
  }

  // 1a-pub. GET /verify-table?table=...&sig=... — Verifies a scanned Table QR is genuine & unedited
  if (request.method === "GET" && route === "/verify-table") {
    const ip = getClientIp(request);
    const rate = await consumeRateLimit(supabase, `verify_table:${ip}`, 30, 600);
    if (!rate.allowed) {
      return jsonResponse(
        { valid: false, error: "Too many table verification attempts. Please wait a moment." },
        429,
        request,
        { "Retry-After": String(rate.retryAfterSeconds) },
      );
    }

    const rawTable = url.searchParams.get("table");
    const rawSig = url.searchParams.get("sig");
    const verified = await verifyFixedTableSignature(rawTable, rawSig);
    if (!verified.valid) {
      return jsonResponse(
        {
          valid: false,
          error:
            "Invalid or edited Table QR link. Please scan the fixed QR stand on your PIYO table (Table #1 – #12).",
        },
        403,
        request,
      );
    }

    return jsonResponse(
      {
        valid: true,
        tableNumber: verified.tableNumber,
        label: `Table #${verified.tableNumber}`,
      },
      200,
      request,
    );
  }

  // 1b. GET /backup — Full Postgres snapshot for closing-time CSV/Excel & JSON backup (PIN protected + lockout)
  if (request.method === "GET" && route === "/backup") {
    const denied = await requireStaffPin(request, supabase);
    if (denied) return denied;

    const [ordersRes, resRes, eventsRes] = await Promise.all([
      supabase
        .from("orders")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(5000),
      supabase
        .from("table_reservations")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(5000),
      supabase
        .from("paymongo_webhook_events")
        .select("*")
        .order("received_at", { ascending: false })
        .limit(5000),
    ]);

    if (ordersRes.error || resRes.error) {
      return jsonResponse(
        { error: ordersRes.error?.message || resRes.error?.message || "Backup query failed" },
        500,
        request,
      );
    }

    const mappedOrders = (ordersRes.data || []).map(mapOrderRow);
    const mappedReservations = (resRes.data || []).map(mapReservationRow);
    const paidOrders = mappedOrders.filter((o) => o.paymentStatus === "paid");
    const paidRevenuePhp = paidOrders.reduce((sum, o) => sum + (o.total || 0), 0);
    const paidReservations = mappedReservations.filter((r) => r.paymentStatus === "paid");
    const verifiedReservationDownpaymentsPhp = paidReservations.reduce(
      (sum, r) => sum + (r.downpaymentAmount || 0),
      0,
    );

    return jsonResponse(
      {
        exportedAt: new Date().toISOString(),
        restaurant: "PIYO Grill & Restaurant · Km. 64 Tagaytay",
        counts: {
          orders: mappedOrders.length,
          paidOrders: paidOrders.length,
          pendingPayments: mappedOrders.filter((o) => o.status === "pending_payment").length,
          paidRevenuePhp,
          reservations: mappedReservations.length,
          pendingReservationPayments: mappedReservations.filter(
            (r) => r.status === "pending_payment",
          ).length,
          verifiedReservationDownpaymentsPhp,
          webhookEvents: (eventsRes.data || []).length,
        },
        orders: mappedOrders,
        reservations: mappedReservations,
        webhookEvents: eventsRes.data || [],
      },
      200,
      request,
    );
  }

  // 2. GET /orders/:id — Public customer live status check (PII phone masked!)
  const orderIdMatch = route.match(/^\/orders\/([^/]+)$/);
  if (request.method === "GET" && orderIdMatch) {
    const id = decodeURIComponent(orderIdMatch[1]);
    if (!/^[0-9a-f-]{32,36}$/i.test(id)) {
      return jsonResponse({ error: "Order not found" }, 404, request);
    }
    const { data: row } = await supabase
      .from("orders")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (!row) return jsonResponse({ error: "Order not found" }, 404, request);

    const synced =
      url.searchParams.get("verify") === "1" || row.status === "pending_payment"
        ? await syncPendingPaymongoOrder(row)
        : row;
    return jsonResponse({ order: maskOrderForPublic(mapOrderRow(synced)) }, 200, request);
  }

  // 3. GET /orders — Cashier & Kitchen Console queue (PIN protected + lockout + Payment-First Gate)
  if (request.method === "GET" && route === "/orders") {
    const denied = await requireStaffPin(request, supabase);
    if (denied) return denied;

    const { data, error } = await supabase
      .from("orders")
      .select("*")
      .neq("status", "pending_payment")
      .or("order_type.eq.Dine-In,payment_status.eq.paid")
      .order("created_at", { ascending: false })
      .limit(120);
    if (error) return jsonResponse({ error: error.message }, 500, request);
    const mappedOrders = (data || []).map(mapOrderRow);
    const signedUrls = await signReceiptUrlsMap(
      supabase,
      mappedOrders.map((o) => o.paymentReceiptPath),
    );
    return jsonResponse(
      {
        orders: mappedOrders.map((o) => ({
          ...o,
          paymentReceiptUrl: o.paymentReceiptPath
            ? signedUrls.get(o.paymentReceiptPath)
            : undefined,
        })),
      },
      200,
      request,
    );
  }

  // 3b. GET /payments/pending — Holding gate for unpaid Pick-up orders & 50% Reservation Downpayments (PIN protected + lockout)
  if (request.method === "GET" && route === "/payments/pending") {
    const denied = await requireStaffPin(request, supabase);
    if (denied) return denied;

    const [ordersRes, resRes] = await Promise.all([
      supabase
        .from("orders")
        .select("*")
        .eq("status", "pending_payment")
        .order("created_at", { ascending: false })
        .limit(120),
      supabase
        .from("table_reservations")
        .select("*")
        .eq("status", "pending_payment")
        .order("created_at", { ascending: false })
        .limit(120),
    ]);
    if (ordersRes.error) return jsonResponse({ error: ordersRes.error.message }, 500, request);
    if (resRes.error) return jsonResponse({ error: resRes.error.message }, 500, request);

    const mappedOrders = (ordersRes.data || []).map(mapOrderRow);
    const mappedReservations = (resRes.data || []).map(mapReservationRow);
    const signedUrls = await signReceiptUrlsMap(supabase, [
      ...mappedOrders.map((o) => o.paymentReceiptPath),
      ...mappedReservations.map((r) => r.paymentReceiptPath),
    ]);

    return jsonResponse(
      {
        orders: mappedOrders.map((o) => ({
          ...o,
          paymentReceiptUrl: o.paymentReceiptPath
            ? signedUrls.get(o.paymentReceiptPath)
            : undefined,
        })),
        reservations: mappedReservations.map((r) => ({
          ...r,
          paymentReceiptUrl: r.paymentReceiptPath
            ? signedUrls.get(r.paymentReceiptPath)
            : undefined,
        })),
      },
      200,
      request,
    );
  }

  // 3c. POST /orders/:id/confirm-payment — Releases held Pick-up order into Cashier Dashboard ONLY once paid
  const confirmPayMatch = route.match(/^\/orders\/([^/]+)\/confirm-payment$/);
  if (request.method === "POST" && confirmPayMatch) {
    const webhookAuth = await verifyPaymentWebhookSecret(request);
    if (!webhookAuth) {
      const denied = await requireStaffPin(request, supabase);
      if (denied) return denied;
    }
    const id = decodeURIComponent(confirmPayMatch[1]);
    const { data: existing } = await supabase
      .from("orders")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (!existing) return jsonResponse({ error: "Order not found" }, 404, request);

    let body: { paymentRef?: string } = {};
    try {
      body = await request.json();
    } catch {
      // Optional
    }

    const nowIso = new Date().toISOString();
    const nextStatus = existing.status === "pending_payment" ? "new" : String(existing.status);
    const verifiedRef = body.paymentRef
      ? String(body.paymentRef).trim().toUpperCase().slice(0, 48)
      : existing.payment_ref;

    const { data: updated, error } = await supabase
      .from("orders")
      .update({
        payment_status: "paid",
        payment_ref: verifiedRef || null,
        paid_at: existing.paid_at || nowIso,
        status: nextStatus,
      })
      .eq("id", id)
      .select("*")
      .single();
    if (error || !updated) {
      return jsonResponse({ error: "Could not confirm payment" }, 500, request);
    }

    const mapped = mapOrderRow(updated);
    await broadcastRealtimeEvent("order-updated", {
      orderId: mapped.id,
      orderNumber: mapped.orderNumber,
      status: mapped.status,
      paymentStatus: mapped.paymentStatus,
    });

    if (mapped.phone && mapped.smsNotifiedStatus !== "new") {
      const smsRes = await sendSemaphoreSms(
        mapped.phone,
        buildCustomerOrderSms(mapped, "new"),
      );
      if (smsRes.sent) {
        await supabase
          .from("orders")
          .update({
            sms_notified_status: "new",
            sms_notified_at: new Date().toISOString(),
            sms_notified_via: "Auto",
          })
          .eq("id", mapped.id);
      }
    }

    return jsonResponse({ order: mapped }, 200, request);
  }

  // 3d. POST /orders/:id/reject-payment — Rejects unpaid/fake Pick-up order (PIN protected + lockout)
  const rejectPayMatch = route.match(/^\/orders\/([^/]+)\/reject-payment$/);
  if (request.method === "POST" && rejectPayMatch) {
    const denied = await requireStaffPin(request, supabase);
    if (denied) return denied;

    const id = decodeURIComponent(rejectPayMatch[1]);
    const { data: updated, error } = await supabase
      .from("orders")
      .update({
        payment_status: "failed",
        status: "cancelled",
      })
      .eq("id", id)
      .select("*")
      .single();
    if (error || !updated) {
      return jsonResponse({ error: "Could not reject unpaid order" }, 500, request);
    }
    const mapped = mapOrderRow(updated);
    await broadcastRealtimeEvent("order-updated", {
      orderId: mapped.id,
      orderNumber: mapped.orderNumber,
      status: mapped.status,
      paymentStatus: mapped.paymentStatus,
    });
    return jsonResponse({ order: mapped }, 200, request);
  }

  // 4. PATCH /orders/:id — Staff Kitchen status update (PIN protected + lockout + Payment-First Guard)
  if (request.method === "PATCH" && orderIdMatch) {
    const denied = await requireStaffPin(request, supabase);
    if (denied) return denied;

    const id = decodeURIComponent(orderIdMatch[1]);
    const { data: existing } = await supabase
      .from("orders")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (!existing) return jsonResponse({ error: "Order not found" }, 404, request);

    let body: {
      status?: OrderStatus;
      paymentStatus?: "unpaid" | "paid";
      smsNotifiedStatus?: OrderStatus;
      smsNotifiedVia?: "Auto" | "SMS";
    };
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: "Invalid JSON" }, 400, request);
    }

    const nextStatus = body.status || (existing.status as OrderStatus);
    if (!VALID_ORDER_STATUSES.has(nextStatus)) {
      return jsonResponse({ error: "Invalid status" }, 400, request);
    }

    const willBePaid =
      body.paymentStatus === "paid" || existing.payment_status === "paid";
    if (
      existing.order_type !== "Dine-In" &&
      !willBePaid &&
      nextStatus !== "pending_payment" &&
      nextStatus !== "cancelled"
    ) {
      return jsonResponse(
        { error: "Pick-up order payment must be received & verified before entering the Cashier/Kitchen queue." },
        409,
        request,
      );
    }

    const patch: Record<string, unknown> = { status: nextStatus };
    if (body.paymentStatus === "paid") {
      patch.payment_status = "paid";
      patch.paid_at = existing.paid_at || new Date().toISOString();
    }
    if (body.smsNotifiedStatus && VALID_ORDER_STATUSES.has(body.smsNotifiedStatus)) {
      patch.sms_notified_status = body.smsNotifiedStatus;
      patch.sms_notified_via = body.smsNotifiedVia || "SMS";
      patch.sms_notified_at = new Date().toISOString();
    }

    const { data: updated, error } = await supabase
      .from("orders")
      .update(patch)
      .eq("id", id)
      .select("*")
      .single();
    if (error || !updated) {
      return jsonResponse({ error: "Could not update order" }, 500, request);
    }

    const mapped = mapOrderRow(updated);
    const statusChanged = existing.status !== nextStatus;

    await broadcastRealtimeEvent("order-updated", {
      orderId: mapped.id,
      orderNumber: mapped.orderNumber,
      status: mapped.status,
      paymentStatus: mapped.paymentStatus,
    });

    if (statusChanged && AUTO_SMS_ORDER_STATUSES.has(nextStatus) && mapped.phone) {
      const smsRes = await sendSemaphoreSms(
        mapped.phone,
        buildCustomerOrderSms(mapped, nextStatus),
      );
      if (smsRes.sent) {
        await supabase
          .from("orders")
          .update({
            sms_notified_status: nextStatus,
            sms_notified_at: new Date().toISOString(),
            sms_notified_via: "Auto",
          })
          .eq("id", mapped.id);
      }
    }

    return jsonResponse({ order: mapped }, 200, request);
  }

  // 5. POST /orders/:id/sms — Staff manual/resend Automatic Semaphore SMS (PIN protected + lockout)
  const orderSmsMatch = route.match(/^\/orders\/([^/]+)\/sms$/);
  if (request.method === "POST" && orderSmsMatch) {
    const denied = await requireStaffPin(request, supabase);
    if (denied) return denied;

    const id = decodeURIComponent(orderSmsMatch[1]);
    const { data: row } = await supabase
      .from("orders")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (!row) return jsonResponse({ error: "Order not found" }, 404, request);

    let body: { status?: OrderStatus } = {};
    try {
      body = await request.json();
    } catch {
      // Optional
    }
    const mapped = mapOrderRow(row);
    const targetStatus =
      body.status && VALID_ORDER_STATUSES.has(body.status)
        ? body.status
        : mapped.status;

    const smsRes = await sendSemaphoreSms(
      mapped.phone,
      buildCustomerOrderSms(mapped, targetStatus),
    );
    if (smsRes.sent) {
      await supabase
        .from("orders")
        .update({
          sms_notified_status: targetStatus,
          sms_notified_at: new Date().toISOString(),
          sms_notified_via: "Auto",
        })
        .eq("id", mapped.id);
    }

    return jsonResponse(
      { ok: smsRes.sent, reason: smsRes.reason },
      smsRes.sent ? 200 : 400,
      request,
    );
  }

  // 6. POST /reservations — Public customer creates a Table Reservation (50% Pre-Order Downpayment Required + Price Lock + Ref # Guard)
  if (request.method === "POST" && route === "/reservations") {
    let body: {
      guestName?: string;
      phone?: string;
      email?: string;
      visitDate?: string;
      timeSlot?: string;
      partySize?: string;
      occasion?: string;
      notes?: string;
      preorderItems?: IncomingOrderItem[];
      paymentMethod?: string;
      paymentProvider?: string;
      paymentRef?: string;
      paymentReceiptPath?: string;
      websiteUrl?: string;
      formFillMs?: number;
    };
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: "Invalid JSON" }, 400, request);
    }

    if (isBotTrapTriggered(body)) {
      return jsonResponse({ error: "Unable to process automated booking." }, 400, request);
    }

    const isStaff = await verifyKitchenPin(request);
    const store = await fetchStoreControls(supabase);
    if (!isStaff && store.reservationsPaused) {
      return jsonResponse(
        {
          error: store.reservationsPauseMessage,
          paused: true,
        },
        503,
        request,
      );
    }
    if (!isStaff) {
      const ip = getClientIp(request);
      const rate = await consumeRateLimit(supabase, `res_create:${ip}`, 4, 1800);
      if (!rate.allowed) {
        return jsonResponse(
          {
            error: `Too many table booking requests. Please wait ${Math.max(1, Math.ceil(rate.retryAfterSeconds / 60))} minute(s) or call 0939 637 4163.`,
          },
          429,
          request,
          { "Retry-After": String(rate.retryAfterSeconds) },
        );
      }
    }

    const guestName = String(body.guestName || "").trim().slice(0, 80);
    const rawPhone = String(body.phone || "").trim().slice(0, 24);
    const normalizedPhone = normalizePhMobile(rawPhone);
    const visitDate = String(body.visitDate || "").trim().slice(0, 16);

    if (!guestName || guestName.length < 2) {
      return jsonResponse({ error: "Guest full name is required." }, 400, request);
    }
    if (!normalizedPhone) {
      return jsonResponse(
        { error: "A valid 11-digit Philippine mobile number (09XXXXXXXXX) is required." },
        400,
        request,
      );
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(visitDate)) {
      return jsonResponse({ error: "Please select a valid date of visit." }, 400, request);
    }

    // Shield 1: Authoritative 59-dish Server-Side Pre-Order Price Lock for 50% Downpayment
    if (!Array.isArray(body.preorderItems) || body.preorderItems.length === 0 || body.preorderItems.length > 30) {
      return jsonResponse(
        {
          error:
            "Please select at least 1 PIYO dish to pre-order for your table reservation (50% downpayment required).",
        },
        400,
        request,
      );
    }

    const soldOutSet = new Set(store.soldOutDishIds);
    const soldOutHits: string[] = [];
    const sanitizedPreorderItems: Array<{
      dishId: string;
      name: string;
      qty: number;
      price: number;
      meta?: string;
    }> = [];
    let totalItemQty = 0;
    for (const rawItem of body.preorderItems) {
      const resolved = resolveAuthoritativeItem(rawItem);
      if ("error" in resolved) {
        return jsonResponse({ error: resolved.error }, 400, request);
      }
      if (!isStaff && soldOutSet.has(resolved.dishId)) {
        soldOutHits.push(resolved.name);
      }
      totalItemQty += resolved.qty;
      if (totalItemQty > 40) {
        return jsonResponse(
          {
            error:
              "Online reservation pre-orders are limited to 40 dishes. For larger events, please call 0939 637 4163.",
          },
          400,
          request,
        );
      }
      sanitizedPreorderItems.push(resolved);
    }

    if (soldOutHits.length > 0) {
      const uniqueNames = Array.from(new Set(soldOutHits));
      return jsonResponse(
        {
          error: `Sorry, ${uniqueNames.join(", ")} ${
            uniqueNames.length === 1 ? "is" : "are"
          } currently sold out today. Please remove or swap before booking.`,
          soldOutDishes: uniqueNames,
        },
        409,
        request,
      );
    }

    const preorderTotal = sanitizedPreorderItems.reduce(
      (sum, it) => sum + it.qty * it.price,
      0,
    );
    const downpaymentAmount = Math.ceil(preorderTotal / 2);
    const remainingBalance = Math.max(0, preorderTotal - downpaymentAmount);

    // Shield 2: Require valid 50% downpayment Reference # & prevent junk / cross-table replay
    const cleanedPaymentRef = String(body.paymentRef || "")
      .trim()
      .toUpperCase()
      .replace(/\s+/g, " ")
      .slice(0, 48);
    const normalizedRefKey = normalizePaymentRefKey(cleanedPaymentRef);

    if (isLowEntropyJunkRef(normalizedRefKey)) {
      return jsonResponse(
        {
          error:
            "A 50% downpayment Reference # (at least 6 real characters from GCash, Maya, QR Ph, or Bank Transfer) is required before submitting your reservation.",
        },
        400,
        request,
      );
    }

    if (await isPaymentRefActiveInTable(supabase, "orders", normalizedRefKey)) {
      return jsonResponse(
        {
          error:
            "This payment reference number has already been used for an order. Please enter the unique Ref # for your 50% reservation downpayment.",
        },
        409,
        request,
      );
    }

    if (!isStaff) {
      const { count } = await supabase
        .from("table_reservations")
        .select("id", { count: "exact", head: true })
        .eq("phone", normalizedPhone)
        .eq("status", "pending_payment");
      if ((count || 0) >= 3) {
        return jsonResponse(
          {
            error:
              "You already have 3 reservations awaiting 50% downpayment verification. Please wait for our Tagaytay cashier or call 0939 637 4163.",
          },
          429,
          request,
        );
      }
    }

    const cleanedMethod = String(body.paymentMethod || "gcash").trim().toLowerCase().slice(0, 24);
    const paymentReceiptPath = isValidReceiptPath(body.paymentReceiptPath)
      ? body.paymentReceiptPath.trim()
      : null;

    const { data: row, error } = await supabase
      .from("table_reservations")
      .insert({
        guest_name: guestName,
        phone: normalizedPhone,
        email: body.email ? String(body.email).trim().slice(0, 120) : null,
        visit_date: visitDate,
        time_slot: String(body.timeSlot || "Lunch (12:00 PM)").trim().slice(0, 48),
        party_size: String(body.partySize || "1–2 Guests").trim().slice(0, 32),
        occasion: String(body.occasion || "General Dining").trim().slice(0, 64),
        notes: String(body.notes || "").trim().slice(0, 320),
        preorder_items: sanitizedPreorderItems,
        preorder_total: preorderTotal,
        downpayment_amount: downpaymentAmount,
        remaining_balance: remainingBalance,
        payment_provider: "manual_ref",
        payment_status: "pending",
        payment_method: cleanedMethod || "gcash",
        payment_ref: cleanedPaymentRef,
        payment_receipt_path: paymentReceiptPath,
        status: "pending_payment",
      })
      .select("*")
      .single();

    if (error) {
      if (error.code === "23505") {
        return jsonResponse(
          {
            error:
              "This payment reference number has already been used for an existing reservation. Please check your Ref # or call 0939 637 4163.",
          },
          409,
          request,
        );
      }
      console.error("Failed to create reservation:", error);
      return jsonResponse({ error: "Could not save reservation" }, 500, request);
    }
    if (!row) {
      return jsonResponse({ error: "Could not save reservation" }, 500, request);
    }

    const reservation = mapReservationRow(row);
    await broadcastRealtimeEvent("reservation-updated", {
      reservationId: reservation.id,
      bookingCode: reservation.bookingCode,
      status: reservation.status,
      paymentStatus: reservation.paymentStatus,
    });

    return jsonResponse({ reservation }, 201, request);
  }

  // 6b. GET /reservations/pending-payments — Holding gate for reservations awaiting 50% downpayment verification (PIN protected + lockout)
  if (request.method === "GET" && route === "/reservations/pending-payments") {
    const denied = await requireStaffPin(request, supabase);
    if (denied) return denied;

    const { data, error } = await supabase
      .from("table_reservations")
      .select("*")
      .eq("status", "pending_payment")
      .order("created_at", { ascending: false })
      .limit(120);
    if (error) return jsonResponse({ error: error.message }, 500, request);
    const mapped = (data || []).map(mapReservationRow);
    const signedUrls = await signReceiptUrlsMap(
      supabase,
      mapped.map((r) => r.paymentReceiptPath),
    );
    return jsonResponse(
      {
        reservations: mapped.map((r) => ({
          ...r,
          paymentReceiptUrl: r.paymentReceiptPath
            ? signedUrls.get(r.paymentReceiptPath)
            : undefined,
        })),
      },
      200,
      request,
    );
  }

  // 6c. POST /reservations/:id/confirm-payment — Verifies 50% downpayment received & confirms table reservation (PIN protected + lockout)
  const confirmResPayMatch = route.match(/^\/reservations\/([^/]+)\/confirm-payment$/);
  if (request.method === "POST" && confirmResPayMatch) {
    const webhookAuth = await verifyPaymentWebhookSecret(request);
    if (!webhookAuth) {
      const denied = await requireStaffPin(request, supabase);
      if (denied) return denied;
    }

    const id = decodeURIComponent(confirmResPayMatch[1]);
    const { data: existing } = await supabase
      .from("table_reservations")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (!existing) return jsonResponse({ error: "Reservation not found" }, 404, request);

    let body: { assignedTable?: string; paymentRef?: string } = {};
    try {
      body = await request.json();
    } catch {
      // Optional body
    }

    const nowIso = new Date().toISOString();
    const nextStatus =
      existing.status === "pending_payment" || existing.status === "pending"
        ? "confirmed"
        : String(existing.status);
    const verifiedRef = body.paymentRef
      ? String(body.paymentRef).trim().toUpperCase().slice(0, 48)
      : existing.payment_ref;

    const patch: Record<string, unknown> = {
      payment_status: "paid",
      payment_ref: verifiedRef || null,
      downpayment_paid_at: existing.downpayment_paid_at || nowIso,
      status: nextStatus,
    };
    if (typeof body.assignedTable === "string") {
      patch.assigned_table = body.assignedTable.trim() || null;
    }

    const { data: updated, error } = await supabase
      .from("table_reservations")
      .update(patch)
      .eq("id", id)
      .select("*")
      .single();
    if (error || !updated) {
      return jsonResponse({ error: "Could not confirm reservation downpayment" }, 500, request);
    }

    const mapped = mapReservationRow(updated);
    await broadcastRealtimeEvent("reservation-updated", {
      reservationId: mapped.id,
      bookingCode: mapped.bookingCode,
      status: mapped.status,
      paymentStatus: mapped.paymentStatus,
    });

    if (mapped.phone) {
      const dpPart =
        mapped.downpaymentAmount > 0
          ? ` 50% DP PHP ${mapped.downpaymentAmount.toLocaleString("en-US")} verified (Balance at table: PHP ${mapped.remainingBalance.toLocaleString("en-US")}).`
          : "";
      const msg = `PIYO Grill Tagaytay: Mabuhay ${mapped.guestName}! Your table booking #${mapped.bookingCode} (${mapped.partySize}, ${mapped.visitDate} ${mapped.timeSlot}${mapped.assignedTable ? `, ${mapped.assignedTable}` : ""}) is CONFIRMED!${dpPart}`;
      const smsRes = await sendSemaphoreSms(mapped.phone, msg);
      if (smsRes.sent) {
        await supabase
          .from("table_reservations")
          .update({
            notified_via: "Auto",
            notified_at: new Date().toISOString(),
          })
          .eq("id", mapped.id);
      }
    }

    return jsonResponse({ reservation: mapped }, 200, request);
  }

  // 6d. POST /reservations/:id/reject-payment — Rejects unpaid/fake 50% downpayment booking (PIN protected + lockout)
  const rejectResPayMatch = route.match(/^\/reservations\/([^/]+)\/reject-payment$/);
  if (request.method === "POST" && rejectResPayMatch) {
    const denied = await requireStaffPin(request, supabase);
    if (denied) return denied;

    const id = decodeURIComponent(rejectResPayMatch[1]);
    const { data: updated, error } = await supabase
      .from("table_reservations")
      .update({
        payment_status: "failed",
        status: "cancelled",
      })
      .eq("id", id)
      .select("*")
      .single();
    if (error || !updated) {
      return jsonResponse({ error: "Could not reject unpaid reservation" }, 500, request);
    }

    const mapped = mapReservationRow(updated);
    await broadcastRealtimeEvent("reservation-updated", {
      reservationId: mapped.id,
      bookingCode: mapped.bookingCode,
      status: mapped.status,
      paymentStatus: mapped.paymentStatus,
    });

    return jsonResponse({ reservation: mapped }, 200, request);
  }

  // 7. GET /reservations/lookup?q=... — Customer lookup (Rate-limited + PII masked!)
  if (request.method === "GET" && route === "/reservations/lookup") {
    const ip = getClientIp(request);
    const rate = await consumeRateLimit(supabase, `res_lookup:${ip}`, 15, 600);
    if (!rate.allowed) {
      return jsonResponse(
        { error: "Too many booking lookups. Please try again in a few minutes." },
        429,
        request,
        { "Retry-After": String(rate.retryAfterSeconds) },
      );
    }

    const q = (url.searchParams.get("q") || "").trim();
    const cleaned = q.toUpperCase().replace(/^#/, "");
    const digits = q.replace(/\D/g, "");
    if (!cleaned && digits.length < 4) {
      return jsonResponse({ reservation: null }, 200, request);
    }

    const bookingCodeQuery = cleaned.startsWith("RES-")
      ? cleaned
      : /^\d{1,6}$/.test(cleaned)
        ? `RES-${cleaned.padStart(4, "0")}`
        : null;

    if (bookingCodeQuery) {
      const { data } = await supabase
        .from("table_reservations")
        .select("*")
        .eq("booking_code", bookingCodeQuery)
        .maybeSingle();
      return jsonResponse(
        { reservation: data ? maskReservationForPublic(mapReservationRow(data)) : null },
        200,
        request,
      );
    }

    const normPhone = normalizePhMobile(q);
    if (normPhone) {
      const { data } = await supabase
        .from("table_reservations")
        .select("*")
        .eq("phone", normPhone)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      return jsonResponse(
        { reservation: data ? maskReservationForPublic(mapReservationRow(data)) : null },
        200,
        request,
      );
    }

    return jsonResponse({ reservation: null }, 200, request);
  }

  // 8. GET /reservations/:id — Customer live booking pass check (PII masked!)
  const resIdMatch = route.match(/^\/reservations\/([^/]+)$/);
  if (request.method === "GET" && resIdMatch) {
    const id = decodeURIComponent(resIdMatch[1]);
    if (!/^[0-9a-f-]{32,36}$/i.test(id)) {
      return jsonResponse({ error: "Reservation not found" }, 404, request);
    }
    const { data } = await supabase
      .from("table_reservations")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (!data) return jsonResponse({ error: "Reservation not found" }, 404, request);
    return jsonResponse(
      { reservation: maskReservationForPublic(mapReservationRow(data)) },
      200,
      request,
    );
  }

  // 9. GET /reservations — Staff Kitchen/Host Console list (PIN protected + Payment-First Gate excludes unverified pending_payment)
  if (request.method === "GET" && route === "/reservations") {
    const denied = await requireStaffPin(request, supabase);
    if (denied) return denied;

    const { data, error } = await supabase
      .from("table_reservations")
      .select("*")
      .neq("status", "pending_payment")
      .order("created_at", { ascending: false })
      .limit(120);
    if (error) return jsonResponse({ error: error.message }, 500, request);
    const mapped = (data || []).map(mapReservationRow);
    const signedUrls = await signReceiptUrlsMap(
      supabase,
      mapped.map((r) => r.paymentReceiptPath),
    );
    return jsonResponse(
      {
        reservations: mapped.map((r) => ({
          ...r,
          paymentReceiptUrl: r.paymentReceiptPath
            ? signedUrls.get(r.paymentReceiptPath)
            : undefined,
        })),
      },
      200,
      request,
    );
  }

  // 10. PATCH /reservations/:id — Staff confirm/seat/cancel reservation (PIN protected + Payment-First Downpayment Guard)
  if (request.method === "PATCH" && resIdMatch) {
    const denied = await requireStaffPin(request, supabase);
    if (denied) return denied;

    const id = decodeURIComponent(resIdMatch[1]);
    const { data: existing } = await supabase
      .from("table_reservations")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (!existing) return jsonResponse({ error: "Reservation not found" }, 404, request);

    let body: {
      status?: ReservationStatus;
      assignedTable?: string;
      notifiedVia?: "SMS" | "Email" | "Copy" | "Auto";
    };
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: "Invalid JSON" }, 400, request);
    }

    const nextStatus = body.status || (existing.status as ReservationStatus);
    if (!VALID_RESERVATION_STATUSES.has(nextStatus)) {
      return jsonResponse({ error: "Invalid status" }, 400, request);
    }

    // Strict Payment-First Guard: block confirming/seating if 50% downpayment is not verified paid
    if (
      Number(existing.downpayment_amount || 0) > 0 &&
      existing.payment_status !== "paid" &&
      nextStatus !== "pending_payment" &&
      nextStatus !== "cancelled"
    ) {
      return jsonResponse(
        {
          error:
            "50% reservation downpayment must be received & verified before confirming or seating this table.",
        },
        409,
        request,
      );
    }

    const patch: Record<string, unknown> = { status: nextStatus };
    if (typeof body.assignedTable === "string") {
      patch.assigned_table = body.assignedTable.trim() || null;
    }
    if (body.notifiedVia) {
      patch.notified_via = body.notifiedVia;
      patch.notified_at = new Date().toISOString();
    }

    const { data: updated, error } = await supabase
      .from("table_reservations")
      .update(patch)
      .eq("id", id)
      .select("*")
      .single();
    if (error || !updated) {
      return jsonResponse({ error: "Could not update reservation" }, 500, request);
    }

    const mapped = mapReservationRow(updated);
    await broadcastRealtimeEvent("reservation-updated", {
      reservationId: mapped.id,
      bookingCode: mapped.bookingCode,
      status: mapped.status,
      paymentStatus: mapped.paymentStatus,
    });

    if (
      existing.status !== nextStatus &&
      (nextStatus === "confirmed" || nextStatus === "cancelled") &&
      mapped.phone
    ) {
      const dpPart =
        nextStatus === "confirmed" && mapped.downpaymentAmount > 0
          ? ` 50% DP PHP ${mapped.downpaymentAmount.toLocaleString("en-US")} verified (Balance at table: PHP ${mapped.remainingBalance.toLocaleString("en-US")}).`
          : "";
      const msg =
        nextStatus === "confirmed"
          ? `PIYO Grill Tagaytay: Mabuhay ${mapped.guestName}! Your table booking #${mapped.bookingCode} (${mapped.partySize}, ${mapped.visitDate} ${mapped.timeSlot}${mapped.assignedTable ? `, ${mapped.assignedTable}` : ""}) is CONFIRMED!${dpPart}`
          : `PIYO Grill Tagaytay: Hi ${mapped.guestName}, booking #${mapped.bookingCode} was cancelled. Need to rebook? Call/text 0939 637 4163.`;
      const smsRes = await sendSemaphoreSms(mapped.phone, msg);
      if (smsRes.sent) {
        await supabase
          .from("table_reservations")
          .update({
            notified_via: "Auto",
            notified_at: new Date().toISOString(),
          })
          .eq("id", mapped.id);
      }
    }

    return jsonResponse({ reservation: mapped }, 200, request);
  }

  return jsonResponse({ error: "Not found" }, 404, request);
});
