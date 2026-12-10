import {
  IS_SUPABASE_LIVE,
  SUPABASE_FUNCTIONS_URL,
  SUPABASE_PUBLISHABLE_KEY,
  subscribeToSupabaseLiveEvent,
} from "./supabaseClient";
import { parseStaffApiError } from "./orderService";

export type ReservationStatus =
  | "pending"
  | "confirmed"
  | "seated"
  | "completed"
  | "cancelled";

export type NotificationChannel = "SMS" | "Email" | "Copy" | "Auto";

export type TableReservation = {
  id: string;
  bookingNumber: number;
  bookingCode: string;
  guestName: string;
  phone: string;
  email?: string;
  visitDate: string;
  timeSlot: string;
  partySize: string;
  occasion: string;
  notes: string;
  assignedTable?: string;
  notifiedAt?: string;
  notifiedVia?: NotificationChannel;
  status: ReservationStatus;
  createdAt: string;
  updatedAt: string;
};

export type CreateReservationPayload = {
  guestName: string;
  phone: string;
  email?: string;
  visitDate: string;
  timeSlot: string;
  partySize: string;
  occasion: string;
  notes?: string;
  websiteUrl?: string;
  formFillMs?: number;
};

const STORAGE_RESERVATIONS_KEY = "piyo_table_reservations_v1";
const STORAGE_BOOKING_COUNTER_KEY = "piyo_table_reservation_counter_v1";
const STORAGE_CUSTOMER_LAST_RES_KEY = "piyo_customer_last_reservation_v1";
const RESERVATIONS_CHANNEL_NAME = "piyo_reservations_channel_v1";
const IN_TAB_EVENT_NAME = "piyo:reservations-updated";
const PIYO_MAPS_SHORT_URL =
  "https://www.google.com/maps/search/?api=1&query=14.088086,120.906166";

const NOTIFY_WEBHOOK_URL = (
  import.meta.env.VITE_RESERVATION_NOTIFY_WEBHOOK_URL || ""
).trim();

export const IS_AUTO_NOTIFY_WEBHOOK_ENABLED = Boolean(
  NOTIFY_WEBHOOK_URL || IS_SUPABASE_LIVE,
);

function supabaseHeaders(pin?: string): HeadersInit {
  return {
    "Content-Type": "application/json",
    apikey: SUPABASE_PUBLISHABLE_KEY,
    Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
    ...(pin ? { "X-Kitchen-Pin": pin } : {}),
  };
}

function readLocalReservations(): TableReservation[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_RESERVATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as TableReservation[]) : [];
  } catch {
    return [];
  }
}

function writeLocalReservations(list: TableReservation[]) {
  try {
    window.localStorage.setItem(STORAGE_RESERVATIONS_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
  notifyReservationSubscribers();
}

function nextBookingNumber(): number {
  try {
    const current = Number(
      window.localStorage.getItem(STORAGE_BOOKING_COUNTER_KEY) || "100",
    );
    const next = Number.isFinite(current) && current >= 100 ? current + 1 : 101;
    window.localStorage.setItem(STORAGE_BOOKING_COUNTER_KEY, String(next));
    return next;
  } catch {
    return Math.floor(101 + Math.random() * 800);
  }
}

function notifyReservationSubscribers() {
  try {
    window.dispatchEvent(new CustomEvent(IN_TAB_EVENT_NAME));
  } catch {
    // Ignore
  }
  try {
    if (typeof BroadcastChannel !== "undefined") {
      const ch = new BroadcastChannel(RESERVATIONS_CHANNEL_NAME);
      ch.postMessage({ type: "updated", ts: Date.now() });
      ch.close();
    }
  } catch {
    // Ignore
  }
}

export function getSavedCustomerReservationId(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_CUSTOMER_LAST_RES_KEY);
  } catch {
    return null;
  }
}

export function saveCustomerReservationId(id: string | null) {
  try {
    if (!id) {
      window.localStorage.removeItem(STORAGE_CUSTOMER_LAST_RES_KEY);
    } else {
      window.localStorage.setItem(STORAGE_CUSTOMER_LAST_RES_KEY, id);
    }
  } catch {
    // Ignore
  }
}

export function getBookingCodeFromUrl(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get("booking")?.trim();
    return raw || null;
  } catch {
    return null;
  }
}

export async function createReservation(
  payload: CreateReservationPayload,
  pin?: string,
): Promise<TableReservation> {
  if (IS_SUPABASE_LIVE) {
    const res = await fetch(`${SUPABASE_FUNCTIONS_URL}/kitchen-api/reservations`, {
      method: "POST",
      headers: supabaseHeaders(pin),
      body: JSON.stringify(payload),
    });
    const data = (await res.json().catch(() => ({}))) as {
      reservation?: TableReservation;
      error?: string;
    };
    if (!res.ok || !data.reservation) {
      throw new Error(data.error || `Reservation error (${res.status})`);
    }
    saveCustomerReservationId(data.reservation.id);
    return data.reservation;
  }

  const num = nextBookingNumber();
  const nowIso = new Date().toISOString();
  const reservation: TableReservation = {
    id: `res_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    bookingNumber: num,
    bookingCode: `RES-${String(num).padStart(4, "0")}`,
    guestName: payload.guestName.trim(),
    phone: payload.phone.trim(),
    email: (payload.email || "").trim() || undefined,
    visitDate: payload.visitDate.trim(),
    timeSlot: payload.timeSlot.trim() || "Lunch (12:00 PM)",
    partySize: payload.partySize.trim() || "1–2 Guests",
    occasion: payload.occasion.trim() || "General Dining",
    notes: (payload.notes || "").trim(),
    status: "pending",
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const existing = readLocalReservations();
  writeLocalReservations([reservation, ...existing]);
  saveCustomerReservationId(reservation.id);
  return reservation;
}

export async function listReservations(pin?: string): Promise<TableReservation[]> {
  if (IS_SUPABASE_LIVE) {
    const res = await fetch(`${SUPABASE_FUNCTIONS_URL}/kitchen-api/reservations`, {
      headers: supabaseHeaders(pin),
    });
    if (!res.ok) throw await parseStaffApiError(res, "Reservations API error");
    const data = (await res.json()) as { reservations: TableReservation[] };
    return data.reservations || [];
  }

  return readLocalReservations().sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export async function getReservationById(
  id: string,
): Promise<TableReservation | null> {
  if (IS_SUPABASE_LIVE) {
    const res = await fetch(
      `${SUPABASE_FUNCTIONS_URL}/kitchen-api/reservations/${encodeURIComponent(id)}`,
      { headers: supabaseHeaders() },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { reservation: TableReservation };
    return data.reservation || null;
  }

  const all = readLocalReservations();
  return all.find((r) => r.id === id) || null;
}

export async function findReservationByCodeOrPhone(
  query: string,
): Promise<TableReservation | null> {
  if (IS_SUPABASE_LIVE) {
    const res = await fetch(
      `${SUPABASE_FUNCTIONS_URL}/kitchen-api/reservations/lookup?q=${encodeURIComponent(query)}`,
      { headers: supabaseHeaders() },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { reservation: TableReservation | null };
    return data.reservation || null;
  }

  const cleaned = query.trim().toUpperCase().replace(/^#/, "");
  const digits = query.replace(/\D/g, "");
  if (!cleaned && digits.length < 4) return null;
  const all = await listReservations();
  return (
    all.find((r) => {
      if (cleaned && r.bookingCode.toUpperCase() === cleaned) return true;
      if (cleaned && String(r.bookingNumber) === cleaned) return true;
      if (digits.length >= 7) {
        const resDigits = r.phone.replace(/\D/g, "");
        return resDigits.endsWith(digits.slice(-9)) || resDigits === digits;
      }
      return false;
    }) || null
  );
}

export async function updateReservationStatus(
  id: string,
  status: ReservationStatus,
  extra?: { assignedTable?: string },
  pin?: string,
): Promise<TableReservation | null> {
  if (IS_SUPABASE_LIVE) {
    const res = await fetch(
      `${SUPABASE_FUNCTIONS_URL}/kitchen-api/reservations/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: supabaseHeaders(pin),
        body: JSON.stringify({ status, ...(extra || {}) }),
      },
    );
    if (!res.ok) {
      if (res.status === 401 || res.status === 429) {
        throw await parseStaffApiError(res, "Reservation update error");
      }
      return null;
    }
    const data = (await res.json()) as { reservation: TableReservation };
    return data.reservation || null;
  }

  const all = readLocalReservations();
  let updatedItem: TableReservation | null = null;
  const next = all.map((r) => {
    if (r.id !== id) return r;
    const assignedTable =
      extra && typeof extra.assignedTable === "string"
        ? extra.assignedTable.trim()
        : r.assignedTable;
    const resetNotified =
      status !== r.status && (status === "confirmed" || status === "cancelled");
    updatedItem = {
      ...r,
      status,
      assignedTable: assignedTable || undefined,
      notifiedAt: resetNotified ? undefined : r.notifiedAt,
      notifiedVia: resetNotified ? undefined : r.notifiedVia,
      updatedAt: new Date().toISOString(),
    };
    return updatedItem;
  });
  if (updatedItem) {
    writeLocalReservations(next);
    if (
      NOTIFY_WEBHOOK_URL &&
      (status === "confirmed" || status === "cancelled")
    ) {
      const target = updatedItem as TableReservation;
      void fetch(NOTIFY_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event: `reservation.${status}`,
          reservation: target,
          message: buildOwnerGuestMessage(target, status),
        }),
      })
        .then((res) => {
          if (res.ok) {
            void markReservationNotified(target.id, "Auto");
          }
        })
        .catch(() => {
          // Owner still has instant 1-tap SMS / Email fallback in Dashboard
        });
    }
  }
  return updatedItem;
}

export async function markReservationNotified(
  id: string,
  via: NotificationChannel,
  pin?: string,
): Promise<TableReservation | null> {
  if (IS_SUPABASE_LIVE) {
    const res = await fetch(
      `${SUPABASE_FUNCTIONS_URL}/kitchen-api/reservations/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: supabaseHeaders(pin),
        body: JSON.stringify({ notifiedVia: via }),
      },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { reservation: TableReservation };
    return data.reservation || null;
  }

  const all = readLocalReservations();
  let updatedItem: TableReservation | null = null;
  const nowIso = new Date().toISOString();
  const next = all.map((r) => {
    if (r.id !== id) return r;
    updatedItem = {
      ...r,
      notifiedAt: nowIso,
      notifiedVia: via,
      updatedAt: nowIso,
    };
    return updatedItem;
  });
  if (updatedItem) {
    writeLocalReservations(next);
  }
  return updatedItem;
}

export async function clearFinishedReservations(): Promise<void> {
  if (IS_SUPABASE_LIVE) return;
  const activeOnly = readLocalReservations().filter(
    (r) => r.status !== "completed" && r.status !== "cancelled",
  );
  writeLocalReservations(activeOnly);
}

export function subscribeToReservationUpdates(
  onChange: () => void,
  pollIntervalMs = 3000,
): () => void {
  const cleanups: Array<() => void> = [];

  if (IS_SUPABASE_LIVE) {
    cleanups.push(
      subscribeToSupabaseLiveEvent("reservation-updated", () => onChange()),
    );
  } else {
    const onStorage = (ev: StorageEvent) => {
      if (ev.key === STORAGE_RESERVATIONS_KEY) onChange();
    };
    const onInTab = () => onChange();
    window.addEventListener("storage", onStorage);
    window.addEventListener(IN_TAB_EVENT_NAME, onInTab);
    cleanups.push(() => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(IN_TAB_EVENT_NAME, onInTab);
    });

    try {
      if (typeof BroadcastChannel !== "undefined") {
        const channel = new BroadcastChannel(RESERVATIONS_CHANNEL_NAME);
        channel.onmessage = () => onChange();
        cleanups.push(() => {
          try {
            channel.close();
          } catch {
            // Ignore
          }
        });
      }
    } catch {
      // Ignore
    }
  }

  const onVisibility = () => {
    if (document.visibilityState === "visible") onChange();
  };
  document.addEventListener("visibilitychange", onVisibility);
  cleanups.push(() =>
    document.removeEventListener("visibilitychange", onVisibility),
  );

  const effectivePoll = IS_SUPABASE_LIVE
    ? Math.max(12_000, pollIntervalMs)
    : pollIntervalMs;
  const timer = window.setInterval(onChange, effectivePoll);
  cleanups.push(() => window.clearInterval(timer));

  return () => {
    cleanups.forEach((fn) => fn());
  };
}

export function formatReservationDate(dateIso: string): string {
  if (!dateIso) return "Upcoming visit";
  const parts = dateIso.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return dateIso;
  }
  const [y, m, d] = parts;
  const dt = new Date(y, m - 1, d);
  if (Number.isNaN(dt.getTime())) return dateIso;
  return dt.toLocaleDateString("en-PH", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function buildOwnerGuestMessage(
  res: TableReservation,
  kind: "confirmed" | "cancelled" = "confirmed",
  overrideTable?: string,
): string {
  const tableLabel = (overrideTable ?? res.assignedTable ?? "").trim();
  const formattedDate = formatReservationDate(res.visitDate);

  if (kind === "cancelled") {
    return [
      `Hello ${res.guestName}, this is PIYO Grill & Restaurant Tagaytay regarding your table inquiry (#${res.bookingCode}) for ${formattedDate} · ${res.timeSlot}.`,
      `Unfortunately we are unable to accommodate that time slot right now. Please reply to this message or call us at 0939 637 4163 so we can arrange another time for you!`,
    ].join("\n\n");
  }

  return [
    `Hello ${res.guestName}! Your table reservation at PIYO Grill & Restaurant Tagaytay is CONFIRMED.`,
    `Booking Ref: #${res.bookingCode}`,
    `Date & Time: ${formattedDate} · ${res.timeSlot}`,
    `Party Size: ${res.partySize}${res.occasion ? ` (${res.occasion})` : ""}`,
    tableLabel ? `Assigned Table: ${tableLabel}` : null,
    `Location: Km. 64, Tagaytay–Nasugbu Hwy, Brgy. Bagong Tubig, Tagaytay City`,
    `Directions: ${PIYO_MAPS_SHORT_URL}`,
    `We look forward to welcoming you! For updates, text or call 0939 637 4163.`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function buildOwnerSmsHref(
  res: TableReservation,
  kind: "confirmed" | "cancelled" = "confirmed",
  overrideTable?: string,
): string {
  const cleanedPhone = res.phone.replace(/\s+/g, "");
  if (!cleanedPhone) return "";
  return `sms:${cleanedPhone}?body=${encodeURIComponent(
    buildOwnerGuestMessage(res, kind, overrideTable),
  )}`;
}

export function buildOwnerEmailHref(
  res: TableReservation,
  kind: "confirmed" | "cancelled" = "confirmed",
  overrideTable?: string,
): string {
  if (!res.email) return "";
  const subject =
    kind === "cancelled"
      ? `PIYO Tagaytay Table Reservation Update (#${res.bookingCode})`
      : `Confirmed: Your Table at PIYO Grill & Restaurant Tagaytay (#${res.bookingCode})`;
  return `mailto:${encodeURIComponent(res.email)}?subject=${encodeURIComponent(
    subject,
  )}&body=${encodeURIComponent(buildOwnerGuestMessage(res, kind, overrideTable))}`;
}

export function getReservationStatusDisplay(status: ReservationStatus): {
  label: string;
  customerMessage: string;
  badgeClass: string;
} {
  switch (status) {
    case "pending":
      return {
        label: "Pending Confirmation",
        customerMessage:
          "Sent to PIYO Tagaytay concierge. You can close this page — we will text or email your confirmation shortly.",
        badgeClass: "border-[#DFB96F]/45 bg-[#DFB96F]/15 text-[#DFB96F]",
      };
    case "confirmed":
      return {
        label: "Confirmed",
        customerMessage:
          "Your table is officially confirmed! Show this pass or our confirmation SMS upon arrival at Km. 64.",
        badgeClass: "border-emerald-400/45 bg-emerald-500/15 text-emerald-300",
      };
    case "seated":
      return {
        label: "Seated",
        customerMessage: "Welcome to PIYO Grill & Restaurant! Enjoy your meal.",
        badgeClass: "border-sky-400/45 bg-sky-500/15 text-sky-200",
      };
    case "completed":
      return {
        label: "Completed",
        customerMessage: "Thank you for dining with us at PIYO Tagaytay!",
        badgeClass: "border-white/15 bg-white/10 text-[#CDD9D0]",
      };
    case "cancelled":
      return {
        label: "Cancelled",
        customerMessage:
          "This reservation was cancelled. You may submit a new booking anytime.",
        badgeClass: "border-rose-400/40 bg-rose-500/15 text-rose-300",
      };
  }
}
