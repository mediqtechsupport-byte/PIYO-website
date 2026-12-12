import {
  IS_SUPABASE_LIVE,
  SUPABASE_FUNCTIONS_URL,
  SUPABASE_PUBLISHABLE_KEY,
  subscribeToSupabaseLiveEvent,
} from "./supabaseClient";
import { parseStaffApiError } from "./orderService";

export type StoreControlState = {
  soldOutDishIds: string[];
  pickupPaused: boolean;
  pickupPauseMessage: string;
  reservationsPaused: boolean;
  reservationsPauseMessage: string;
  updatedAt: string;
};

export const DEFAULT_PICKUP_PAUSE_MESSAGE =
  "Our Km. 64 kitchen is currently at peak rush. Online Pick-up orders will resume shortly — walk-in dining & Foodpanda remain available.";

export const DEFAULT_RESERVATIONS_PAUSE_MESSAGE =
  "Table reservations are temporarily paused during peak Tagaytay service. Please call 0939 637 4163 for live table availability.";

export const DEFAULT_STORE_CONTROLS: StoreControlState = {
  soldOutDishIds: [],
  pickupPaused: false,
  pickupPauseMessage: DEFAULT_PICKUP_PAUSE_MESSAGE,
  reservationsPaused: false,
  reservationsPauseMessage: DEFAULT_RESERVATIONS_PAUSE_MESSAGE,
  updatedAt: "",
};

const STORAGE_STORE_KEY = "piyo_store_controls_v1";
const STORE_CHANNEL_NAME = "piyo-store-controls-v1";
const IN_TAB_STORE_EVENT = "piyo:store-controls-updated";

function supabaseHeaders(pin?: string): HeadersInit {
  return {
    "Content-Type": "application/json",
    apikey: SUPABASE_PUBLISHABLE_KEY,
    Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
    ...(pin ? { "X-Kitchen-Pin": pin } : {}),
  };
}

function normalizeStoreState(raw?: Partial<StoreControlState> | null): StoreControlState {
  return {
    soldOutDishIds: Array.isArray(raw?.soldOutDishIds)
      ? Array.from(new Set(raw!.soldOutDishIds.map((id) => String(id).trim()).filter(Boolean)))
      : [],
    pickupPaused: Boolean(raw?.pickupPaused),
    pickupPauseMessage:
      typeof raw?.pickupPauseMessage === "string" && raw.pickupPauseMessage.trim()
        ? raw.pickupPauseMessage.trim()
        : DEFAULT_PICKUP_PAUSE_MESSAGE,
    reservationsPaused: Boolean(raw?.reservationsPaused),
    reservationsPauseMessage:
      typeof raw?.reservationsPauseMessage === "string" && raw.reservationsPauseMessage.trim()
        ? raw.reservationsPauseMessage.trim()
        : DEFAULT_RESERVATIONS_PAUSE_MESSAGE,
    updatedAt: raw?.updatedAt ? String(raw.updatedAt) : new Date().toISOString(),
  };
}

function readLocalStoreState(): StoreControlState {
  try {
    const raw = window.localStorage.getItem(STORAGE_STORE_KEY);
    if (!raw) return DEFAULT_STORE_CONTROLS;
    return normalizeStoreState(JSON.parse(raw) as Partial<StoreControlState>);
  } catch {
    return DEFAULT_STORE_CONTROLS;
  }
}

function writeLocalStoreState(state: StoreControlState) {
  try {
    window.localStorage.setItem(STORAGE_STORE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
  try {
    window.dispatchEvent(new CustomEvent(IN_TAB_STORE_EVENT));
  } catch {
    // Ignore
  }
  try {
    if (typeof BroadcastChannel !== "undefined") {
      const ch = new BroadcastChannel(STORE_CHANNEL_NAME);
      ch.postMessage({ type: "store-updated", ts: Date.now() });
      ch.close();
    }
  } catch {
    // Ignore
  }
}

export async function fetchStoreControls(): Promise<StoreControlState> {
  if (!IS_SUPABASE_LIVE) {
    return readLocalStoreState();
  }
  try {
    const res = await fetch(`${SUPABASE_FUNCTIONS_URL}/kitchen-api/store-state`, {
      headers: supabaseHeaders(),
    });
    if (!res.ok) return DEFAULT_STORE_CONTROLS;
    const data = (await res.json()) as { store?: Partial<StoreControlState> };
    return normalizeStoreState(data.store);
  } catch {
    return DEFAULT_STORE_CONTROLS;
  }
}

export async function updateStoreControls(
  patch: Partial<
    Pick<
      StoreControlState,
      | "soldOutDishIds"
      | "pickupPaused"
      | "pickupPauseMessage"
      | "reservationsPaused"
      | "reservationsPauseMessage"
    >
  >,
  pin?: string,
): Promise<StoreControlState> {
  if (!IS_SUPABASE_LIVE) {
    const cur = readLocalStoreState();
    const next = normalizeStoreState({
      ...cur,
      ...patch,
      updatedAt: new Date().toISOString(),
    });
    writeLocalStoreState(next);
    return next;
  }

  const res = await fetch(`${SUPABASE_FUNCTIONS_URL}/kitchen-api/store-state`, {
    method: "PATCH",
    headers: supabaseHeaders(pin),
    body: JSON.stringify(patch),
  });
  if (!res.ok) {
    throw await parseStaffApiError(res, "Store controls update failed");
  }
  const data = (await res.json()) as { store?: Partial<StoreControlState> };
  return normalizeStoreState(data.store);
}

export function subscribeToStoreUpdates(
  onChange: () => void,
  pollMs = 20_000,
): () => void {
  const cleanups: Array<() => void> = [];

  if (IS_SUPABASE_LIVE) {
    cleanups.push(subscribeToSupabaseLiveEvent("store-updated", () => onChange()));
  } else {
    const onStorage = (ev: StorageEvent) => {
      if (ev.key === STORAGE_STORE_KEY) onChange();
    };
    const onInTab = () => onChange();
    window.addEventListener("storage", onStorage);
    window.addEventListener(IN_TAB_STORE_EVENT, onInTab);
    cleanups.push(() => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(IN_TAB_STORE_EVENT, onInTab);
    });

    try {
      if (typeof BroadcastChannel !== "undefined") {
        const ch = new BroadcastChannel(STORE_CHANNEL_NAME);
        ch.onmessage = () => onChange();
        cleanups.push(() => {
          try {
            ch.close();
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
  cleanups.push(() => document.removeEventListener("visibilitychange", onVisibility));

  const timer = window.setInterval(onChange, Math.max(12_000, pollMs));
  cleanups.push(() => window.clearInterval(timer));

  return () => {
    cleanups.forEach((fn) => fn());
  };
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Unsupported or unreadable image file."));
    img.src = src;
  });
}

async function compressReceiptToJpeg(file: File): Promise<{
  mimeType: "image/jpeg";
  dataUrl: string;
  base64Data: string;
}> {
  if (!file || !file.type.startsWith("image/")) {
    throw new Error("Please select an image screenshot (JPG, PNG, or WebP).");
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error("Image file is too large (max 15 MB before compression).");
  }

  const rawDataUrl = await fileToDataUrl(file);
  const img = await loadImageElement(rawDataUrl);
  const maxDim = 1400;
  let width = img.naturalWidth || img.width || 800;
  let height = img.naturalHeight || img.height || 800;

  if (width > maxDim || height > maxDim) {
    const ratio = Math.min(maxDim / width, maxDim / height);
    width = Math.max(1, Math.round(width * ratio));
    height = Math.max(1, Math.round(height * ratio));
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not process receipt image in this browser.");
  }
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  let dataUrl = canvas.toDataURL("image/jpeg", 0.84);
  if (dataUrl.length > 3_500_000) {
    dataUrl = canvas.toDataURL("image/jpeg", 0.68);
  }
  const commaIdx = dataUrl.indexOf(",");
  const base64Data = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  return { mimeType: "image/jpeg", dataUrl, base64Data };
}

/**
 * Compresses & uploads an optional customer payment receipt screenshot into the strictly private
 * `payment-receipts` Supabase Storage bucket via our Edge Function.
 */
export async function uploadPaymentReceipt(
  file: File,
  kind: "pickup" | "reservation",
): Promise<{ receiptPath: string; previewUrl: string }> {
  const compressed = await compressReceiptToJpeg(file);

  if (!IS_SUPABASE_LIVE) {
    return {
      receiptPath: compressed.dataUrl,
      previewUrl: compressed.dataUrl,
    };
  }

  const res = await fetch(`${SUPABASE_FUNCTIONS_URL}/kitchen-api/receipts/upload`, {
    method: "POST",
    headers: supabaseHeaders(),
    body: JSON.stringify({
      kind,
      mimeType: compressed.mimeType,
      base64Data: compressed.base64Data,
    }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    receiptPath?: string;
    error?: string;
  };
  if (!res.ok || !data.receiptPath) {
    throw new Error(data.error || `Could not upload receipt (${res.status}).`);
  }
  return {
    receiptPath: data.receiptPath,
    previewUrl: compressed.dataUrl,
  };
}

/**
 * Requests a fresh 10-minute signed URL for a private receipt image (PIN-protected).
 */
export async function getStaffReceiptSignedUrl(
  path: string,
  pin?: string,
): Promise<string> {
  if (!IS_SUPABASE_LIVE) {
    return path;
  }
  const res = await fetch(`${SUPABASE_FUNCTIONS_URL}/kitchen-api/receipts/signed-url`, {
    method: "POST",
    headers: supabaseHeaders(pin),
    body: JSON.stringify({ path }),
  });
  if (!res.ok) {
    throw await parseStaffApiError(res, "Could not load payment receipt");
  }
  const data = (await res.json()) as { signedUrl?: string };
  if (!data.signedUrl) {
    throw new Error("Receipt image unavailable.");
  }
  return data.signedUrl;
}
