import {
  broadcastRealtimeEvent,
  consumeRateLimit,
  fetchStoreControls,
  getClientIp,
  getCorsHeaders,
  getServiceSupabase,
  isBotTrapTriggered,
  isLowEntropyJunkRef,
  isPaymentRefActiveInTable,
  isValidReceiptPath,
  jsonResponse,
  mapOrderRow,
  normalizeFixedTableNumber,
  normalizePaymentRefKey,
  normalizePhMobile,
  VALID_ORDER_MODES,
  verifyFixedTableSignature,
  verifyKitchenPin,
  type OrderMode,
} from "../_shared/piyo.ts";
import {
  resolveAuthoritativeItem,
  type IncomingOrderItem,
} from "../_shared/menuCatalog.ts";

const PROMO_RULES: Record<
  string,
  { type: "percent" | "flat"; value: number; minSubtotal: number }
> = {
  PIYO10: { type: "percent", value: 10, minSubtotal: 0 },
  TAGAYTAY: { type: "flat", value: 100, minSubtotal: 800 },
};

const MAX_ITEMS_PER_ORDER = 30;
const MAX_DINEIN_COUNTER_TOTAL_PHP = 15_000;

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: getCorsHeaders(request) });
  }
  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405, request);
  }

  let body: {
    orderType?: string;
    tableNumber?: string | null;
    tableSig?: string | null;
    customer?: string;
    phone?: string;
    scheduledFor?: string;
    promoCode?: string;
    paymentMethod?: string;
    paymentProvider?: string;
    paymentRef?: string;
    paymentReceiptPath?: string;
    payAtCounter?: boolean;
    returnUrl?: string;
    notes?: string;
    websiteUrl?: string;
    formFillMs?: number;
    items?: IncomingOrderItem[];
  };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON payload" }, 400, request);
  }

  // Shield 4a: Bot honeypot & impossible sub-second submission trap
  if (isBotTrapTriggered(body)) {
    return jsonResponse({ error: "Unable to process automated submission." }, 400, request);
  }

  if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 30) {
    return jsonResponse({ error: "Order must include 1–30 menu items." }, 400, request);
  }

  const supabase = getServiceSupabase();
  const isStaffRequest = await verifyKitchenPin(request);

  // Shield 4b: IP Rate Limit (max 6 orders per 15 min per IP; staff console bypasses with valid PIN)
  if (!isStaffRequest) {
    const ip = getClientIp(request);
    const rate = await consumeRateLimit(supabase, `checkout_ip:${ip}`, 6, 900);
    if (!rate.allowed) {
      return jsonResponse(
        {
          error: `Too many order attempts. Please wait ${Math.max(1, Math.ceil(rate.retryAfterSeconds / 60))} minute(s) or call 0939 637 4163.`,
        },
        429,
        request,
        { "Retry-After": String(rate.retryAfterSeconds) },
      );
    }
  }

  const orderType: OrderMode = VALID_ORDER_MODES.has(body.orderType as OrderMode)
    ? (body.orderType as OrderMode)
    : "Pickup";

  // Live Rush-Hour Pause & Sold-Out Enforcement (fetched directly from Postgres store_controls)
  const store = await fetchStoreControls(supabase);
  if (!isStaffRequest && orderType !== "Dine-In" && store.pickupPaused) {
    return jsonResponse(
      {
        error: store.pickupPauseMessage,
        paused: true,
      },
      503,
      request,
    );
  }

  const customer = String(body.customer || "").trim().slice(0, 80);
  const rawPhone = String(body.phone || "").trim().slice(0, 24);
  const normalizedPhone = normalizePhMobile(rawPhone);

  if (orderType !== "Dine-In") {
    if (!customer || customer.length < 2) {
      return jsonResponse({ error: "Customer name is required" }, 400, request);
    }
    if (!normalizedPhone) {
      return jsonResponse(
        { error: "A valid 11-digit Philippine mobile number (09XXXXXXXXX) is required" },
        400,
        request,
      );
    }
  }

  // Shield 1: Authoritative Server-Side Menu Price Lock + Live Sold-Out Check (NEVER trust client-sent price!)
  const soldOutSet = new Set(store.soldOutDishIds);
  const soldOutHits: string[] = [];
  const sanitizedItems: Array<{
    dishId: string;
    name: string;
    qty: number;
    price: number;
    meta?: string;
  }> = [];
  let totalItemCount = 0;

  for (const rawItem of body.items) {
    const resolved = resolveAuthoritativeItem(rawItem);
    if ("error" in resolved) {
      return jsonResponse({ error: resolved.error }, 400, request);
    }
    if (!isStaffRequest && soldOutSet.has(resolved.dishId)) {
      soldOutHits.push(resolved.name);
    }
    totalItemCount += resolved.qty;
    if (totalItemCount > MAX_ITEMS_PER_ORDER) {
      return jsonResponse(
        {
          error: `Online orders are limited to ${MAX_ITEMS_PER_ORDER} items. For large party orders, please call 0939 637 4163.`,
        },
        400,
        request,
      );
    }
    sanitizedItems.push(resolved);
  }

  if (soldOutHits.length > 0) {
    const uniqueNames = Array.from(new Set(soldOutHits));
    return jsonResponse(
      {
        error: `Sorry, ${uniqueNames.join(", ")} ${
          uniqueNames.length === 1 ? "is" : "are"
        } currently sold out today. Please remove it from your tray and try again.`,
        soldOutDishes: uniqueNames,
      },
      409,
      request,
    );
  }

  const subtotal = sanitizedItems.reduce((sum, it) => sum + it.qty * it.price, 0);
  const cleanedPromo = String(body.promoCode || "").trim().toUpperCase();
  const promo = cleanedPromo ? PROMO_RULES[cleanedPromo] : undefined;
  let discountAmount = 0;
  let appliedPromoCode: string | null = null;

  if (promo && subtotal >= promo.minSubtotal) {
    appliedPromoCode = cleanedPromo;
    discountAmount =
      promo.type === "percent"
        ? Math.round((subtotal * promo.value) / 100)
        : Math.min(subtotal, promo.value);
  }

  const total = Math.max(0, subtotal - discountAmount);
  let tableNumber: string | null = null;
  if (orderType === "Dine-In") {
    if (isStaffRequest) {
      tableNumber =
        normalizeFixedTableNumber(body.tableNumber) ||
        (body.tableNumber ? String(body.tableNumber).trim().slice(0, 24) : null);
    } else {
      const verifiedTable = await verifyFixedTableSignature(body.tableNumber, body.tableSig);
      if (!verifiedTable.valid) {
        return jsonResponse(
          {
            error:
              "Fixed Table QR verification is required for Dine-In orders. Please scan the official QR stand on your PIYO table (Table #1 – #12).",
          },
          403,
          request,
        );
      }
      tableNumber = verifiedTable.tableNumber;
    }
  }
  const scheduledFor = String(body.scheduledFor || "ASAP (Fastest)").trim().slice(0, 48);
  const notes = String(body.notes || "").trim().slice(0, 320);

  // Case 1: Dine-In QR order billed at the counter — enters Kitchen Console immediately!
  const isPayAtCounter = orderType === "Dine-In" && Boolean(body.payAtCounter);
  if (isPayAtCounter) {
    if (total > MAX_DINEIN_COUNTER_TOTAL_PHP) {
      return jsonResponse(
        {
          error: `For Dine-In orders above ₱${MAX_DINEIN_COUNTER_TOTAL_PHP.toLocaleString("en-US")}, please order directly with our Tagaytay server.`,
        },
        400,
        request,
      );
    }

    const { data: row, error } = await supabase
      .from("orders")
      .insert({
        order_type: orderType,
        table_number: tableNumber,
        customer: customer || (tableNumber ? `Table #${tableNumber}` : "Dine-In Guest"),
        phone: normalizedPhone || rawPhone || null,
        scheduled_for: "Dine-In Now",
        items: sanitizedItems,
        subtotal,
        discount_amount: discountAmount,
        promo_code: appliedPromoCode,
        total,
        payment_provider: "counter",
        payment_status: "unpaid",
        payment_method: "counter",
        status: "new",
        notes,
      })
      .select("*")
      .single();

    if (error || !row) {
      console.error("Failed to insert dine-in order:", error);
      return jsonResponse({ error: "Could not create dine-in order" }, 500, request);
    }

    const order = mapOrderRow(row);
    await broadcastRealtimeEvent("order-updated", {
      orderId: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
    });

    return jsonResponse({ order }, 201, request);
  }

  // Cap active unpaid pending_payment Pick-up orders per phone # to prevent flooding the Payments gate
  if (!isStaffRequest && normalizedPhone) {
    const { count } = await supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("phone", normalizedPhone)
      .eq("status", "pending_payment");
    if ((count || 0) >= 3) {
      return jsonResponse(
        {
          error:
            "You already have 3 pending Pick-up orders awaiting payment confirmation. Please wait for verification or call 0939 637 4163.",
        },
        429,
        request,
      );
    }
  }

  // Case 1b: Online Transfer with Customer Payment Reference # (strictly held in pending_payment until verified received)
  const cleanedPaymentRef = String(body.paymentRef || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, " ")
    .slice(0, 48);
  const normalizedRefKey = normalizePaymentRefKey(cleanedPaymentRef);
  const isManualRef =
    !isPayAtCounter &&
    (body.paymentProvider === "manual_ref" || Boolean(cleanedPaymentRef));

  if (isManualRef) {
    if (isLowEntropyJunkRef(normalizedRefKey)) {
      return jsonResponse(
        {
          error:
            "Please enter a valid GCash / Maya / Bank reference number (at least 6 real characters) for payment verification.",
        },
        400,
        request,
      );
    }

    if (await isPaymentRefActiveInTable(supabase, "table_reservations", normalizedRefKey)) {
      return jsonResponse(
        {
          error:
            "This payment reference number has already been used for a table reservation. Please check your Ref # or call 0939 637 4163.",
        },
        409,
        request,
      );
    }

    const paymentReceiptPath = isValidReceiptPath(body.paymentReceiptPath)
      ? body.paymentReceiptPath.trim()
      : null;

    const { data: row, error } = await supabase
      .from("orders")
      .insert({
        order_type: orderType,
        table_number: tableNumber,
        customer: customer || (tableNumber ? `Table #${tableNumber}` : "PIYO Guest"),
        phone: normalizedPhone || rawPhone || null,
        scheduled_for: orderType === "Dine-In" ? "Dine-In Now" : scheduledFor,
        items: sanitizedItems,
        subtotal,
        discount_amount: discountAmount,
        promo_code: appliedPromoCode,
        total,
        payment_provider: "manual_ref",
        payment_status: "pending",
        payment_method: body.paymentMethod
          ? String(body.paymentMethod).toLowerCase()
          : "gcash",
        payment_ref: cleanedPaymentRef,
        payment_receipt_path: paymentReceiptPath,
        status: "pending_payment",
        notes,
      })
      .select("*")
      .single();

    if (error) {
      // Shield 2: Database-level unique Ref # violation (23505)
      if (error.code === "23505") {
        return jsonResponse(
          {
            error:
              "This payment reference number has already been used for an existing order. Please check your Ref # or call 0939 637 4163.",
          },
          409,
          request,
        );
      }
      console.error("Failed to insert manual-ref order:", error);
      return jsonResponse({ error: "Could not save order" }, 500, request);
    }
    if (!row) {
      return jsonResponse({ error: "Could not save order" }, 500, request);
    }

    const order = mapOrderRow(row);
    await broadcastRealtimeEvent("order-updated", {
      orderId: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      paymentStatus: order.paymentStatus,
    });

    return jsonResponse({ order }, 201, request);
  }

  // Case 2: Real Live Online Payment via PayMongo Checkout Sessions (GCash, Maya, QR Ph, Card)
  const paymongoSecret = Deno.env.get("PAYMONGO_SECRET_KEY")?.trim();
  if (!paymongoSecret) {
    return jsonResponse(
      {
        error:
          "PayMongo is not configured on the server yet. Use GCash / Maya QR + Reference # verification instead.",
      },
      503,
      request,
    );
  }

  if (total < 20) {
    return jsonResponse(
      { error: "Minimum PayMongo online checkout amount is ₱20." },
      400,
      request,
    );
  }

  const { data: pendingRow, error: insertErr } = await supabase
    .from("orders")
    .insert({
      order_type: orderType,
      table_number: tableNumber,
      customer: customer || "PIYO Guest",
      phone: normalizedPhone || rawPhone || null,
      scheduled_for: scheduledFor,
      items: sanitizedItems,
      subtotal,
      discount_amount: discountAmount,
      promo_code: appliedPromoCode,
      total,
      payment_provider: "paymongo",
      payment_status: "pending",
      payment_method: body.paymentMethod ? String(body.paymentMethod).toLowerCase() : "gcash",
      status: "pending_payment",
      notes,
    })
    .select("*")
    .single();

  if (insertErr || !pendingRow) {
    console.error("Failed to insert pending PayMongo order:", insertErr);
    return jsonResponse({ error: "Could not initialize order" }, 500, request);
  }

  const order = mapOrderRow(pendingRow);
  const orderRef = `PIYO-${String(order.orderNumber).padStart(4, "0")}`;

  const lineItems =
    discountAmount > 0
      ? [
          {
            currency: "PHP",
            amount: total * 100,
            name: `PIYO Grill Order #${String(order.orderNumber).padStart(4, "0")} (${sanitizedItems.reduce((s, i) => s + i.qty, 0)} items, ${appliedPromoCode} applied)`,
            quantity: 1,
          },
        ]
      : sanitizedItems.map((it) => ({
          currency: "PHP",
          amount: it.price * 100,
          name: it.meta ? `${it.name} (${it.meta})` : it.name,
          quantity: it.qty,
        }));

  const fallbackOrigin =
    Deno.env.get("PUBLIC_SITE_URL")?.trim() ||
    "https://piyo-grill.pages.dev/";
  const allowedRedirectPrefixes = [
    "https://piyo-grill.pages.dev/",
    "https://mediqtechsupport-byte.github.io/",
    "https://www.piyogrill.com/",
    "https://piyogrill.com/",
    "http://localhost:",
  ];
  const rawReturn =
    body.returnUrl &&
    allowedRedirectPrefixes.some((p) => body.returnUrl!.startsWith(p))
      ? body.returnUrl
      : fallbackOrigin;
  const cleanReturnBase = rawReturn.split("#")[0].split("?")[0];
  const successUrl = `${cleanReturnBase}?order=${encodeURIComponent(order.id)}&payment=success`;
  const cancelUrl = `${cleanReturnBase}?order=${encodeURIComponent(order.id)}&payment=cancelled`;

  const allMethods = ["gcash", "paymaya", "qrph", "card"];
  const preferredMap: Record<string, string> = {
    gcash: "gcash",
    maya: "paymaya",
    paymaya: "paymaya",
    qrph: "qrph",
    card: "card",
  };
  const pref = preferredMap[String(body.paymentMethod || "").toLowerCase()];
  const orderedMethods = pref
    ? [pref, ...allMethods.filter((m) => m !== pref)]
    : allMethods;

  const pmRes = await fetch("https://api.paymongo.com/v1/checkout_sessions", {
    method: "POST",
    headers: {
      Authorization: `Basic ${btoa(`${paymongoSecret}:`)}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      data: {
        attributes: {
          send_email_receipt: false,
          show_description: true,
          show_line_items: true,
          description: `PIYO Grill & Restaurant · ${orderType} ${orderRef}`,
          reference_number: orderRef,
          line_items: lineItems,
          payment_method_types: orderedMethods,
          billing: {
            name: order.customer,
            phone: normalizedPhone || undefined,
          },
          metadata: {
            order_id: order.id,
            order_number: String(order.orderNumber),
            order_type: order.orderType,
          },
          success_url: successUrl,
          cancel_url: cancelUrl,
        },
      },
    }),
  });

  const pmJson = await pmRes.json().catch(() => null);
  const checkoutId = pmJson?.data?.id as string | undefined;
  const checkoutUrl = pmJson?.data?.attributes?.checkout_url as string | undefined;

  if (!pmRes.ok || !checkoutId || !checkoutUrl) {
    console.error("PayMongo checkout creation failed:", pmRes.status, pmJson);
    await supabase
      .from("orders")
      .update({ payment_status: "failed", status: "cancelled" })
      .eq("id", order.id);

    const detail =
      pmJson?.errors?.[0]?.detail || `PayMongo error (HTTP ${pmRes.status})`;
    return jsonResponse({ error: detail }, 502, request);
  }

  const { data: updatedRow } = await supabase
    .from("orders")
    .update({ paymongo_checkout_id: checkoutId })
    .eq("id", order.id)
    .select("*")
    .single();

  return jsonResponse(
    {
      order: updatedRow ? mapOrderRow(updatedRow) : { ...order, paymongoCheckoutId: checkoutId },
      checkoutUrl,
      checkoutId,
    },
    201,
    request,
  );
});
