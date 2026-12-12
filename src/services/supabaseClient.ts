const RAW_URL = (import.meta.env.VITE_SUPABASE_URL || "").trim().replace(/\/+$/, "");
const RAW_KEY = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  ""
).trim();

export const SUPABASE_URL = RAW_URL;
export const SUPABASE_PUBLISHABLE_KEY = RAW_KEY;
export const SUPABASE_FUNCTIONS_URL = RAW_URL ? `${RAW_URL}/functions/v1` : "";
export const IS_SUPABASE_LIVE = Boolean(RAW_URL && RAW_KEY);

type LiveEventName = "order-updated" | "reservation-updated" | "store-updated";
type LiveListener = (payload: Record<string, unknown>) => void;

const listeners: Record<LiveEventName, Set<LiveListener>> = {
  "order-updated": new Set(),
  "reservation-updated": new Set(),
  "store-updated": new Set(),
};

let ws: WebSocket | null = null;
let heartbeatTimer: number | null = null;
let reconnectTimer: number | null = null;
let reconnectAttempt = 0;
let refCounter = 1;

function totalListeners(): number {
  return (
    listeners["order-updated"].size +
    listeners["reservation-updated"].size +
    listeners["store-updated"].size
  );
}

function buildRealtimeWsUrl(): string {
  const wsBase = SUPABASE_URL.replace(/^https:\/\//i, "wss://").replace(
    /^http:\/\//i,
    "ws://",
  );
  return `${wsBase}/realtime/v1/websocket?apikey=${encodeURIComponent(
    SUPABASE_PUBLISHABLE_KEY,
  )}&vsn=1.0.0`;
}

function stopSocketTimers() {
  if (heartbeatTimer !== null) {
    window.clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
  if (reconnectTimer !== null) {
    window.clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
}

function closeRealtimeSocket() {
  stopSocketTimers();
  if (ws) {
    try {
      ws.onclose = null;
      ws.onerror = null;
      ws.onmessage = null;
      ws.onopen = null;
      ws.close();
    } catch {
      // Ignore
    }
    ws = null;
  }
}

function ensureRealtimeSocket() {
  if (!IS_SUPABASE_LIVE || typeof window === "undefined") return;
  if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
    return;
  }

  try {
    const socket = new WebSocket(buildRealtimeWsUrl());
    ws = socket;

    socket.onopen = () => {
      reconnectAttempt = 0;
      const joinRef = String(refCounter++);
      socket.send(
        JSON.stringify({
          topic: "realtime:piyo-live-events",
          event: "phx_join",
          payload: {
            access_token: SUPABASE_PUBLISHABLE_KEY,
            config: {
              broadcast: { ack: false, self: false },
            },
          },
          ref: joinRef,
          join_ref: joinRef,
        }),
      );

      if (heartbeatTimer !== null) window.clearInterval(heartbeatTimer);
      heartbeatTimer = window.setInterval(() => {
        if (socket.readyState === WebSocket.OPEN) {
          socket.send(
            JSON.stringify({
              topic: "phoenix",
              event: "heartbeat",
              payload: {},
              ref: String(refCounter++),
            }),
          );
        }
      }, 25_000);
    };

    socket.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data)) as {
          event?: string;
          payload?: { event?: string; payload?: Record<string, unknown> };
        };
        if (msg.event === "broadcast" && msg.payload?.event) {
          const evName = msg.payload.event as LiveEventName;
          const set = listeners[evName];
          if (set) {
            const data = msg.payload.payload || {};
            set.forEach((cb) => cb(data));
          }
        }
      } catch {
        // Ignore non-JSON frames
      }
    };

    socket.onclose = () => {
      if (ws === socket) ws = null;
      if (heartbeatTimer !== null) {
        window.clearInterval(heartbeatTimer);
        heartbeatTimer = null;
      }
      if (totalListeners() > 0) {
        const delayMs = Math.min(15_000, 1000 * Math.pow(2, reconnectAttempt));
        reconnectAttempt += 1;
        reconnectTimer = window.setTimeout(() => {
          reconnectTimer = null;
          ensureRealtimeSocket();
        }, delayMs);
      }
    };

    socket.onerror = () => {
      try {
        socket.close();
      } catch {
        // Ignore
      }
    };
  } catch {
    // Graceful fallback to visibility/focus & interval sync
  }
}

/**
 * Subscribes to zero-PII instant WebSocket wake-up signals broadcast by our Supabase Edge Functions
 * (`create-checkout`, `paymongo-webhook`, `kitchen-api`) on `realtime:piyo-live-events`.
 */
export function subscribeToSupabaseLiveEvent(
  eventName: LiveEventName,
  onEvent: LiveListener,
): () => void {
  if (!IS_SUPABASE_LIVE) return () => {};
  listeners[eventName].add(onEvent);
  ensureRealtimeSocket();

  return () => {
    listeners[eventName].delete(onEvent);
    if (totalListeners() === 0) {
      closeRealtimeSocket();
    }
  };
}
