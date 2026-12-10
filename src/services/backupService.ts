import {
  IS_SUPABASE_LIVE,
  SUPABASE_FUNCTIONS_URL,
  SUPABASE_PUBLISHABLE_KEY,
} from "./supabaseClient";
import {
  getOrderGrandTotal,
  getPaymentMethodLabel,
  listOrders,
  listPendingPayments,
  parseStaffApiError,
  type KitchenOrder,
} from "./orderService";
import {
  listPendingReservationPayments,
  listReservations,
  type TableReservation,
} from "./reservationService";

export type FullBackupSnapshot = {
  exportedAt: string;
  restaurant: string;
  counts: {
    orders: number;
    paidOrders: number;
    pendingPayments: number;
    paidRevenuePhp: number;
    reservations: number;
    pendingReservationPayments?: number;
    verifiedReservationDownpaymentsPhp?: number;
    webhookEvents: number;
  };
  orders: KitchenOrder[];
  reservations: TableReservation[];
  webhookEvents: Array<Record<string, unknown>>;
};

const STORAGE_LAST_BACKUP_KEY = "piyo_last_backup_at_v1";

export function getLastBackupAt(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_LAST_BACKUP_KEY);
  } catch {
    return null;
  }
}

export function saveLastBackupAt(iso: string) {
  try {
    window.localStorage.setItem(STORAGE_LAST_BACKUP_KEY, iso);
  } catch {
    // Ignore storage errors
  }
}

export async function fetchFullBackupSnapshot(
  pin?: string,
): Promise<FullBackupSnapshot> {
  if (IS_SUPABASE_LIVE) {
    const res = await fetch(`${SUPABASE_FUNCTIONS_URL}/kitchen-api/backup`, {
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
        ...(pin ? { "X-Kitchen-Pin": pin } : {}),
      },
    });
    if (!res.ok) throw await parseStaffApiError(res, "Backup API error");
    return (await res.json()) as FullBackupSnapshot;
  }

  const [orders, pending, reservations, pendingReservations] = await Promise.all([
    listOrders(pin),
    listPendingPayments(pin),
    listReservations(pin),
    listPendingReservationPayments(pin),
  ]);
  const seen = new Set<string>();
  const allOrders = [...pending, ...orders].filter((o) => {
    if (seen.has(o.id)) return false;
    seen.add(o.id);
    return true;
  });
  const seenRes = new Set<string>();
  const allReservations = [...pendingReservations, ...reservations].filter((r) => {
    if (seenRes.has(r.id)) return false;
    seenRes.add(r.id);
    return true;
  });
  const paidOrders = allOrders.filter((o) => o.paymentStatus === "paid");
  const paidRevenuePhp = paidOrders.reduce(
    (sum, o) => sum + getOrderGrandTotal(o),
    0,
  );
  const verifiedReservationDownpaymentsPhp = allReservations
    .filter((r) => r.paymentStatus === "paid")
    .reduce((sum, r) => sum + (r.downpaymentAmount || 0), 0);

  return {
    exportedAt: new Date().toISOString(),
    restaurant: "PIYO Grill & Restaurant · Km. 64 Tagaytay",
    counts: {
      orders: allOrders.length,
      paidOrders: paidOrders.length,
      pendingPayments: pending.length,
      paidRevenuePhp,
      reservations: allReservations.length,
      pendingReservationPayments: pendingReservations.length,
      verifiedReservationDownpaymentsPhp,
      webhookEvents: 0,
    },
    orders: allOrders,
    reservations: allReservations,
    webhookEvents: [],
  };
}

function escapeCsvCell(raw: unknown): string {
  let text = raw == null ? "" : String(raw);
  // Prevent Excel CSV formula injection when cells start with =, +, -, @
  if (/^[=+\-@]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function formatPhDateStamp(date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
  return parts;
}

function formatPhDateTime(iso?: string): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleString("en-PH", {
      timeZone: "Asia/Manila",
      year: "numeric",
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function triggerFileDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadOrdersCsv(orders: KitchenOrder[]): string {
  const headers = [
    "Order #",
    "Date & Time (PH)",
    "Order Type",
    "Table #",
    "Customer",
    "Mobile #",
    "Schedule",
    "Payment Method",
    "Payment Provider",
    "Payment Status",
    "Reference #",
    "Paid At (PH)",
    "Items",
    "Subtotal (PHP)",
    "Promo Code",
    "Discount (PHP)",
    "Total (PHP)",
    "Order Status",
    "Notes",
  ];

  const rows = orders.map((o) => [
    `#${String(o.orderNumber).padStart(4, "0")}`,
    formatPhDateTime(o.createdAt),
    o.orderType,
    o.tableNumber || "",
    o.customer || "",
    o.phone || "",
    o.scheduledFor || "",
    o.paymentMethod ? getPaymentMethodLabel(o.paymentMethod) : "",
    o.paymentProvider || "",
    o.paymentStatus || "",
    o.paymentRef || "",
    formatPhDateTime(o.paidAt),
    o.items
      .map((it) => `${it.qty}x ${it.name}${it.meta ? ` (${it.meta})` : ""}`)
      .join(" | "),
    o.subtotal,
    o.promoCode || "",
    o.discountAmount || 0,
    getOrderGrandTotal(o),
    o.status,
    o.notes || "",
  ]);

  const csv = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((r) => r.map(escapeCsvCell).join(",")),
  ].join("\r\n");

  const filename = `piyo-sales-orders-${formatPhDateStamp()}.csv`;
  // UTF-8 BOM so Microsoft Excel renders ₱ and Filipino names cleanly
  triggerFileDownload(
    new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" }),
    filename,
  );
  saveLastBackupAt(new Date().toISOString());
  return filename;
}

export function downloadReservationsCsv(
  reservations: TableReservation[],
): string {
  const headers = [
    "Booking Code",
    "Created At (PH)",
    "Guest Name",
    "Mobile #",
    "Email",
    "Visit Date",
    "Time Slot",
    "Party Size",
    "Occasion",
    "Pre-Order Items",
    "Pre-Order Total (PHP)",
    "50% Downpayment (PHP)",
    "Remaining Balance (PHP)",
    "Payment Method",
    "Payment Status",
    "Reference #",
    "Downpayment Paid At (PH)",
    "Assigned Table",
    "Status",
    "Notified Via",
    "Notes",
  ];

  const rows = reservations.map((r) => [
    r.bookingCode,
    formatPhDateTime(r.createdAt),
    r.guestName,
    r.phone,
    r.email || "",
    r.visitDate,
    r.timeSlot,
    r.partySize,
    r.occasion,
    (r.preorderItems || [])
      .map((it) => `${it.qty}x ${it.name}${it.meta ? ` (${it.meta})` : ""}`)
      .join(" | "),
    r.preorderTotal || 0,
    r.downpaymentAmount || 0,
    r.remainingBalance || 0,
    r.paymentMethod ? getPaymentMethodLabel(r.paymentMethod) : "",
    r.paymentStatus || "",
    r.paymentRef || "",
    formatPhDateTime(r.downpaymentPaidAt),
    r.assignedTable || "",
    r.status,
    r.notifiedVia || "",
    r.notes || "",
  ]);

  const csv = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((r) => r.map(escapeCsvCell).join(",")),
  ].join("\r\n");

  const filename = `piyo-reservations-${formatPhDateStamp()}.csv`;
  triggerFileDownload(
    new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" }),
    filename,
  );
  saveLastBackupAt(new Date().toISOString());
  return filename;
}

export function downloadFullJsonBackup(snapshot: FullBackupSnapshot): string {
  const filename = `piyo-full-backup-${formatPhDateStamp()}.json`;
  const json = JSON.stringify(snapshot, null, 2);
  triggerFileDownload(
    new Blob([json], { type: "application/json;charset=utf-8;" }),
    filename,
  );
  saveLastBackupAt(new Date().toISOString());
  return filename;
}
