import {
  broadcastRealtimeEvent,
  getCorsHeaders,
  getServiceSupabase,
  jsonResponse,
  mapOrderRow,
  normalizePhMobile,
  VALID_ORDER_MODES,
  type OrderMode,
} from "../_shared/piyo.ts";

type IncomingItem = {
  name?: string;
  qty?: number;
  price?: number;
  meta?: string;
};

const PROMO_RULES: Record<
  string,
  { type: "percent" | "flat"; value: number; minSubtotal: number }
> = {
  PIYO10: { type: "percent", value: 10, minSubtotal: 0 },
  TAGAYTAY: { type: "flat", value: 100, minSubtotal: 800 },
};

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
    customer?: string;
    phone?: string;
    scheduledFor?: string;
    promoCode?: string;
    paymentMethod?: string;
    paymentProvider?: string;
    paymentRef?: string;
    payAtCounter?: boolean;
    returnUrl?: string;
    notes?: string;
    items?: IncomingItem[];
  };
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON payload" }, 400, request);
  }

  if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 60) {
    return jsonResponse({ error: "Order must include 1–60 items" }, 400, request);
  }

  const orderType: OrderMode = VALID_ORDER_MODES.has(body.orderType as OrderMode)
    ? (body.orderType as OrderMode)
    : "Pickup";

  const customer = String(body.customer || "").trim().slice(0, 80);
  const rawPhone = String(body.phone || "").trim().slice(0, 24);
  const normalizedPhone = normalizePhMobile(rawPhone);

  if (orderType !== "Dine-In") {
    if (!customer) {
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

  const sanitizedItems = body.items.map((it) => ({
    name: String(it.name || "PIYO Dish").trim().slice(0, 120),
    qty: Math.max(1, Math.min(99, Math.round(Number(it.qty) || 1))),
    price: Math.max(1, Math.round(Number(it.price) || 0)),
    meta: it.meta ? String(it.meta).trim().slice(0, 160) : undefined,
  }));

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
  const tableNumber = body.tableNumber ? String(body.tableNumber).trim().slice(0, 24) : null;
  const scheduledFor = String(body.scheduledFor || "ASAP (Fastest)").trim().slice(0, 48);
  const notes = String(body.notes || "").trim().slice(0, 320);

  const supabase = getServiceSupabase();

  // Case 1: Dine-In QR order billed at the counter — enters Kitchen Console immediately!
  const isPayAtCounter = orderType === "Dine-In" && Boolean(body.payAtCounter);
  if (isPayAtCounter) {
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

  // Case 1b: Online Transfer with Customer Payment Reference # (cashier verifies Ref # before firing)
  const cleanedPaymentRef = String(body.paymentRef || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, " ")
    .slice(0, 48);
  const isManualRef =
    !isPayAtCounter &&
    (body.paymentProvider === "manual_ref" || Boolean(cleanedPaymentRef));

  if (isManualRef) {
    if (cleanedPaymentRef.replace(/[^A-Z0-9]/g, "").length < 6) {
      return jsonResponse(
        {
          error:
            "Please enter a valid payment reference number (at least 6 characters) for verification.",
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
        // STRICT PAYMENT-FIRST GATE:
        // Held in `pending_payment` — NEVER enters Cashier/Kitchen Dashboard until payment is confirmed received!
        status: "pending_payment",
        notes,
      })
      .select("*")
      .single();

    if (error || !row) {
      console.error("Failed to insert manual-ref order:", error);
      return jsonResponse({ error: "Could not save order" }, 500, request);
    }

    const order = mapOrderRow(row);
    // Notify payment verification listeners (NOT Kitchen active queue)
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
          "PayMongo is not configured on the server yet. Set PAYMONGO_SECRET_KEY in Supabase Edge Function secrets.",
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

  // Build exact centavo line_items matching `total` (PayMongo requires integer centavos >= 100 per line)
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
    request.headers.get("Origin") ||
    "https://mediqtechsupport-byte.github.io/PIYO-website/";
  const rawReturn =
    body.returnUrl && /^https?:\/\//i.test(body.returnUrl)
      ? body.returnUrl
      : fallbackOrigin;
  const cleanReturnBase = rawReturn.split("#")[0].split("?")[0];
  const successUrl = `${cleanReturnBase}?order=${encodeURIComponent(order.id)}&payment=success`;
  const cancelUrl = `${cleanReturnBase}?order=${encodeURIComponent(order.id)}&payment=cancelled`;

  // Prioritize customer's chosen e-wallet while keeping all supported PH channels available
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
