import {
  broadcastRealtimeEvent,
  buildCustomerOrderSms,
  getCorsHeaders,
  getServiceSupabase,
  jsonResponse,
  mapOrderRow,
  sendSemaphoreSms,
  verifyPaymongoWebhookSignature,
} from "../_shared/piyo.ts";

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: getCorsHeaders(request) });
  }
  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405, request);
  }

  const webhookSecret = Deno.env.get("PAYMONGO_WEBHOOK_SECRET")?.trim() || "";
  const paymongoSecret = Deno.env.get("PAYMONGO_SECRET_KEY")?.trim() || "";
  const isLiveMode = paymongoSecret.startsWith("sk_live_");

  // MUST read raw body text BEFORE JSON.parse for exact PayMongo HMAC verification
  const rawBody = await request.text();
  const signatureHeader = request.headers.get("Paymongo-Signature");

  const valid = await verifyPaymongoWebhookSignature(
    rawBody,
    signatureHeader,
    webhookSecret,
    isLiveMode,
  );
  if (!valid) {
    console.error("Rejected PayMongo webhook: invalid signature");
    return jsonResponse({ error: "Invalid Paymongo-Signature" }, 401, request);
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ error: "Invalid JSON" }, 400, request);
  }

  const eventData = (payload.data || {}) as Record<string, unknown>;
  const eventId = String(eventData.id || "");
  const eventAttrs = (eventData.attributes || {}) as Record<string, unknown>;
  const eventType = String(eventAttrs.type || "");
  const resource = (eventAttrs.data || {}) as Record<string, unknown>;
  const resourceId = String(resource.id || "");
  const resourceAttrs = (resource.attributes || {}) as Record<string, unknown>;

  if (!eventId || !eventType) {
    return jsonResponse({ error: "Missing event id/type" }, 400, request);
  }

  const supabase = getServiceSupabase();

  // Idempotency guard: ignore duplicate retries from PayMongo
  const { data: alreadySeen } = await supabase
    .from("paymongo_webhook_events")
    .select("event_id")
    .eq("event_id", eventId)
    .maybeSingle();

  if (alreadySeen) {
    return jsonResponse({ received: true, duplicate: true }, 200, request);
  }

  if (eventType === "checkout_session.payment.paid") {
    const metadata = (resourceAttrs.metadata || {}) as Record<string, unknown>;
    const metaOrderId = metadata.order_id ? String(metadata.order_id) : null;
    const payments = Array.isArray(resourceAttrs.payments)
      ? (resourceAttrs.payments as Array<Record<string, unknown>>)
      : [];
    const firstPayment = payments[0] || {};
    const paymentId = firstPayment.id ? String(firstPayment.id) : resourceId;
    const firstPayAttrs = (firstPayment.attributes || {}) as Record<string, unknown>;
    const sourceObj = (firstPayAttrs.source || {}) as Record<string, unknown>;
    const paidMethod = String(
      sourceObj.type || resourceAttrs.payment_method_used || "paymongo",
    ).toLowerCase();

    // Locate the matching order by order_id metadata OR paymongo_checkout_id
    let existingRow: Record<string, unknown> | null = null;
    if (metaOrderId) {
      const { data } = await supabase
        .from("orders")
        .select("*")
        .eq("id", metaOrderId)
        .maybeSingle();
      existingRow = data;
    }
    if (!existingRow && resourceId) {
      const { data } = await supabase
        .from("orders")
        .select("*")
        .eq("paymongo_checkout_id", resourceId)
        .maybeSingle();
      existingRow = data;
    }

    if (!existingRow) {
      console.warn("PayMongo webhook paid event had no matching order:", resourceId);
      await supabase.from("paymongo_webhook_events").insert({
        event_id: eventId,
        event_type: eventType,
      });
      return jsonResponse({ received: true, unmatched: true }, 200, request);
    }

    const nowIso = new Date().toISOString();
    const nextStatus =
      existingRow.status === "pending_payment" ? "new" : String(existingRow.status);

    const { data: updatedRow, error: updateErr } = await supabase
      .from("orders")
      .update({
        payment_status: "paid",
        payment_method: paidMethod,
        paymongo_payment_id: paymentId,
        payment_ref: paymentId,
        paid_at: existingRow.paid_at || nowIso,
        status: nextStatus,
      })
      .eq("id", String(existingRow.id))
      .select("*")
      .single();

    if (updateErr || !updatedRow) {
      console.error("Failed to mark order paid:", updateErr);
      return jsonResponse({ error: "Database update failed" }, 500, request);
    }

    await supabase.from("paymongo_webhook_events").insert({
      event_id: eventId,
      event_type: eventType,
      order_id: String(updatedRow.id),
    });

    const order = mapOrderRow(updatedRow);

    // 1. Instant WebSocket wake-up to Kitchen tablet + Customer phone (<150ms)
    await broadcastRealtimeEvent("order-updated", {
      orderId: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      paymentStatus: order.paymentStatus,
    });

    // 2. Automatic Semaphore PH SMS confirmation to customer's required mobile #
    if (order.phone && order.smsNotifiedStatus !== "new") {
      const smsMsg = buildCustomerOrderSms(order, "new");
      const smsRes = await sendSemaphoreSms(order.phone, smsMsg);
      if (smsRes.sent) {
        await supabase
          .from("orders")
          .update({
            sms_notified_status: "new",
            sms_notified_at: new Date().toISOString(),
            sms_notified_via: "Auto",
          })
          .eq("id", order.id);
      }
    }

    return jsonResponse({ received: true, orderId: order.id }, 200, request);
  }

  // Record other events (e.g. payment.failed) safely for idempotency
  await supabase.from("paymongo_webhook_events").insert({
    event_id: eventId,
    event_type: eventType,
  });

  return jsonResponse({ received: true }, 200, request);
});
