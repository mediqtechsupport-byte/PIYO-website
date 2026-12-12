import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import QRCode from "qrcode";
import {
  Bell,
  BellOff,
  Calendar,
  Check,
  ChefHat,
  Clock,
  Copy,
  Database,
  Download,
  FileSpreadsheet,
  Flame,
  Lock,
  Mail,
  MessageSquare,
  Phone,
  Printer,
  QrCode,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Store,
  Trash2,
  Users,
  UtensilsCrossed,
  Wallet,
  X,
  XCircle,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Plus,
  SlidersHorizontal,
  TrendingUp,
  Image as ImageIcon,
  PauseCircle,
  Loader2,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { KitchenStoreControls } from "@/components/KitchenStoreControls";
import {
  KitchenKpiCard,
  KitchenSegmentedTabs,
  KitchenStatusPill,
  KitchenSwitch,
  KitchenTableFrame,
  type StatusTone,
} from "@/components/ui/kitchen-primitives";
import { cn } from "@/lib/utils";
import {
  DEFAULT_STORE_CONTROLS,
  fetchStoreControls,
  getStaffReceiptSignedUrl,
  subscribeToStoreUpdates,
  updateStoreControls,
  type StoreControlState,
} from "@/services/storeControlService";
import {
  downloadFullJsonBackup,
  downloadOrdersCsv,
  downloadReservationsCsv,
  fetchFullBackupSnapshot,
  getLastBackupAt,
  type FullBackupSnapshot,
} from "@/services/backupService";
import {
  buildCustomerOrderSmsHref,
  clearLocalCompletedOrders,
  confirmPaymentReceived,
  createCheckoutOrder,
  fetchSignedTableQrs,
  FIXED_TABLE_COUNT,
  formatKitchenAuthError,
  getLiveBackendCapabilities,
  getOrderGrandTotal,
  getOrderSmsStageLabel,
  getOrderStatusDisplay,
  getPaymentMethodLabel,
  IS_SUPABASE_LIVE,
  listOrders,
  listPendingPayments,
  markOrderSmsNotified,
  normalizePhMobile,
  playKitchenBell,
  rejectUnpaidOrder,
  sendAutoCustomerSms,
  subscribeToOrderUpdates,
  updateOrderStatus,
  type KitchenOrder,
  type LiveBackendCapabilities,
  type OrderStatus,
  type SignedTableQr,
} from "@/services/orderService";
import {
  buildOwnerEmailHref,
  buildOwnerGuestMessage,
  buildOwnerSmsHref,
  clearFinishedReservations,
  confirmReservationDownpayment,
  createReservation,
  formatReservationDate,
  getReservationStatusDisplay,
  listPendingReservationPayments,
  listReservations,
  markReservationNotified,
  rejectReservationDownpayment,
  subscribeToReservationUpdates,
  updateReservationStatus,
  type NotificationChannel,
  type ReservationStatus,
  type TableReservation,
} from "@/services/reservationService";

const SESSION_PIN_KEY = "piyo_kitchen_pin_v1";
const STORAGE_PAPER_KEY = "piyo_receipt_paper_mm_v1";
const DEFAULT_LOCAL_PIN = "2025";

type KitchenTab = "orders" | "payments" | "reservations" | "controls" | "qr";

function getKitchenTabFromHash(): KitchenTab {
  if (typeof window === "undefined") return "orders";
  const hash = window.location.hash.toLowerCase();
  if (hash.startsWith("#kitchen/qr")) return "qr";
  if (hash.startsWith("#kitchen/controls") || hash.startsWith("#kitchen/menu")) {
    return "controls";
  }
  if (hash.startsWith("#kitchen/payments")) return "payments";
  if (
    hash.startsWith("#kitchen/reservations") ||
    hash.startsWith("#kitchen/bookings")
  ) {
    return "reservations";
  }
  return "orders";
}

function getManilaDateKey(input: string | number | Date): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Manila",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(input));
  } catch {
    return new Date(input).toISOString().slice(0, 10);
  }
}

function formatManilaTodayLabel(nowMs: number): string {
  try {
    return new Intl.DateTimeFormat("en-PH", {
      timeZone: "Asia/Manila",
      weekday: "short",
      month: "short",
      day: "numeric",
    }).format(new Date(nowMs));
  } catch {
    return "Today";
  }
}

type ReceiptPaperMm = 58 | 80;

function formatPeso(amount: number) {
  return `₱${Math.round(amount).toLocaleString("en-US")}`;
}

function formatElapsed(iso: string, nowMs: number) {
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(iso).getTime()) / 1000));
  if (diffSec < 45) return "Just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return `${hrs}h ${rem}m ago`;
}

function escapeHtml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function printKitchenChit(order: KitchenOrder, paperMm: ReceiptPaperMm = 80) {
  const win = window.open("", "_blank", "width=420,height=680");
  if (!win) return;

  const isNarrow = paperMm === 58;
  const rows = order.items
    .map(
      (it) =>
        `<tr>
          <td class="item-col">
            <strong>${it.qty}x ${escapeHtml(it.name)}</strong>${
              it.meta ? `<div class="meta">${escapeHtml(it.meta)}</div>` : ""
            }
          </td>
          <td class="price-col">${formatPeso(it.qty * it.price)}</td>
        </tr>`,
    )
    .join("");

  const orderNo = String(order.orderNumber).padStart(4, "0");
  const grandTotal = getOrderGrandTotal(order);

  win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>PIYO Receipt #${orderNo} (${paperMm}mm)</title>
  <style id="dynamic-page-style">
    @page { size: ${paperMm}mm 150mm; margin: 0; }
  </style>
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #e9e4d9;
      color: #111;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 10px 14px;
      background: #08130B;
      color: #FAF6EC;
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 12px;
    }
    .toolbar-group { display: flex; align-items: center; gap: 6px; }
    .btn {
      border: 1px solid rgba(223, 185, 111, 0.4);
      background: rgba(255, 255, 255, 0.08);
      color: #FAF6EC;
      border-radius: 999px;
      padding: 5px 11px;
      font-size: 11px;
      font-weight: 700;
      cursor: pointer;
    }
    .btn.active, .btn.primary {
      background: #DFB96F;
      color: #08130B;
      border-color: #DFB96F;
    }
    .stage {
      display: flex;
      justify-content: center;
      padding: 16px 10px 24px;
    }
    .receipt {
      width: ${paperMm}mm;
      background: #fff;
      padding: ${isNarrow ? "3.5mm 3mm 5mm" : "4.5mm 4mm 6mm"};
      font-size: ${isNarrow ? "10.5px" : "12.5px"};
      line-height: 1.42;
      box-shadow: 0 12px 30px rgba(0, 0, 0, 0.16);
    }
    .center { text-align: center; }
    .brand { font-size: ${isNarrow ? "13px" : "15.5px"}; font-weight: 800; letter-spacing: 0.04em; }
    .sub { font-size: ${isNarrow ? "9.5px" : "11px"}; letter-spacing: 0.08em; }
    hr { border: none; border-top: 1px dashed #222; margin: ${isNarrow ? "6px 0" : "8px 0"}; }
    table { width: 100%; border-collapse: collapse; }
    .item-col { padding: 3px 6px 3px 0; vertical-align: top; word-break: break-word; }
    .price-col { padding: 3px 0; text-align: right; vertical-align: top; white-space: nowrap; font-weight: 700; }
    .meta { font-size: ${isNarrow ? "9px" : "10.5px"}; color: #444; margin-top: 1px; }
    .row { display: flex; justify-content: space-between; gap: 6px; }
    .total { font-size: ${isNarrow ? "13px" : "15px"}; font-weight: 800; }
    .notes { font-size: ${isNarrow ? "10px" : "11.5px"}; background: #f4f4f4; padding: 4px 5px; border-radius: 3px; }
    .foot { font-size: ${isNarrow ? "9.5px" : "10.5px"}; margin-top: 4px; }

    @media print {
      html, body {
        background: #fff !important;
        width: var(--paper-mm, ${paperMm}mm) !important;
        height: auto !important;
        overflow: visible !important;
      }
      .no-print { display: none !important; }
      .stage { display: block; padding: 0; margin: 0; }
      .receipt {
        width: var(--paper-mm, ${paperMm}mm) !important;
        box-shadow: none !important;
        margin: 0 !important;
      }
    }
  </style>
</head>
<body>
  <div class="toolbar no-print">
    <div class="toolbar-group">
      <span>Roll:</span>
      <button type="button" id="btn-58" class="btn ${isNarrow ? "active" : ""}" onclick="setRoll(58)">58mm</button>
      <button type="button" id="btn-80" class="btn ${!isNarrow ? "active" : ""}" onclick="setRoll(80)">80mm</button>
    </div>
    <button type="button" class="btn primary" onclick="fitAndPrint()">Print Receipt</button>
  </div>

  <div class="stage">
    <div id="receipt" class="receipt">
      <div class="center">
        <div class="brand">PIYO GRILL &amp; RESTAURANT</div>
        <div class="sub">KITCHEN ORDER TICKET</div>
      </div>
      <hr />
      <div class="row">
        <strong>ORDER #${orderNo}</strong>
        <strong>${escapeHtml(order.orderType.toUpperCase())}</strong>
      </div>
      ${
        order.customer
          ? `<div>Guest / Table: <strong>${escapeHtml(order.customer)}</strong></div>`
          : ""
      }
      ${
        order.phone
          ? `<div>Mobile: <strong>${escapeHtml(order.phone)}</strong></div>`
          : ""
      }
      ${
        order.paymentStatus === "paid"
          ? `<div>Paid: <strong>${escapeHtml(
              order.paymentMethod?.toLowerCase() === "counter"
                ? "Counter"
                : getPaymentMethodLabel(order.paymentMethod),
            )}${
              order.paymentRef ? ` (Ref #: ${escapeHtml(order.paymentRef)} · VERIFIED)` : ""
            }</strong></div>`
          : order.paymentRef
            ? `<div>Payment: <strong>${escapeHtml(getPaymentMethodLabel(order.paymentMethod))} — VERIFY REF #: ${escapeHtml(order.paymentRef)}</strong></div>`
            : `<div>Payment: <strong>${
                order.paymentStatus === "pending"
                  ? "Awaiting Payment"
                  : "Pay at Counter"
              }</strong></div>`
      }
      ${
        order.scheduledFor
          ? `<div>Schedule: ${escapeHtml(order.scheduledFor)}</div>`
          : ""
      }
      <div style="font-size:${isNarrow ? "9.5px" : "11px"};">${escapeHtml(
        new Date(order.createdAt).toLocaleString("en-PH"),
      )}</div>
      <hr />
      <table>${rows}</table>
      <hr />
      ${
        (order.discountAmount || 0) > 0
          ? `<div class="row"><span>Subtotal</span><span>${formatPeso(order.subtotal)}</span></div>`
          : ""
      }
      ${
        (order.discountAmount || 0) > 0
          ? `<div class="row"><span>Voucher (${escapeHtml(order.promoCode || "OFF")})</span><span>-${formatPeso(order.discountAmount || 0)}</span></div>`
          : ""
      }
      <div class="row total">
        <span>TOTAL</span>
        <span>${formatPeso(grandTotal)}</span>
      </div>
      ${
        order.notes
          ? `<hr /><div class="notes"><strong>NOTE:</strong> ${escapeHtml(order.notes)}</div>`
          : ""
      }
      <hr />
      <div class="center foot">Km. 64, Tagaytay–Nasugbu Hwy</div>
      <div class="center foot"><strong>SALAMAT PO · PIYO</strong></div>
    </div>
  </div>

  <script>
    var currentMm = ${paperMm};
    function applyExactPageSize() {
      var el = document.getElementById("receipt");
      if (!el) return;
      document.documentElement.style.setProperty("--paper-mm", currentMm + "mm");
      el.style.width = currentMm + "mm";
      el.style.padding = currentMm === 58 ? "3.5mm 3mm 5mm" : "4.5mm 4mm 6mm";
      el.style.fontSize = currentMm === 58 ? "10.5px" : "12.5px";
      var rect = el.getBoundingClientRect();
      // Convert exact CSS pixels (96dpi) to mm + 4mm cut feed allowance
      var heightMm = Math.max(60, Math.ceil(rect.height * 25.4 / 96) + 4);
      var styleEl = document.getElementById("dynamic-page-style");
      if (styleEl) {
        styleEl.textContent = "@page { size: " + currentMm + "mm " + heightMm + "mm; margin: 0; }";
      }
    }
    function setRoll(mm) {
      currentMm = mm;
      document.getElementById("btn-58").classList.toggle("active", mm === 58);
      document.getElementById("btn-80").classList.toggle("active", mm === 80);
      applyExactPageSize();
    }
    function fitAndPrint() {
      applyExactPageSize();
      window.print();
    }
    window.onload = function () {
      applyExactPageSize();
      setTimeout(function () { window.print(); }, 120);
    };
  </script>
</body>
</html>`);
  win.document.close();
}

export function KitchenDashboard({
  onExit,
}: {
  onExit: (section?: string) => void;
}) {
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState("");
  const [activePin, setActivePin] = useState<string>(() => {
    try {
      return window.sessionStorage.getItem(SESSION_PIN_KEY) || "";
    } catch {
      return "";
    }
  });
  const [unlocked, setUnlocked] = useState<boolean>(() => Boolean(activePin));

  const [tab, setTab] = useState<KitchenTab>(() => getKitchenTabFromHash());

  const navigateTab = useCallback((nextTab: KitchenTab) => {
    setTab(nextTab);
    try {
      const basePath =
        window.location.pathname.replace(/\/kitchen\/?$/i, "/") || "/";
      const nextHash =
        nextTab === "qr"
          ? "#kitchen/qr"
          : nextTab === "controls"
            ? "#kitchen/controls"
            : nextTab === "payments"
              ? "#kitchen/payments"
              : nextTab === "reservations"
                ? "#kitchen/reservations"
                : "#kitchen/orders";
      if (window.location.hash.toLowerCase() !== nextHash) {
        window.history.pushState(
          null,
          "",
          `${basePath}${window.location.search}${nextHash}`,
        );
      }
    } catch {
      // Ignore history errors
    }
    window.scrollTo({ top: 0, behavior: "auto" });
  }, []);

  useEffect(() => {
    const syncTab = () => {
      const h = window.location.hash.toLowerCase();
      const p = window.location.pathname.toLowerCase();
      if (
        h === "#kitchen" ||
        h.startsWith("#kitchen/") ||
        p.endsWith("/kitchen") ||
        p.endsWith("/kitchen/")
      ) {
        setTab(getKitchenTabFromHash());
        window.scrollTo({ top: 0, behavior: "auto" });
      }
    };
    window.addEventListener("hashchange", syncTab);
    window.addEventListener("popstate", syncTab);
    return () => {
      window.removeEventListener("hashchange", syncTab);
      window.removeEventListener("popstate", syncTab);
    };
  }, []);
  const [filter, setFilter] = useState<"active" | OrderStatus>("active");
  const [orders, setOrders] = useState<KitchenOrder[]>([]);
  const [pendingPayments, setPendingPayments] = useState<KitchenOrder[]>([]);
  const [paymentBusyId, setPaymentBusyId] = useState<string | null>(null);
  const [paymentBanner, setPaymentBanner] = useState<string>("");
  const [backupOpen, setBackupOpen] = useState(false);
  const [backupLoading, setBackupLoading] = useState(false);
  const [backupError, setBackupError] = useState("");
  const [backupNotice, setBackupNotice] = useState("");
  const [backupSnapshot, setBackupSnapshot] = useState<FullBackupSnapshot | null>(null);
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(() => getLastBackupAt());
  const [loading, setLoading] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [backendCaps, setBackendCaps] = useState<LiveBackendCapabilities | null>(null);
  const [cloudSmsAutoEnabled, setCloudSmsAutoEnabled] = useState(false);
  const [smsSendingId, setSmsSendingId] = useState<string | null>(null);
  const [smsToast, setSmsToast] = useState<string>("");
  const [flashNewOrder, setFlashNewOrder] = useState<KitchenOrder | null>(null);
  const [reservations, setReservations] = useState<TableReservation[]>([]);
  const [pendingReservationPayments, setPendingReservationPayments] = useState<
    TableReservation[]
  >([]);
  const [resPaymentBusyId, setResPaymentBusyId] = useState<string | null>(null);
  const [reservationFilter, setReservationFilter] = useState<
    "active" | ReservationStatus
  >("active");
  const [flashNewReservation, setFlashNewReservation] =
    useState<TableReservation | null>(null);
  const [tableAssignDrafts, setTableAssignDrafts] = useState<
    Record<string, string>
  >({});
  const [resBusyId, setResBusyId] = useState<string | null>(null);
  const [copiedResId, setCopiedResId] = useState<string | null>(null);
  const [copiedOrderRefId, setCopiedOrderRefId] = useState<string | null>(null);
  const [storeControls, setStoreControls] = useState<StoreControlState>(
    () => DEFAULT_STORE_CONTROLS,
  );
  const [storeSaving, setStoreSaving] = useState(false);
  const [storeError, setStoreError] = useState("");
  const [storeNotice, setStoreNotice] = useState("");
  const [showShiftSummary, setShowShiftSummary] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [orderSearch, setOrderSearch] = useState("");
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [paymentKindFilter, setPaymentKindFilter] = useState<
    "all" | "pickup" | "reservation"
  >("all");
  const [paymentSearch, setPaymentSearch] = useState("");
  const [reservationSearch, setReservationSearch] = useState("");
  const [receiptLightbox, setReceiptLightbox] = useState<{
    title: string;
    subtitle: string;
    refNumber?: string;
    amountLabel?: string;
    url: string;
    path?: string;
    loading?: boolean;
    error?: string;
  } | null>(null);
  const knownPendingResIdsRef = useRef<Set<string>>(new Set());
  const resInitializedRef = useRef(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [busyId, setBusyId] = useState<string | null>(null);
  const [paperMm, setPaperMm] = useState<ReceiptPaperMm>(() => {
    try {
      return window.localStorage.getItem(STORAGE_PAPER_KEY) === "58" ? 58 : 80;
    } catch {
      return 80;
    }
  });

  const handlePaperChange = (mm: ReceiptPaperMm) => {
    setPaperMm(mm);
    try {
      window.localStorage.setItem(STORAGE_PAPER_KEY, String(mm));
    } catch {
      // Ignore
    }
  };

  const knownNewIdsRef = useRef<Set<string>>(new Set());
  const initializedRef = useRef(false);

  // Live minute ticker for elapsed wait times
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  const fetchOrders = useCallback(
    async (pinToUse: string) => {
      try {
        setLoading(true);
        const [list, heldPayments] = await Promise.all([
          listOrders(pinToUse),
          listPendingPayments(pinToUse),
        ]);
        // Defense-in-depth: Cashier & Kitchen queue ONLY admits Dine-In OR PAID Pick-up orders
        const paidOrDineIn = list.filter(
          (o) =>
            o.status !== "pending_payment" &&
            (o.orderType === "Dine-In" || o.paymentStatus === "paid"),
        );
        setOrders(paidOrDineIn);
        setPendingPayments(heldPayments);

        const incomingNew = paidOrDineIn.filter((o) => o.status === "new");
        if (!initializedRef.current) {
          knownNewIdsRef.current = new Set(incomingNew.map((o) => o.id));
          initializedRef.current = true;
        } else {
          const brandNew = incomingNew.find(
            (o) => !knownNewIdsRef.current.has(o.id),
          );
          if (brandNew) {
            knownNewIdsRef.current.add(brandNew.id);
            setFlashNewOrder(brandNew);
            if (soundEnabled) playKitchenBell();
            window.setTimeout(() => {
              setFlashNewOrder((cur) => (cur?.id === brandNew.id ? null : cur));
            }, 9000);
          }
        }
      } catch (err) {
        const authErr = formatKitchenAuthError(err);
        if (authErr.isAuthError) {
          setUnlocked(false);
          setActivePin("");
          setPinError(authErr.message);
          try {
            window.sessionStorage.removeItem(SESSION_PIN_KEY);
          } catch {
            // Ignore
          }
        }
      } finally {
        setLoading(false);
      }
    },
    [soundEnabled],
  );

  useEffect(() => {
    if (!unlocked) return undefined;
    void fetchOrders(activePin);
    void getLiveBackendCapabilities().then((caps) => {
      setBackendCaps(caps);
      setCloudSmsAutoEnabled(caps.smsAutoEnabled);
    });
    return subscribeToOrderUpdates(() => {
      void fetchOrders(activePin);
    }, 1500);
  }, [unlocked, activePin, fetchOrders]);

  const fetchReservations = useCallback(async () => {
    try {
      const [list, heldRes] = await Promise.all([
        listReservations(activePin),
        listPendingReservationPayments(activePin),
      ]);
      const verifiedList = list.filter((r) => r.status !== "pending_payment");
      setReservations(verifiedList);
      setPendingReservationPayments(heldRes);
      const incoming = [
        ...heldRes,
        ...verifiedList.filter((r) => r.status === "pending"),
      ];
      if (!resInitializedRef.current) {
        knownPendingResIdsRef.current = new Set(incoming.map((r) => r.id));
        resInitializedRef.current = true;
      } else {
        const brandNew = incoming.find(
          (r) => !knownPendingResIdsRef.current.has(r.id),
        );
        if (brandNew) {
          knownPendingResIdsRef.current.add(brandNew.id);
          setFlashNewReservation(brandNew);
          if (soundEnabled) playKitchenBell();
          window.setTimeout(() => {
            setFlashNewReservation((cur) =>
              cur?.id === brandNew.id ? null : cur,
            );
          }, 9000);
        }
      }
    } catch {
      // Keep last known reservations
    }
  }, [soundEnabled, activePin]);

  useEffect(() => {
    if (!unlocked) return undefined;
    void fetchReservations();
    return subscribeToReservationUpdates(() => {
      void fetchReservations();
    }, 3000);
  }, [unlocked, fetchReservations]);

  const refreshStoreControls = useCallback(async () => {
    try {
      const next = await fetchStoreControls();
      setStoreControls(next);
    } catch {
      // Keep last known controls
    }
  }, []);

  useEffect(() => {
    if (!unlocked) return undefined;
    void refreshStoreControls();
    return subscribeToStoreUpdates(() => {
      void refreshStoreControls();
    }, 20_000);
  }, [unlocked, refreshStoreControls]);

  const handleUpdateStoreControls = useCallback(
    async (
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
      successMsg?: string,
    ) => {
      setStoreSaving(true);
      setStoreError("");
      try {
        const updated = await updateStoreControls(patch, activePin);
        setStoreControls(updated);
        if (successMsg) {
          setStoreNotice(successMsg);
          window.setTimeout(() => setStoreNotice(""), 4500);
        }
      } catch (err) {
        const authErr = formatKitchenAuthError(err);
        if (authErr.isAuthError) {
          setUnlocked(false);
          setActivePin("");
          setPinError(authErr.message);
        } else {
          setStoreError(authErr.message);
        }
      } finally {
        setStoreSaving(false);
      }
    },
    [activePin],
  );

  const handleInspectReceipt = useCallback(
    async (info: {
      title: string;
      subtitle: string;
      refNumber?: string;
      amountLabel?: string;
      url?: string;
      path?: string;
    }) => {
      if (info.url) {
        setReceiptLightbox({
          title: info.title,
          subtitle: info.subtitle,
          refNumber: info.refNumber,
          amountLabel: info.amountLabel,
          url: info.url,
          path: info.path,
          loading: false,
        });
        return;
      }
      if (!info.path) return;
      setReceiptLightbox({
        title: info.title,
        subtitle: info.subtitle,
        refNumber: info.refNumber,
        amountLabel: info.amountLabel,
        url: "",
        path: info.path,
        loading: true,
      });
      try {
        const signedUrl = await getStaffReceiptSignedUrl(info.path, activePin);
        setReceiptLightbox((cur) =>
          cur ? { ...cur, url: signedUrl, loading: false, error: undefined } : null,
        );
      } catch (err) {
        setReceiptLightbox((cur) =>
          cur
            ? {
                ...cur,
                loading: false,
                error:
                  err instanceof Error
                    ? err.message
                    : "Could not load payment receipt image.",
              }
            : null,
        );
      }
    },
    [activePin],
  );

  const handleUpdateReservation = async (
    res: TableReservation,
    nextStatus: ReservationStatus,
  ) => {
    setResBusyId(res.id);
    try {
      const draftTable = tableAssignDrafts[res.id] ?? res.assignedTable ?? "";
      await updateReservationStatus(
        res.id,
        nextStatus,
        { assignedTable: draftTable },
        activePin,
      );
      await fetchReservations();
    } finally {
      setResBusyId(null);
    }
  };

  const handleMarkNotified = async (id: string, via: NotificationChannel) => {
    await markReservationNotified(id, via, activePin);
    await fetchReservations();
  };

  const handleCopyGuestNotification = async (
    res: TableReservation,
    kind: "confirmed" | "cancelled",
    overrideTable?: string,
  ) => {
    const msg = buildOwnerGuestMessage(res, kind, overrideTable);
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedResId(res.id);
      window.setTimeout(() => {
        setCopiedResId((cur) => (cur === res.id ? null : cur));
      }, 2400);
      await handleMarkNotified(res.id, "Copy");
    } catch {
      // Ignore clipboard permission failure
    }
  };

  const handleConfirmReservationDownpayment = async (res: TableReservation) => {
    setResPaymentBusyId(res.id);
    try {
      const draftTable = (tableAssignDrafts[res.id] ?? res.assignedTable ?? "").trim();
      await confirmReservationDownpayment(res.id, activePin, {
        assignedTable: draftTable || undefined,
      });
      setPaymentBanner(
        `50% downpayment (${formatPeso(res.downpaymentAmount)}) verified for #${res.bookingCode} (${res.guestName}) — table officially confirmed!`,
      );
      window.setTimeout(() => setPaymentBanner(""), 6000);
      await fetchReservations();
    } finally {
      setResPaymentBusyId(null);
    }
  };

  const handleRejectReservationDownpayment = async (res: TableReservation) => {
    setResPaymentBusyId(res.id);
    try {
      await rejectReservationDownpayment(res.id, activePin);
      setPaymentBanner(
        `Reservation #${res.bookingCode} rejected (unpaid / invalid 50% downpayment Ref #) — kept out of Confirmed Tables.`,
      );
      window.setTimeout(() => setPaymentBanner(""), 5000);
      await fetchReservations();
    } finally {
      setResPaymentBusyId(null);
    }
  };

  const handleCreateSampleReservation = async () => {
    const tomorrow = new Date(Date.now() + 86_400_000);
    const y = tomorrow.getFullYear();
    const m = String(tomorrow.getMonth() + 1).padStart(2, "0");
    const d = String(tomorrow.getDate()).padStart(2, "0");
    await createReservation(
      {
        guestName: "PIYO Sample Family Table",
        phone: "0939 637 4163",
        email: "piyoresto.tagaytay@gmail.com",
        visitDate: `${y}-${m}-${d}`,
        timeSlot: "Lunch (12:00 PM)",
        partySize: "6–8 Guests (Family Table)",
        occasion: "Family Dine-In",
        notes: "Sample staff test · Window seat",
        preorderItems: [
          {
            dishId: "bacolod-cansi",
            name: "Bacolod Cansi",
            qty: 2,
            price: 666,
          },
          {
            dishId: "bacolod-chicken-inasal",
            name: "Bacolod Chicken Inasal",
            qty: 2,
            price: 366,
          },
        ],
        paymentMethod: "GCash",
        paymentProvider: "manual_ref",
        paymentRef: `RESDP-${Math.floor(100000 + Math.random() * 899999)}`,
      },
      activePin,
    );
    await fetchReservations();
    setPaymentBanner(
      "Sample 50% downpayment reservation created — verify its Ref # in the Payments gate to confirm the table!",
    );
    window.setTimeout(() => setPaymentBanner(""), 5500);
    navigateTab("payments");
  };

  const totalHeldPayments = pendingPayments.length + pendingReservationPayments.length;
  const activeStoreAlertCount =
    storeControls.soldOutDishIds.length +
    (storeControls.pickupPaused ? 1 : 0) +
    (storeControls.reservationsPaused ? 1 : 0);

  // Live Today's Shift / Closing Sales Summary (Asia/Manila calendar day)
  const shiftSummary = useMemo(() => {
    const todayKey = getManilaDateKey(nowMs);
    let paidPickupSalesPhp = 0;
    let paidPickupCount = 0;
    let dineInBillsPhp = 0;
    let dineInPaidPhp = 0;
    let dineInOpenPhp = 0;
    let dineInCount = 0;
    const dishTotals = new Map<string, number>();

    for (const o of orders) {
      if (o.status === "cancelled") continue;
      if (getManilaDateKey(o.createdAt) !== todayKey) continue;
      const grand = getOrderGrandTotal(o);
      if (o.orderType === "Dine-In") {
        dineInBillsPhp += grand;
        dineInCount += 1;
        if (o.paymentStatus === "paid") {
          dineInPaidPhp += grand;
        } else {
          dineInOpenPhp += grand;
        }
      } else if (o.paymentStatus === "paid") {
        paidPickupSalesPhp += grand;
        paidPickupCount += 1;
      }
      for (const it of o.items || []) {
        if (!it?.name) continue;
        dishTotals.set(it.name, (dishTotals.get(it.name) || 0) + (Number(it.qty) || 1));
      }
    }

    let verifiedDepositsPhp = 0;
    let verifiedDepositsCount = 0;
    let remainingBalancesPhp = 0;
    let remainingBalancesCount = 0;

    for (const r of reservations) {
      if (r.status === "cancelled") continue;
      const paidDateKey = r.downpaymentPaidAt
        ? getManilaDateKey(r.downpaymentPaidAt)
        : getManilaDateKey(r.createdAt);
      const isPaidToday = r.paymentStatus === "paid" && paidDateKey === todayKey;
      const isVisitingToday = r.visitDate === todayKey;

      if (isPaidToday && (r.downpaymentAmount || 0) > 0) {
        verifiedDepositsPhp += r.downpaymentAmount || 0;
        verifiedDepositsCount += 1;
      }
      if (
        r.paymentStatus === "paid" &&
        (r.remainingBalance || 0) > 0 &&
        (r.status === "confirmed" || r.status === "seated") &&
        (isVisitingToday || isPaidToday)
      ) {
        remainingBalancesPhp += r.remainingBalance || 0;
        remainingBalancesCount += 1;
      }
      if (isVisitingToday && r.paymentStatus === "paid") {
        for (const it of r.preorderItems || []) {
          if (!it?.name) continue;
          dishTotals.set(it.name, (dishTotals.get(it.name) || 0) + (Number(it.qty) || 1));
        }
      }
    }

    const totalCollectedTodayPhp =
      paidPickupSalesPhp + dineInPaidPhp + verifiedDepositsPhp;
    const topDishesToday = Array.from(dishTotals.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([name, qty]) => ({ name, qty }));

    return {
      todayLabel: formatManilaTodayLabel(nowMs),
      paidPickupSalesPhp,
      paidPickupCount,
      dineInBillsPhp,
      dineInPaidPhp,
      dineInOpenPhp,
      dineInCount,
      verifiedDepositsPhp,
      verifiedDepositsCount,
      remainingBalancesPhp,
      remainingBalancesCount,
      totalCollectedTodayPhp,
      topDishesToday,
    };
  }, [orders, reservations, nowMs]);

  const reservationCounts = useMemo(() => {
    const map: Record<ReservationStatus | "active", number> = {
      active: 0,
      pending_payment: pendingReservationPayments.length,
      pending: 0,
      confirmed: 0,
      seated: 0,
      completed: 0,
      cancelled: 0,
    };
    for (const r of reservations) {
      map[r.status] += 1;
      if (r.status !== "completed" && r.status !== "cancelled") {
        map.active += 1;
      }
    }
    return map;
  }, [reservations, pendingReservationPayments.length]);

  const visibleReservations = useMemo(() => {
    if (reservationFilter === "active") {
      return reservations.filter(
        (r) => r.status !== "completed" && r.status !== "cancelled",
      );
    }
    return reservations.filter((r) => r.status === reservationFilter);
  }, [reservations, reservationFilter]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pinInput.trim();
    if (!cleaned) return;
    setPinError("");

    if (!IS_SUPABASE_LIVE) {
      if (cleaned !== DEFAULT_LOCAL_PIN) {
        setPinError(`Local preview PIN is ${DEFAULT_LOCAL_PIN}.`);
        return;
      }
      try {
        window.sessionStorage.setItem(SESSION_PIN_KEY, cleaned);
      } catch {
        // Ignore
      }
      setActivePin(cleaned);
      setUnlocked(true);
      playKitchenBell();
      return;
    }

    try {
      setLoading(true);
      await listOrders(cleaned);
      window.sessionStorage.setItem(SESSION_PIN_KEY, cleaned);
      setActivePin(cleaned);
      setUnlocked(true);
      playKitchenBell();
    } catch (err) {
      setPinError(formatKitchenAuthError(err).message);
    } finally {
      setLoading(false);
    }
  };

  const handleAdvanceStatus = async (
    order: KitchenOrder,
    next: OrderStatus,
    extra?: {
      paymentStatus?: "unpaid" | "paid";
    },
  ) => {
    setBusyId(order.id);
    try {
      await updateOrderStatus(order.id, next, activePin, extra);
      await fetchOrders(activePin);
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkManualOrderSms = async (order: KitchenOrder) => {
    try {
      await markOrderSmsNotified(order.id, order.status, "SMS", activePin);
      await fetchOrders(activePin);
    } catch {
      // Ignore secondary logging error
    }
  };

  const handleSendAutoOrderSms = async (order: KitchenOrder) => {
    setSmsSendingId(order.id);
    try {
      const res = await sendAutoCustomerSms(order.id, order.status, activePin);
      if (res.ok) {
        setSmsToast(
          `Auto SMS sent to ${order.phone} for Order #${String(order.orderNumber).padStart(4, "0")}`,
        );
        await fetchOrders(activePin);
      } else {
        setSmsToast(res.reason || "Could not send Auto SMS — use Phone SMS.");
      }
      window.setTimeout(() => setSmsToast(""), 4200);
    } finally {
      setSmsSendingId(null);
    }
  };

  const handleCopyOrderRef = async (orderId: string, refText: string) => {
    try {
      await navigator.clipboard.writeText(refText);
      setCopiedOrderRefId(orderId);
      window.setTimeout(() => {
        setCopiedOrderRefId((cur) => (cur === orderId ? null : cur));
      }, 2200);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleOpenBackupModal = async () => {
    setBackupOpen(true);
    setBackupError("");
    setBackupNotice("");
    setBackupLoading(true);
    try {
      const snap = await fetchFullBackupSnapshot(activePin);
      setBackupSnapshot(snap);
    } catch (err) {
      setBackupError(formatKitchenAuthError(err).message);
    } finally {
      setBackupLoading(false);
    }
  };

  const handleRunBackupDownload = async (kind: "orders_csv" | "reservations_csv" | "full_json") => {
    setBackupError("");
    setBackupLoading(true);
    try {
      const snap = backupSnapshot || (await fetchFullBackupSnapshot(activePin));
      setBackupSnapshot(snap);
      const filename =
        kind === "orders_csv"
          ? downloadOrdersCsv(snap.orders)
          : kind === "reservations_csv"
            ? downloadReservationsCsv(snap.reservations)
            : downloadFullJsonBackup(snap);
      setLastBackupAt(getLastBackupAt());
      setBackupNotice(`Saved ${filename}`);
    } catch (err) {
      setBackupError(formatKitchenAuthError(err).message);
    } finally {
      setBackupLoading(false);
    }
  };

  const handleConfirmPaymentReceived = async (order: KitchenOrder) => {
    setPaymentBusyId(order.id);
    try {
      await confirmPaymentReceived(order.id, activePin);
      setPaymentBanner(
        `Payment confirmed for Order #${String(order.orderNumber).padStart(4, "0")} — released to Cashier & Kitchen Dashboard!`,
      );
      window.setTimeout(() => setPaymentBanner(""), 5000);
      await fetchOrders(activePin);
    } finally {
      setPaymentBusyId(null);
    }
  };

  const handleRejectUnpaidOrder = async (order: KitchenOrder) => {
    setPaymentBusyId(order.id);
    try {
      await rejectUnpaidOrder(order.id, activePin);
      setPaymentBanner(
        `Order #${String(order.orderNumber).padStart(4, "0")} rejected (unpaid) — kept out of Cashier & Kitchen queue.`,
      );
      window.setTimeout(() => setPaymentBanner(""), 5000);
      await fetchOrders(activePin);
    } finally {
      setPaymentBusyId(null);
    }
  };

  const handleSendSampleOrder = async () => {
    await createCheckoutOrder(
      {
        orderType: "Dine-In",
        tableNumber: "5",
        customer: "Table #5 · Sample Dine-In",
        phone: "0939 637 4163",
        payAtCounter: true,
        scheduledFor: "Serve Immediately",
        notes: "Extra batwan broth & calamansi on the side",
        items: [
          {
            dishId: "bacolod-cansi",
            name: "Bacolod Cansi",
            qty: 1,
            price: 666,
            meta: "Classic Sharing Bowl",
          },
          {
            dishId: "bacolod-chicken-inasal",
            name: "Bacolod Chicken Inasal",
            qty: 2,
            price: 366,
            meta: "Paa (Leg Quarter · Ala Carte)",
          },
        ],
        subtotal: 1398,
        total: 1398,
      },
      activePin,
    );
    await fetchOrders(activePin);
  };

  const handleSendHeldSamplePickup = async () => {
    await createCheckoutOrder(
      {
        orderType: "Pickup",
        customer: "Sample Pick-up Guest",
        phone: "0939 637 4163",
        paymentMethod: "GCash",
        paymentProvider: "manual_ref",
        paymentRef: `GC-${Math.floor(900000000000 + Math.random() * 99999999)}`,
        payAtCounter: false,
        scheduledFor: "ASAP (15–20 min)",
        notes: "Pack sinamak & chili oil separately for Tagaytay ride home",
        items: [
          {
            dishId: "bacolod-cansi",
            name: "Bacolod Cansi",
            qty: 1,
            price: 666,
            meta: "Classic Sharing Bowl",
          },
          {
            dishId: "grilled-liempo",
            name: "Grilled Liempo",
            qty: 1,
            price: 516,
            meta: "Sinugba Ala Carte",
          },
        ],
        subtotal: 1182,
        total: 1182,
      },
      activePin,
    );
    await fetchOrders(activePin);
  };

  const counts = useMemo(() => {
    const map: Record<OrderStatus | "active", number> = {
      active: 0,
      pending_payment: 0,
      new: 0,
      accepted: 0,
      preparing: 0,
      ready: 0,
      completed: 0,
      cancelled: 0,
    };
    for (const o of orders) {
      map[o.status] += 1;
      if (
        o.status === "new" ||
        o.status === "accepted" ||
        o.status === "preparing" ||
        o.status === "ready"
      ) {
        map.active += 1;
      }
    }
    return map;
  }, [orders]);

  const visibleOrders = useMemo(() => {
    if (filter === "active") {
      return orders.filter(
        (o) =>
          o.status === "new" ||
          o.status === "accepted" ||
          o.status === "preparing" ||
          o.status === "ready",
      );
    }
    return orders.filter((o) => o.status === filter);
  }, [orders, filter]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    if (!q) return visibleOrders;
    return visibleOrders.filter((o) => {
      const orderNo = String(o.orderNumber).padStart(4, "0");
      const itemsText = (o.items || []).map((i) => i.name).join(" ").toLowerCase();
      return (
        orderNo.includes(q) ||
        (o.customer || "").toLowerCase().includes(q) ||
        (o.tableNumber || "").toLowerCase().includes(q) ||
        (o.phone || "").toLowerCase().includes(q) ||
        (o.paymentRef || "").toLowerCase().includes(q) ||
        o.orderType.toLowerCase().includes(q) ||
        itemsText.includes(q)
      );
    });
  }, [visibleOrders, orderSearch]);

  const filteredPendingOrders = useMemo(() => {
    if (paymentKindFilter === "reservation") return [];
    const q = paymentSearch.trim().toLowerCase();
    if (!q) return pendingPayments;
    return pendingPayments.filter((o) => {
      const orderNo = String(o.orderNumber).padStart(4, "0");
      return (
        orderNo.includes(q) ||
        (o.customer || "").toLowerCase().includes(q) ||
        (o.phone || "").toLowerCase().includes(q) ||
        (o.paymentRef || "").toLowerCase().includes(q)
      );
    });
  }, [pendingPayments, paymentKindFilter, paymentSearch]);

  const filteredPendingReservations = useMemo(() => {
    if (paymentKindFilter === "pickup") return [];
    const q = paymentSearch.trim().toLowerCase();
    if (!q) return pendingReservationPayments;
    return pendingReservationPayments.filter(
      (r) =>
        r.bookingCode.toLowerCase().includes(q) ||
        r.guestName.toLowerCase().includes(q) ||
        (r.phone || "").toLowerCase().includes(q) ||
        (r.paymentRef || "").toLowerCase().includes(q),
    );
  }, [pendingReservationPayments, paymentKindFilter, paymentSearch]);

  const filteredReservations = useMemo(() => {
    const q = reservationSearch.trim().toLowerCase();
    if (!q) return visibleReservations;
    return visibleReservations.filter(
      (r) =>
        r.bookingCode.toLowerCase().includes(q) ||
        r.guestName.toLowerCase().includes(q) ||
        (r.phone || "").toLowerCase().includes(q) ||
        (r.email || "").toLowerCase().includes(q) ||
        (r.assignedTable || "").toLowerCase().includes(q) ||
        (r.paymentRef || "").toLowerCase().includes(q),
    );
  }, [visibleReservations, reservationSearch]);

  const navItems: Array<{
    id: KitchenTab;
    label: string;
    mobileLabel: string;
    icon: React.ComponentType<{ className?: string }>;
    badgeCount: number;
    badgeTone: "crimson" | "amber" | "rose" | "neutral";
  }> = [
    {
      id: "orders",
      label: "Orders",
      mobileLabel: "Orders",
      icon: UtensilsCrossed,
      badgeCount: counts.new > 0 ? counts.new : counts.active,
      badgeTone: counts.new > 0 ? "crimson" : "neutral",
    },
    {
      id: "payments",
      label: "Payments",
      mobileLabel: "Pay",
      icon: ShieldCheck,
      badgeCount: totalHeldPayments,
      badgeTone: "amber",
    },
    {
      id: "reservations",
      label: "Reservations",
      mobileLabel: "Book",
      icon: Calendar,
      badgeCount:
        reservationCounts.pending > 0
          ? reservationCounts.pending
          : reservationCounts.active,
      badgeTone: reservationCounts.pending > 0 ? "crimson" : "neutral",
    },
    {
      id: "controls",
      label: "Menu & Rush",
      mobileLabel: "Menu",
      icon: SlidersHorizontal,
      badgeCount: activeStoreAlertCount,
      badgeTone:
        storeControls.pickupPaused || storeControls.reservationsPaused
          ? "amber"
          : "rose",
    },
    {
      id: "qr",
      label: "Table QR",
      mobileLabel: "QR",
      icon: QrCode,
      badgeCount: 0,
      badgeTone: "neutral",
    },
  ];

  const workspaceMeta: Record<KitchenTab, { title: string; subtitle: string }> = {
    orders: {
      title: "Live Orders Queue",
      subtitle: `${shiftSummary.todayLabel} · Km. 64 Tagaytay Counter`,
    },
    payments: {
      title: "Payment-First Gate",
      subtitle: `${totalHeldPayments} held (${pendingPayments.length} pick-up · ${pendingReservationPayments.length} reservation 50% DP)`,
    },
    reservations: {
      title: "Table Reservations",
      subtitle: `${reservationCounts.active} active bookings · 50% downpayment verified`,
    },
    controls: {
      title: "Menu & Rush Controls",
      subtitle: `${storeControls.soldOutDishIds.length} / 59 sold out · real-time menu & pause switches`,
    },
    qr: {
      title: "Fixed Table QR Studio",
      subtitle: `Tables #1 – #${FIXED_TABLE_COUNT} · cryptographically signed anti-tamper links`,
    },
  };

  const kpiDenominator = Math.max(
    1,
    shiftSummary.totalCollectedTodayPhp +
      shiftSummary.dineInOpenPhp +
      shiftSummary.remainingBalancesPhp,
  );

  if (!unlocked) {
    return (
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#061009] px-4 py-10 text-[#FAF6EC]">
        {/* Subtle 21st.dev radial dot backdrop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.22]"
          style={{
            backgroundImage:
              "radial-gradient(rgba(223,185,111,0.35) 1px, transparent 1px)",
            backgroundSize: "24px 24px",
            maskImage:
              "radial-gradient(ellipse 55% 50% at 50% 45%, #000 15%, transparent 100%)",
            WebkitMaskImage:
              "radial-gradient(ellipse 55% 50% at 50% 45%, #000 15%, transparent 100%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/2 h-[360px] w-[360px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#DFB96F]/[0.06] blur-3xl"
        />

        <div className="relative w-full max-w-sm overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0A160E]/95 p-7 shadow-2xl backdrop-blur-md">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-[#DFB96F]/60 to-transparent"
          />

          <div className="mb-6 flex items-center gap-3.5">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-[#DFB96F]/30 bg-[#DFB96F]/12 text-[#DFB96F]">
              <ChefHat className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#DFB96F]">
                PIYO Tagaytay · Staff KDS
              </p>
              <h1 className="font-serif text-2xl font-semibold text-[#FAF6EC]">
                Kitchen Tablet
              </h1>
            </div>
          </div>

          <form onSubmit={handleUnlock} className="space-y-4">
            <div>
              <label
                htmlFor="piyo-kitchen-pin"
                className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9BB0A1]"
              >
                Counter / Kitchen PIN
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#DFB96F]/70" />
                <input
                  id="piyo-kitchen-pin"
                  type="password"
                  inputMode="numeric"
                  autoFocus
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="Enter staff PIN"
                  className="w-full rounded-xl border border-white/[0.12] bg-[#061009] py-3 pr-4 pl-10 text-sm tracking-[0.25em] text-[#FAF6EC] placeholder:tracking-normal placeholder:text-[#6E8275] transition focus:border-[#DFB96F] focus:outline-none"
                />
              </div>
              {!IS_SUPABASE_LIVE && (
                <p className="mt-2 text-[11px] text-[#9BB0A1]">
                  Local Preview Mode — enter PIN{" "}
                  <strong className="font-mono text-[#DFB96F]">{DEFAULT_LOCAL_PIN}</strong>
                </p>
              )}
              {pinError && (
                <p className="mt-2 text-xs font-medium text-rose-400">{pinError}</p>
              )}
              <p className="mt-2.5 flex items-center gap-1.5 text-[10.5px] text-[#7F9587]">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400/80" />
                <span>Brute-force protected · 5 wrong tries triggers a 15-min lockout</span>
              </p>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#DFB96F] px-5 text-xs font-bold uppercase tracking-[0.14em] text-[#08130B] transition hover:bg-[#E7C88B] disabled:opacity-60"
            >
              <span>Unlock Kitchen Display</span>
            </button>
          </form>

          <div className="mt-5 border-t border-white/[0.07] pt-3">
            <button
              type="button"
              onClick={() => onExit("home")}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium text-[#8EA395] transition hover:bg-white/[0.04] hover:text-[#FAF6EC]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Return to Customer Website</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#061009] text-[#FAF6EC]">
      {/* 21st.dev Collapsible Desktop Sidebar */}
      <aside
        className={cn(
          "sticky top-0 hidden h-screen shrink-0 flex-col border-r border-white/[0.08] bg-[#08130B] transition-[width] duration-200 lg:flex print:hidden",
          sidebarCollapsed ? "w-[72px]" : "w-[248px]",
        )}
      >
        {/* Sidebar Brand Header */}
        <div
          className={cn(
            "flex h-14 shrink-0 items-center border-b border-white/[0.07]",
            sidebarCollapsed ? "justify-center px-2" : "gap-3 px-4",
          )}
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#DFB96F]/30 bg-[#DFB96F]/12 text-[#DFB96F]">
            <ChefHat className="h-4.5 w-4.5" />
          </span>
          {!sidebarCollapsed && (
            <div className="min-w-0">
              <p className="truncate font-serif text-[15px] font-semibold leading-tight text-[#FAF6EC]">
                PIYO Tagaytay
              </p>
              <div className="mt-0.5 flex items-center gap-1.5">
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full animate-pulse",
                    IS_SUPABASE_LIVE ? "bg-emerald-400" : "bg-[#DFB96F]",
                  )}
                />
                <span className="truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-emerald-300/90">
                  {IS_SUPABASE_LIVE
                    ? backendCaps?.paymongoEnabled
                      ? `Live · PayMongo`
                      : "Supabase Live"
                    : "Local Preview"}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Operations Navigation */}
        <nav
          aria-label="Kitchen & Cashier navigation"
          className="flex-1 space-y-1 overflow-y-auto px-2.5 py-4"
        >
          {!sidebarCollapsed && (
            <p className="mb-2 px-2.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#6E8275]">
              Operations
            </p>
          )}
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTab(item.id)}
                aria-current={active ? "page" : undefined}
                title={sidebarCollapsed ? item.label : undefined}
                className={cn(
                  "group relative flex w-full items-center rounded-xl text-xs font-semibold transition-colors",
                  sidebarCollapsed
                    ? "justify-center px-2 py-2.5"
                    : "justify-between gap-2.5 px-3 py-2.5",
                  active
                    ? "text-[#FAF6EC]"
                    : "text-[#8EA395] hover:bg-white/[0.04] hover:text-[#FAF6EC]",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="kitchen-sidebar-active"
                    transition={{ type: "spring", stiffness: 460, damping: 36 }}
                    className="absolute inset-0 rounded-xl border border-[#DFB96F]/30 bg-[#DFB96F]/[0.12]"
                  >
                    <span className="absolute top-2 bottom-2 left-0 w-[3px] rounded-r-full bg-[#DFB96F]" />
                  </motion.span>
                )}

                <span className="relative z-10 flex min-w-0 items-center gap-2.5">
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0 transition-colors",
                      active
                        ? "text-[#DFB96F]"
                        : "text-[#7F9587] group-hover:text-[#DFB96F]/85",
                    )}
                  />
                  {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                </span>

                {item.badgeCount > 0 &&
                  (sidebarCollapsed ? (
                    <span
                      className={cn(
                        "absolute top-1.5 right-1.5 z-10 h-2 w-2 rounded-full",
                        item.badgeTone === "crimson"
                          ? "bg-red-500"
                          : item.badgeTone === "amber"
                            ? "bg-amber-400"
                            : item.badgeTone === "rose"
                              ? "bg-rose-500"
                              : "bg-[#DFB96F]",
                      )}
                    />
                  ) : (
                    <span
                      className={cn(
                        "relative z-10 rounded-md px-1.5 py-0.5 text-[10px] font-bold tabular-nums",
                        item.badgeTone === "crimson"
                          ? "bg-red-600 text-white"
                          : item.badgeTone === "amber"
                            ? "bg-amber-400 text-[#08130B]"
                            : item.badgeTone === "rose"
                              ? "bg-rose-500 text-white"
                              : active
                                ? "bg-[#DFB96F]/25 text-[#DFB96F]"
                                : "bg-white/[0.07] text-[#B7C7BD]",
                      )}
                    >
                      {item.badgeCount}
                    </span>
                  ))}
              </button>
            );
          })}
        </nav>

        {/* Bottom Docked Station Utilities */}
        <div className="space-y-2.5 border-t border-white/[0.07] p-3">
          {!sidebarCollapsed ? (
            <>
              <p className="px-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#6E8275]">
                Station
              </p>

              {/* Thermal Roll Width Segmented Control */}
              <div className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-[#061009] px-2.5 py-1.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#9BB0A1]">
                  <Printer className="h-3.5 w-3.5 text-[#DFB96F]/80" />
                  <span>Thermal</span>
                </span>
                <div className="inline-flex items-center rounded-lg bg-white/[0.05] p-0.5 text-[10.5px] font-bold">
                  {([58, 80] as const).map((mm) => (
                    <button
                      key={mm}
                      type="button"
                      onClick={() => handlePaperChange(mm)}
                      className={cn(
                        "rounded-md px-2 py-0.5 transition",
                        paperMm === mm
                          ? "bg-[#DFB96F] text-[#08130B]"
                          : "text-[#8EA395] hover:text-white",
                      )}
                    >
                      {mm}mm
                    </button>
                  ))}
                </div>
              </div>

              {/* Chime Toggle Row */}
              <div className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-[#061009] px-2.5 py-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#9BB0A1]">
                  {soundEnabled ? (
                    <Bell className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <BellOff className="h-3.5 w-3.5 text-[#6E8275]" />
                  )}
                  <span>{soundEnabled ? "Chime ON" : "Chime Muted"}</span>
                </span>
                <KitchenSwitch
                  size="sm"
                  tone="chime"
                  checked={soundEnabled}
                  ariaLabel={soundEnabled ? "Mute kitchen chime" : "Enable kitchen chime"}
                  onToggle={() => {
                    const next = !soundEnabled;
                    setSoundEnabled(next);
                    if (next) playKitchenBell();
                  }}
                />
              </div>

              <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => void handleOpenBackupModal()}
                  title="Download Excel/CSV daily sales & full database backup"
                  className="inline-flex h-8.5 items-center justify-center gap-1.5 rounded-xl border border-[#DFB96F]/30 bg-[#DFB96F]/10 px-2.5 text-[11px] font-semibold text-[#DFB96F] transition hover:bg-[#DFB96F]/20"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Backup</span>
                </button>
                <button
                  type="button"
                  onClick={() => onExit("menu")}
                  className="inline-flex h-8.5 items-center justify-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.03] px-2.5 text-[11px] font-medium text-[#B7C7BD] transition hover:border-white/20 hover:text-white"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Menu</span>
                </button>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const next = !soundEnabled;
                  setSoundEnabled(next);
                  if (next) playKitchenBell();
                }}
                title={soundEnabled ? "Chime ON" : "Chime Muted"}
                aria-label={soundEnabled ? "Mute kitchen chime" : "Enable kitchen chime"}
                className={cn(
                  "grid h-9 w-9 place-items-center rounded-xl border transition",
                  soundEnabled
                    ? "border-emerald-400/30 bg-emerald-500/12 text-emerald-300"
                    : "border-white/10 bg-white/[0.03] text-[#8EA395]",
                )}
              >
                {soundEnabled ? (
                  <Bell className="h-4 w-4" />
                ) : (
                  <BellOff className="h-4 w-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => void handleOpenBackupModal()}
                title="Backup & Export Sales CSV"
                aria-label="Backup & export sales CSV"
                className="grid h-9 w-9 place-items-center rounded-xl border border-[#DFB96F]/30 bg-[#DFB96F]/10 text-[#DFB96F] transition hover:bg-[#DFB96F]/20"
              >
                <Download className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onExit("menu")}
                title="Back to Customer Menu"
                aria-label="Back to Customer Menu"
                className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-white/[0.03] text-[#9BB0A1] transition hover:text-white"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Workspace Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Slim Sticky Workspace Header */}
        <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#08130B]/92 backdrop-blur-md print:hidden">
          <div className="flex h-14 w-full items-center justify-between gap-3 px-4 sm:px-6 lg:px-7">
            {/* Left: Sidebar Toggle + Current View Title (Desktop) / Compact Brand (Mobile) */}
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              {/* Desktop Sidebar Collapse Toggle */}
              <button
                type="button"
                onClick={() => setSidebarCollapsed((c) => !c)}
                aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0A160E] text-[#9BB0A1] transition hover:border-[#DFB96F]/35 hover:text-[#FAF6EC] lg:inline-flex"
              >
                {sidebarCollapsed ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </button>

              {/* Mobile Compact Back Button */}
              <button
                type="button"
                onClick={() => onExit("menu")}
                aria-label="Back to Customer Menu"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#DFB96F]/25 bg-[#0A160E] text-[#DFB96F] transition hover:bg-[#DFB96F]/15 lg:hidden"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="truncate font-serif text-base font-semibold leading-tight text-[#FAF6EC] sm:text-lg">
                    <span className="lg:hidden">PIYO Kitchen</span>
                    <span className="hidden lg:inline">{workspaceMeta[tab].title}</span>
                  </h1>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-emerald-400/25 bg-emerald-500/10 px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-emerald-300 lg:hidden">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                    <span>{IS_SUPABASE_LIVE ? "Live" : "Local"}</span>
                  </span>
                </div>
                <p className="hidden truncate text-[11px] text-[#7F9587] lg:block">
                  {workspaceMeta[tab].subtitle}
                </p>
              </div>
            </div>

            {/* Right: Contextual Actions (Desktop) & Utility Icons (Mobile) */}
            <div className="flex shrink-0 items-center gap-2">
              {/* Desktop Contextual View Actions */}
              <div className="hidden items-center gap-2 lg:flex">
                {tab === "orders" && (
                  <>
                    <button
                      type="button"
                      onClick={() => void fetchOrders(activePin)}
                      className="inline-flex h-8.5 items-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#0A160E] px-3 text-xs font-medium text-[#D5E1D9] transition hover:border-white/20 hover:text-white"
                    >
                      <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
                      <span>Refresh</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSendSampleOrder()}
                      className="inline-flex h-8.5 items-center gap-1.5 rounded-xl border border-[#DFB96F]/35 bg-[#DFB96F]/12 px-3 text-xs font-semibold text-[#DFB96F] transition hover:bg-[#DFB96F]/20"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Test Ticket</span>
                    </button>
                  </>
                )}

                {tab === "payments" && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        void fetchOrders(activePin);
                        void fetchReservations();
                      }}
                      className="inline-flex h-8.5 items-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#0A160E] px-3 text-xs font-medium text-[#D5E1D9] transition hover:border-white/20 hover:text-white"
                    >
                      <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
                      <span>Refresh</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSendHeldSamplePickup()}
                      className="inline-flex h-8.5 items-center gap-1.5 rounded-xl border border-[#DFB96F]/35 bg-[#DFB96F]/12 px-3 text-xs font-semibold text-[#DFB96F] transition hover:bg-[#DFB96F]/20"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Test Held Pick-up</span>
                    </button>
                  </>
                )}

                {tab === "reservations" && (
                  <>
                    <button
                      type="button"
                      onClick={() => void fetchReservations()}
                      className="inline-flex h-8.5 items-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#0A160E] px-3 text-xs font-medium text-[#D5E1D9] transition hover:border-white/20 hover:text-white"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Refresh</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCreateSampleReservation()}
                      className="inline-flex h-8.5 items-center gap-1.5 rounded-xl border border-[#DFB96F]/35 bg-[#DFB96F]/12 px-3 text-xs font-semibold text-[#DFB96F] transition hover:bg-[#DFB96F]/20"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Test Booking</span>
                    </button>
                  </>
                )}

                {tab === "controls" && (
                  <span
                    className={cn(
                      "inline-flex h-8 items-center gap-1.5 rounded-xl border px-3 text-[11px] font-semibold",
                      storeControls.pickupPaused || storeControls.reservationsPaused
                        ? "border-amber-400/35 bg-amber-400/12 text-amber-200"
                        : "border-emerald-400/25 bg-emerald-500/10 text-emerald-300",
                    )}
                  >
                    <span
                      className={cn(
                        "h-1.5 w-1.5 rounded-full",
                        storeControls.pickupPaused || storeControls.reservationsPaused
                          ? "bg-amber-400"
                          : "bg-emerald-400",
                      )}
                    />
                    <span>
                      {storeControls.pickupPaused || storeControls.reservationsPaused
                        ? "Rush Pause Active"
                        : "All Channels Open"}
                    </span>
                  </span>
                )}

                {tab === "qr" && (
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex h-8.5 items-center gap-1.5 rounded-xl bg-[#DFB96F] px-3.5 text-xs font-bold text-[#08130B] transition hover:bg-[#E7C88B]"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    <span>Print Fixed QR Cards</span>
                  </button>
                )}
              </div>

              {/* Mobile Compact Right Controls */}
              <div className="flex items-center gap-1.5 lg:hidden">
                <div
                  className="inline-flex items-center rounded-lg border border-white/[0.1] bg-[#0A160E] p-0.5 text-[10px] font-bold"
                  title="Receipt thermal roll width"
                >
                  {([58, 80] as const).map((mm) => (
                    <button
                      key={mm}
                      type="button"
                      onClick={() => handlePaperChange(mm)}
                      className={cn(
                        "rounded-md px-2 py-0.5 transition",
                        paperMm === mm
                          ? "bg-[#DFB96F] text-[#08130B]"
                          : "text-[#8EA395]",
                      )}
                    >
                      {mm}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => void handleOpenBackupModal()}
                  aria-label="Backup & export sales CSV"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#DFB96F]/30 bg-[#DFB96F]/10 text-[#DFB96F]"
                >
                  <Download className="h-3.5 w-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const next = !soundEnabled;
                    setSoundEnabled(next);
                    if (next) playKitchenBell();
                  }}
                  aria-label={soundEnabled ? "Mute kitchen chime" : "Enable kitchen chime"}
                  className={cn(
                    "inline-flex h-8 w-8 items-center justify-center rounded-lg border transition",
                    soundEnabled
                      ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-200"
                      : "border-white/10 bg-white/5 text-[#8EA395]",
                  )}
                >
                  {soundEnabled ? (
                    <Bell className="h-3.5 w-3.5" />
                  ) : (
                    <BellOff className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Mobile 5-Tab Segmented Rail */}
          <div className="border-t border-white/[0.06] px-3 py-2 lg:hidden">
            <div className="grid grid-cols-5 rounded-xl border border-white/[0.08] bg-[#061009] p-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTab(item.id)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "relative inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition-colors",
                      active ? "text-[#08130B]" : "text-[#9BB0A1]",
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="kitchen-mobile-tab"
                        transition={{ type: "spring", stiffness: 480, damping: 36 }}
                        className="absolute inset-0 rounded-lg bg-[#DFB96F]"
                      />
                    )}
                    <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" />
                    <span className="relative z-10">{item.mobileLabel}</span>
                    {item.badgeCount > 0 && (
                      <span
                        className={cn(
                          "relative z-10 rounded px-1 text-[9.5px] font-bold tabular-nums",
                          item.badgeTone === "crimson"
                            ? "bg-red-600 text-white"
                            : item.badgeTone === "amber"
                              ? "bg-amber-400 text-[#08130B]"
                              : item.badgeTone === "rose"
                                ? "bg-rose-500 text-white"
                                : active
                                  ? "bg-[#08130B]/15 text-[#08130B]"
                                  : "bg-white/12 text-[#FAF6EC]",
                        )}
                      >
                        {item.badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </header>

        {/* Active Rush-Hour Pause Reminder Strip */}
        {(storeControls.pickupPaused || storeControls.reservationsPaused) && (
          <div className="border-b border-amber-400/35 bg-amber-500/12 px-4 py-2 text-amber-100 print:hidden">
            <div className="flex w-full flex-wrap items-center justify-between gap-2 text-xs font-medium">
              <span className="inline-flex items-center gap-2">
                <PauseCircle className="h-4 w-4 shrink-0 text-amber-300" />
                <span>
                  <strong className="text-amber-200">Rush-Hour Pause Active:</strong>{" "}
                  {[
                    storeControls.pickupPaused ? "Online Pick-up Orders" : null,
                    storeControls.reservationsPaused ? "Table Reservations" : null,
                  ]
                    .filter(Boolean)
                    .join(" & ")}{" "}
                  temporarily paused on customer site.
                </span>
              </span>
              <button
                type="button"
                onClick={() => navigateTab("controls")}
                className="rounded-lg bg-amber-400 px-3 py-1 text-[11px] font-bold text-[#08130B] transition hover:bg-amber-300"
              >
                Manage / Resume →
              </button>
            </div>
          </div>
        )}

        {/* Incoming New Table Reservation Alert Banner */}
        {flashNewReservation && (
          <div className="border-b border-emerald-400/35 bg-emerald-950/90 px-4 py-2.5 text-emerald-50 print:hidden">
            <div className="flex w-full flex-wrap items-center justify-between gap-2 text-xs font-semibold">
              <span className="inline-flex items-center gap-2">
                <Calendar className="h-4 w-4 text-[#DFB96F]" />
                <span>
                  {flashNewReservation.status === "pending_payment"
                    ? `VERIFY 50% DP (${formatPeso(flashNewReservation.downpaymentAmount || 0)}) · #${flashNewReservation.bookingCode} · ${flashNewReservation.guestName} · ${flashNewReservation.partySize}`
                    : `NEW TABLE BOOKING #${flashNewReservation.bookingCode} · ${flashNewReservation.guestName} · ${flashNewReservation.partySize} · ${formatReservationDate(flashNewReservation.visitDate)} (${flashNewReservation.timeSlot})`}
                </span>
              </span>
              <button
                type="button"
                onClick={() => {
                  if (flashNewReservation.status === "pending_payment") {
                    navigateTab("payments");
                  } else {
                    navigateTab("reservations");
                    setReservationFilter("active");
                  }
                  setFlashNewReservation(null);
                }}
                className="rounded-lg bg-[#DFB96F] px-3 py-1 text-[11px] font-bold text-[#08130B]"
              >
                {flashNewReservation.status === "pending_payment"
                  ? "Verify 50% DP"
                  : "View Booking"}
              </button>
            </div>
          </div>
        )}

        {/* Incoming New Order Alert Banner */}
        {flashNewOrder && (
          <div className="border-b border-[#DFB96F] bg-[#DFB96F] px-4 py-2.5 text-[#08130B] print:hidden">
            <div className="flex w-full flex-wrap items-center justify-between gap-2 text-xs font-bold">
              <span className="inline-flex items-center gap-2">
                <Bell className="h-4 w-4 animate-bounce" />
                <span>
                  NEW ORDER #{String(flashNewOrder.orderNumber).padStart(4, "0")} ·{" "}
                  {flashNewOrder.customer || flashNewOrder.orderType} ·{" "}
                  {formatPeso(getOrderGrandTotal(flashNewOrder))}
                </span>
              </span>
              <button
                type="button"
                onClick={() => {
                  navigateTab("orders");
                  setFilter("active");
                  setFlashNewOrder(null);
                }}
                className="rounded-lg bg-[#08130B] px-3 py-1 text-[11px] text-[#FAF6EC]"
              >
                View Ticket
              </button>
            </div>
          </div>
        )}

        <main className="w-full flex-1 px-4 py-5 sm:px-6 lg:px-7">
          {tab === "orders" ? (
            <div className="space-y-6">
              {/* Today's Shift Bento KPI Row (21st.dev style — clean header strip + 4 metric cards) */}
              <section
                aria-label="Today's shift and closing sales summary"
                className="space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#DFB96F]/25 bg-[#DFB96F]/10 px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#DFB96F]">
                      <TrendingUp className="h-3.5 w-3.5" />
                      <span>Today&apos;s Shift · {shiftSummary.todayLabel}</span>
                    </span>
                    <span className="text-xs text-[#8EA395]">
                      Total Collected:{" "}
                      <strong className="font-mono font-semibold text-[#FAF6EC]">
                        {formatPeso(shiftSummary.totalCollectedTodayPhp)}
                      </strong>
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleOpenBackupModal()}
                      className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-[#DFB96F]/30 bg-[#0A160E] px-3 text-[11px] font-semibold text-[#DFB96F] transition hover:bg-[#DFB96F]/15"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Closing Backup CSV</span>
                      <span className="sm:hidden">CSV</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowShiftSummary((v) => !v)}
                      aria-expanded={showShiftSummary}
                      title={
                        showShiftSummary
                          ? "Collapse shift summary"
                          : "Expand shift summary"
                      }
                      className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/[0.08] bg-[#0A160E] text-[#8EA395] transition hover:text-white"
                    >
                      {showShiftSummary ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                {showShiftSummary && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                      <KitchenKpiCard
                        label="Paid Pick-up Sales"
                        value={formatPeso(shiftSummary.paidPickupSalesPhp)}
                        icon={<Store className="h-3.5 w-3.5" />}
                        accent="emerald"
                        badge={`${shiftSummary.paidPickupCount} paid`}
                        progressRatio={shiftSummary.paidPickupSalesPhp / kpiDenominator}
                        subtext={
                          shiftSummary.paidPickupCount === 1
                            ? "1 verified Km. 64 pick-up order"
                            : `${shiftSummary.paidPickupCount} verified Km. 64 pick-up orders`
                        }
                      />

                      <KitchenKpiCard
                        label="Dine-In Counter Bills"
                        value={formatPeso(shiftSummary.dineInBillsPhp)}
                        icon={<UtensilsCrossed className="h-3.5 w-3.5" />}
                        accent="gold"
                        badge={`${shiftSummary.dineInCount} tables`}
                        progressRatio={shiftSummary.dineInBillsPhp / kpiDenominator}
                        subtext={
                          <>
                            <span className="text-emerald-300">
                              {formatPeso(shiftSummary.dineInPaidPhp)} paid
                            </span>
                            {shiftSummary.dineInOpenPhp > 0 ? (
                              <> · {formatPeso(shiftSummary.dineInOpenPhp)} open</>
                            ) : (
                              <> · all settled</>
                            )}
                          </>
                        }
                      />

                      <KitchenKpiCard
                        label="Verified 50% Deposits"
                        value={formatPeso(shiftSummary.verifiedDepositsPhp)}
                        icon={<ShieldCheck className="h-3.5 w-3.5" />}
                        accent="emerald"
                        badge={`${shiftSummary.verifiedDepositsCount} verified`}
                        progressRatio={shiftSummary.verifiedDepositsPhp / kpiDenominator}
                        subtext={
                          shiftSummary.verifiedDepositsCount === 1
                            ? "1 reservation deposit confirmed"
                            : `${shiftSummary.verifiedDepositsCount} reservation deposits confirmed`
                        }
                      />

                      <KitchenKpiCard
                        label="50% Balance at Tables"
                        value={formatPeso(shiftSummary.remainingBalancesPhp)}
                        icon={<Wallet className="h-3.5 w-3.5" />}
                        accent="amber"
                        badge={`${shiftSummary.remainingBalancesCount} due`}
                        progressRatio={shiftSummary.remainingBalancesPhp / kpiDenominator}
                        subtext={
                          shiftSummary.remainingBalancesCount === 1
                            ? "1 table balance to collect on arrival"
                            : `${shiftSummary.remainingBalancesCount} table balances to collect`
                        }
                      />
                    </div>

                    {shiftSummary.topDishesToday.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/[0.06] bg-[#0A160E]/80 px-3.5 py-2 text-[11px]">
                        <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#7F9587]">
                          Top Movers Today
                        </span>
                        {shiftSummary.topDishesToday.map((dish) => (
                          <span
                            key={dish.name}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DFB96F]/20 bg-[#061009] px-2.5 py-0.5 font-medium text-[#E5ECE7]"
                          >
                            <span className="font-mono text-[10.5px] font-bold text-[#DFB96F]">
                              {dish.qty}×
                            </span>
                            <span>{dish.name}</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* 21st.dev Live Orders Data Table */}
              <KitchenTableFrame
                toolbar={
                  <>
                    <KitchenSegmentedTabs
                      layoutGroupId="kitchen-orders-filter"
                      value={filter}
                      onChange={setFilter}
                      options={[
                        {
                          key: "active",
                          label: "Active Queue",
                          shortLabel: "Active",
                          count: counts.active,
                        },
                        {
                          key: "new",
                          label: "Incoming",
                          shortLabel: "New",
                          count: counts.new,
                        },
                        { key: "accepted", label: "Accepted", count: counts.accepted },
                        { key: "preparing", label: "Preparing", count: counts.preparing },
                        { key: "ready", label: "Ready", count: counts.ready },
                        {
                          key: "completed",
                          label: "Completed",
                          shortLabel: "Done",
                          count: counts.completed,
                        },
                      ]}
                    />

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative w-full sm:w-64">
                        <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#DFB96F]/80" />
                        <input
                          type="text"
                          value={orderSearch}
                          onChange={(e) => setOrderSearch(e.target.value)}
                          placeholder="Search #, table, guest, dish…"
                          className="h-8.5 w-full rounded-lg border border-white/[0.1] bg-[#061009] pr-8 pl-8 text-xs text-[#FAF6EC] placeholder-[#6E8275] transition focus:border-[#DFB96F]/60 focus:outline-none"
                        />
                        {orderSearch && (
                          <button
                            type="button"
                            onClick={() => setOrderSearch("")}
                            aria-label="Clear order search"
                            className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-[#8EA395] hover:text-white"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => void fetchOrders(activePin)}
                        className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#061009] px-3 text-xs font-medium text-[#FAF6EC] lg:hidden"
                      >
                        <RefreshCw
                          className={cn("h-3.5 w-3.5", loading && "animate-spin")}
                        />
                        <span>Refresh</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSendSampleOrder()}
                        className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-[#DFB96F]/35 bg-[#DFB96F]/12 px-3 text-xs font-semibold text-[#DFB96F] lg:hidden"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Test</span>
                      </button>
                      {!IS_SUPABASE_LIVE && counts.completed > 0 && (
                        <button
                          type="button"
                          onClick={() => setOrders(clearLocalCompletedOrders())}
                          className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#061009] px-3 text-xs font-medium text-[#9BB0A1] transition hover:border-rose-400/35 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Clear Done</span>
                        </button>
                      )}
                    </div>
                  </>
                }
                footer={
                  <>
                    <span>
                      Showing{" "}
                      <strong className="font-mono text-[#FAF6EC]">
                        {filteredOrders.length}
                      </strong>{" "}
                      of{" "}
                      <strong className="font-mono text-[#FAF6EC]">
                        {visibleOrders.length}
                      </strong>{" "}
                      orders in this view · Click any order row to inspect full notes, ref # &amp; SMS
                    </span>
                    {smsToast && (
                      <span className="font-semibold text-emerald-300">{smsToast}</span>
                    )}
                  </>
                }
              >
                <table className="w-full min-w-[780px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-white/[0.07] bg-[#08130B]/60 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#7F9587]">
                      <th className="whitespace-nowrap px-3 py-2.5 w-[118px]">Order</th>
                      <th className="whitespace-nowrap px-2.5 py-2.5 w-[138px]">Guest / Table</th>
                      <th className="whitespace-nowrap px-2.5 py-2.5">Items</th>
                      <th className="whitespace-nowrap px-2.5 py-2.5 w-[132px]">Payment</th>
                      <th className="whitespace-nowrap px-2.5 py-2.5 w-[76px] text-right">Total</th>
                      <th className="whitespace-nowrap px-2.5 py-2.5 w-[104px]">Status</th>
                      <th className="whitespace-nowrap px-3 py-2.5 w-[190px] text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06] text-xs">
                    {filteredOrders.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-6 py-14 text-center">
                          <div className="mx-auto flex max-w-md flex-col items-center gap-2">
                            <span className="grid h-10 w-10 place-items-center rounded-xl border border-[#DFB96F]/25 bg-[#DFB96F]/10 text-[#DFB96F]">
                              <Sparkles className="h-4.5 w-4.5" />
                            </span>
                            <p className="font-serif text-lg font-semibold text-[#FAF6EC]">
                              {orderSearch
                                ? `No orders matching "${orderSearch}"`
                                : "Kitchen Queue is Clear"}
                            </p>
                            <p className="text-xs leading-relaxed text-[#8EA395]">
                              Only paid Pick-up orders and Dine-In Table QR tickets appear here. Unpaid Pick-up orders wait inside{" "}
                              <button
                                type="button"
                                onClick={() => navigateTab("payments")}
                                className="font-semibold text-[#DFB96F] underline underline-offset-2"
                              >
                                Payments ({pendingPayments.length})
                              </button>
                              .
                            </p>
                            {!orderSearch && (
                              <div className="mt-2 flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => void handleSendSampleOrder()}
                                  className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-[#DFB96F] px-3.5 text-xs font-bold text-[#08130B] transition hover:bg-[#E7C88B]"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                  <span>Send Test Ticket</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onExit("menu")}
                                  className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#061009] px-3.5 text-xs font-medium text-[#C8D6CD] hover:text-white"
                                >
                                  <span>Open Menu</span>
                                  <ExternalLink className="h-3 w-3 text-[#DFB96F]" />
                                </button>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    ) : (
                      filteredOrders.map((order) => {
                        const ageMins = Math.floor(
                          (nowMs - new Date(order.createdAt).getTime()) / 60_000,
                        );
                        const isDineIn = order.orderType === "Dine-In";
                        const isPaid = order.paymentStatus === "paid";
                        const needsRefVerification = !isPaid && Boolean(order.paymentRef);
                        const isPendingPayment = order.paymentStatus === "pending";
                        const isNew = order.status === "new";
                        const isReady = order.status === "ready";
                        const isBusy = busyId === order.id;
                        const statusMeta = getOrderStatusDisplay(order);
                        const grandTotal = getOrderGrandTotal(order);
                        const isExpanded = expandedOrderId === order.id;

                        const statusTone: StatusTone = isNew
                          ? "gold"
                          : isReady
                            ? "emerald"
                            : order.status === "preparing"
                              ? "amber"
                              : order.status === "cancelled"
                                ? "rose"
                                : order.status === "completed"
                                  ? "neutral"
                                  : "blue";

                        const guestDisplay =
                          order.tableNumber &&
                          order.customer &&
                          !order.customer
                            .toLowerCase()
                            .includes(`table #${order.tableNumber.toLowerCase()}`)
                            ? `Table #${order.tableNumber} · ${order.customer}`
                            : order.customer ||
                              (order.tableNumber
                                ? `Table #${order.tableNumber}`
                                : "Online Guest");

                        const customerSmsHref = buildCustomerOrderSmsHref(order);
                        const normalizedPhone = normalizePhMobile(order.phone);
                        const smsSentForStage = order.smsNotifiedStatus === order.status;
                        const isSendingSms = smsSendingId === order.id;

                        return (
                          <React.Fragment key={order.id}>
                            <tr
                              onClick={() =>
                                setExpandedOrderId((cur) =>
                                  cur === order.id ? null : order.id,
                                )
                              }
                              className={cn(
                                "cursor-pointer transition-colors hover:bg-[#0E1F13]/85",
                                isNew && "bg-[#DFB96F]/[0.05]",
                                isExpanded && "bg-[#0E1F13]",
                              )}
                            >
                              {/* ORDER # & TYPE */}
                              <td className="px-3 py-3 align-middle">
                                <div className="flex items-center gap-1.5">
                                  <span className="whitespace-nowrap font-mono text-[13px] font-bold text-[#DFB96F]">
                                    #{String(order.orderNumber).padStart(4, "0")}
                                  </span>
                                  <span
                                    className={cn(
                                      "whitespace-nowrap rounded border px-1.5 py-0.25 text-[9px] font-bold uppercase tracking-wider",
                                      isDineIn
                                        ? "border-[#DFB96F]/30 bg-[#DFB96F]/10 text-[#DFB96F]"
                                        : "border-white/[0.1] bg-white/[0.05] text-[#D5E1D9]",
                                    )}
                                  >
                                    {order.orderType}
                                  </span>
                                </div>
                              </td>

                              {/* GUEST / TABLE */}
                              <td className="max-w-[145px] px-2.5 py-3 align-middle">
                                <p className="truncate font-semibold text-[#FAF6EC]">
                                  {guestDisplay}
                                </p>
                                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10.5px] text-[#8EA395]">
                                  {order.scheduledFor && <span>{order.scheduledFor}</span>}
                                  {order.phone && (
                                    <a
                                      href={`tel:${order.phone.replace(/\s+/g, "")}`}
                                      onClick={(e) => e.stopPropagation()}
                                      className="font-mono text-[#DFB96F]/90 hover:underline"
                                    >
                                      {order.phone}
                                    </a>
                                  )}
                                </div>
                              </td>

                              {/* ITEMS SUMMARY */}
                              <td className="max-w-[175px] px-2.5 py-3 align-middle xl:max-w-[300px]">
                                <div className="space-y-0.5">
                                  {order.items.slice(0, 2).map((it, idx) => (
                                    <p
                                      key={`${it.name}-${idx}`}
                                      className="truncate text-xs text-[#E5ECE7]"
                                    >
                                      <span className="mr-1.5 font-mono font-bold text-[#DFB96F]">
                                        {it.qty}×
                                      </span>
                                      <span className="font-medium">{it.name}</span>
                                      {it.meta && (
                                        <span className="ml-1.5 text-[10.5px] text-[#7F9587]">
                                          · {it.meta}
                                        </span>
                                      )}
                                    </p>
                                  ))}
                                  {order.items.length > 2 && (
                                    <p className="text-[10.5px] font-semibold text-[#DFB96F]/85">
                                      +{order.items.length - 2} more item
                                      {order.items.length - 2 === 1 ? "" : "s"}
                                    </p>
                                  )}
                                  {order.notes && (
                                    <p className="truncate text-[10.5px] text-amber-300/90">
                                      Note: {order.notes}
                                    </p>
                                  )}
                                </div>
                              </td>

                              {/* PAYMENT & RECEIPT */}
                              <td
                                className="px-2.5 py-3 align-middle"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <div className="space-y-1">
                                  {isPaid ? (
                                    <KitchenStatusPill
                                      label={`Paid · ${
                                        order.paymentMethod?.toLowerCase() === "counter"
                                          ? "Counter"
                                          : getPaymentMethodLabel(order.paymentMethod)
                                      }`}
                                      tone="emerald"
                                    />
                                  ) : needsRefVerification ? (
                                    <KitchenStatusPill
                                      label={`Verify · ${getPaymentMethodLabel(order.paymentMethod)}`}
                                      tone="amber"
                                    />
                                  ) : isPendingPayment ? (
                                    <KitchenStatusPill
                                      label="Awaiting PayMongo"
                                      tone="rose"
                                    />
                                  ) : (
                                    <KitchenStatusPill
                                      label="Pay at Counter"
                                      tone="amber"
                                    />
                                  )}

                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {order.paymentRef && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void handleCopyOrderRef(
                                            order.id,
                                            order.paymentRef!,
                                          )
                                        }
                                        className="inline-flex items-center gap-1 rounded border border-white/[0.08] bg-[#061009] px-1.5 py-0.5 font-mono text-[10px] text-[#B7C7BD] hover:border-[#DFB96F]/40 hover:text-white"
                                        title="Copy Ref #"
                                      >
                                        <span>{order.paymentRef}</span>
                                        {copiedOrderRefId === order.id ? (
                                          <Check className="h-2.5 w-2.5 text-emerald-400" />
                                        ) : (
                                          <Copy className="h-2.5 w-2.5 text-[#DFB96F]" />
                                        )}
                                      </button>
                                    )}
                                    {(order.paymentReceiptUrl ||
                                      order.paymentReceiptPath) && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void handleInspectReceipt({
                                            title: `Order #${String(order.orderNumber).padStart(4, "0")} Receipt`,
                                            subtitle: `${order.customer || "Online Guest"} · ${getPaymentMethodLabel(order.paymentMethod)}`,
                                            refNumber: order.paymentRef,
                                            amountLabel: formatPeso(grandTotal),
                                            url: order.paymentReceiptUrl,
                                            path: order.paymentReceiptPath,
                                          })
                                        }
                                        className="inline-flex items-center gap-1 rounded border border-[#DFB96F]/30 bg-[#DFB96F]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#DFB96F] hover:bg-[#DFB96F]/20"
                                      >
                                        <ImageIcon className="h-2.5 w-2.5" />
                                        <span>Receipt</span>
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </td>

                              {/* TOTAL */}
                              <td className="px-2.5 py-3 text-right align-middle">
                                <span className="whitespace-nowrap font-mono text-[13px] font-bold tabular-nums text-[#FAF6EC]">
                                  {formatPeso(grandTotal)}
                                </span>
                                {(order.discountAmount || 0) > 0 && (
                                  <span className="block text-[10px] text-emerald-300">
                                    -{formatPeso(order.discountAmount || 0)}
                                  </span>
                                )}
                              </td>

                              {/* STATUS + ELAPSED */}
                              <td className="px-2.5 py-3 align-middle">
                                <KitchenStatusPill
                                  label={statusMeta.label}
                                  tone={statusTone}
                                  pulse={isNew}
                                />
                                <p
                                  className={cn(
                                    "mt-1 flex items-center gap-1 whitespace-nowrap font-mono text-[10px] tabular-nums",
                                    ageMins >= 15 &&
                                      order.status !== "completed" &&
                                      order.status !== "ready"
                                      ? "font-semibold text-rose-300"
                                      : "text-[#7F9587]",
                                  )}
                                >
                                  <Clock className="h-2.5 w-2.5 shrink-0" />
                                  <span>{formatElapsed(order.createdAt, nowMs)}</span>
                                </p>
                              </td>

                              {/* ACTIONS */}
                              <td
                                className="px-3 py-3 text-right align-middle"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <div className="inline-flex items-center justify-end gap-1">
                                  {order.status === "new" && (
                                    <>
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() =>
                                          void handleAdvanceStatus(order, "accepted")
                                        }
                                        className="inline-flex h-7.5 items-center gap-1 whitespace-nowrap rounded-lg bg-[#DFB96F] px-2.5 text-[11px] font-bold text-[#08130B] transition hover:bg-[#E7C88B] disabled:opacity-50"
                                      >
                                        <Check className="h-3.5 w-3.5" />
                                        <span>Accept</span>
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() =>
                                          void handleAdvanceStatus(order, "cancelled")
                                        }
                                        title="Decline order"
                                        className="inline-flex h-7.5 w-7 items-center justify-center rounded-lg border border-rose-400/30 bg-rose-500/10 text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
                                      >
                                        <XCircle className="h-3.5 w-3.5" />
                                      </button>
                                    </>
                                  )}

                                  {order.status === "accepted" && (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() =>
                                        void handleAdvanceStatus(order, "preparing")
                                      }
                                      className="inline-flex h-7.5 items-center gap-1 whitespace-nowrap rounded-lg bg-[#DFB96F] px-2.5 text-[11px] font-bold text-[#08130B] transition hover:bg-[#E7C88B] disabled:opacity-50"
                                    >
                                      <Flame className="h-3.5 w-3.5" />
                                      <span>Prepare</span>
                                    </button>
                                  )}

                                  {order.status === "preparing" && (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() =>
                                        void handleAdvanceStatus(order, "ready")
                                      }
                                      className="inline-flex h-7.5 items-center gap-1 whitespace-nowrap rounded-lg bg-emerald-500 px-2.5 text-[11px] font-bold text-[#061009] transition hover:bg-emerald-400 disabled:opacity-50"
                                    >
                                      <Bell className="h-3.5 w-3.5" />
                                      <span>Ready</span>
                                    </button>
                                  )}

                                  {order.status === "ready" && (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() =>
                                        void handleAdvanceStatus(order, "completed")
                                      }
                                      className="inline-flex h-7.5 items-center gap-1 whitespace-nowrap rounded-lg bg-[#DFB96F] px-2.5 text-[11px] font-bold text-[#08130B] transition hover:bg-[#E7C88B] disabled:opacity-50"
                                    >
                                      <Check className="h-3.5 w-3.5" />
                                      <span>Complete</span>
                                    </button>
                                  )}

                                  {!isPaid && order.status !== "cancelled" && (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() =>
                                        void handleAdvanceStatus(order, order.status, {
                                          paymentStatus: "paid",
                                        })
                                      }
                                      className={cn(
                                        "inline-flex h-7.5 items-center gap-1 whitespace-nowrap rounded-lg border px-2 text-[11px] font-semibold transition disabled:opacity-50",
                                        needsRefVerification
                                          ? "border-emerald-400/50 bg-emerald-500 text-[#061009] hover:bg-emerald-400"
                                          : "border-emerald-400/30 bg-emerald-500/12 text-emerald-300 hover:bg-emerald-500/20",
                                      )}
                                      title={
                                        needsRefVerification
                                          ? "Confirm reference matched and mark paid"
                                          : "Mark counter payment settled"
                                      }
                                    >
                                      <Wallet className="h-3 w-3" />
                                      <span>{needsRefVerification ? "Verify" : "Paid"}</span>
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => printKitchenChit(order, paperMm)}
                                    title={`Print ${paperMm}mm thermal receipt`}
                                    aria-label={`Print ${paperMm}mm thermal receipt`}
                                    className="inline-flex h-7.5 w-7.5 items-center justify-center rounded-lg border border-white/[0.1] bg-[#061009] text-[#DFB96F] transition hover:border-[#DFB96F]/45 hover:bg-[#0D1C11]"
                                  >
                                    <Printer className="h-3.5 w-3.5" />
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedOrderId((cur) =>
                                        cur === order.id ? null : order.id,
                                      )
                                    }
                                    title={isExpanded ? "Hide details" : "Show full items & SMS"}
                                    aria-label={isExpanded ? "Hide details" : "Show full items & SMS"}
                                    className="inline-flex h-7.5 w-7 items-center justify-center rounded-lg border border-white/[0.08] bg-[#061009] text-[#8EA395] transition hover:text-white"
                                  >
                                    {isExpanded ? (
                                      <ChevronUp className="h-3.5 w-3.5" />
                                    ) : (
                                      <ChevronDown className="h-3.5 w-3.5" />
                                    )}
                                  </button>
                                </div>
                              </td>
                            </tr>

                            {/* Optional Expanded Row Detail (Full Itemized Ledger + SMS Controls) */}
                            {isExpanded && (
                              <tr className="bg-[#07110A]">
                                <td colSpan={7} className="px-5 py-3.5">
                                  <div className="grid gap-4 md:grid-cols-2">
                                    <div className="space-y-1.5">
                                      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#7F9587]">
                                        Full Kitchen Ticket Breakdown
                                      </p>
                                      <ul className="divide-y divide-white/[0.06] rounded-lg border border-white/[0.07] bg-[#0A160E] px-3 py-1">
                                        {order.items.map((it, idx) => (
                                          <li
                                            key={`${it.name}-${idx}`}
                                            className="flex items-center justify-between gap-3 py-1.5 text-xs"
                                          >
                                            <span>
                                              <strong className="mr-1.5 font-mono text-[#DFB96F]">
                                                {it.qty}×
                                              </strong>
                                              <span className="font-medium text-[#FAF6EC]">
                                                {it.name}
                                              </span>
                                              {it.meta && (
                                                <span className="ml-1.5 text-[11px] text-[#8EA395]">
                                                  ({it.meta})
                                                </span>
                                              )}
                                            </span>
                                            <span className="font-mono font-semibold text-[#C8D6CD]">
                                              {formatPeso(it.qty * it.price)}
                                            </span>
                                          </li>
                                        ))}
                                      </ul>
                                      {order.notes && (
                                        <p className="rounded-lg border border-amber-400/25 bg-amber-400/10 px-3 py-1.5 text-xs text-amber-200">
                                          <strong>Guest Note:</strong> {order.notes}
                                        </p>
                                      )}
                                    </div>

                                    <div className="space-y-2">
                                      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#7F9587]">
                                        Customer Notifications &amp; Receipt
                                      </p>
                                      {customerSmsHref && normalizedPhone ? (
                                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-[#0A160E] px-3 py-2.5 text-xs">
                                          <span className="inline-flex items-center gap-1.5 text-[#C8D6CD]">
                                            <MessageSquare className="h-3.5 w-3.5 text-[#DFB96F]" />
                                            <span>
                                              {smsSentForStage
                                                ? `${
                                                    order.smsNotifiedVia === "Auto"
                                                      ? "Auto SMS Sent"
                                                      : "SMS Sent"
                                                  } · ${normalizedPhone}`
                                                : normalizedPhone}
                                            </span>
                                          </span>
                                          <div className="flex items-center gap-1.5">
                                            {cloudSmsAutoEnabled && (
                                              <button
                                                type="button"
                                                disabled={isSendingSms}
                                                onClick={() =>
                                                  void handleSendAutoOrderSms(order)
                                                }
                                                className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#DFB96F] px-2.5 text-[11px] font-bold text-[#08130B] hover:bg-[#E7C88B] disabled:opacity-50"
                                              >
                                                <Send className="h-3 w-3" />
                                                <span>
                                                  {isSendingSms ? "Sending…" : "Auto SMS"}
                                                </span>
                                              </button>
                                            )}
                                            <a
                                              href={customerSmsHref}
                                              onClick={() =>
                                                void handleMarkManualOrderSms(order)
                                              }
                                              className="inline-flex h-7 items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2.5 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/25"
                                            >
                                              <MessageSquare className="h-3 w-3" />
                                              <span>
                                                {cloudSmsAutoEnabled
                                                  ? "Phone SMS"
                                                  : smsSentForStage
                                                    ? "Resend SMS"
                                                    : getOrderSmsStageLabel(order)}
                                              </span>
                                            </a>
                                          </div>
                                        </div>
                                      ) : (
                                        <p className="rounded-lg border border-white/[0.06] bg-[#0A160E] px-3 py-2.5 text-xs text-[#7F9587]">
                                          No customer mobile number attached to this ticket (Dine-In counter tab).
                                        </p>
                                      )}
                                      <div className="flex flex-wrap items-center gap-2">
                                        <button
                                          type="button"
                                          onClick={() => printKitchenChit(order, paperMm)}
                                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#0A160E] px-3 text-xs font-semibold text-[#FAF6EC] hover:border-[#DFB96F]/40"
                                        >
                                          <Printer className="h-3.5 w-3.5 text-[#DFB96F]" />
                                          <span>Print {paperMm}mm Kitchen Chit</span>
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </KitchenTableFrame>
            </div>
          ) : tab === "payments" ? (
          <div className="space-y-4">
            {paymentBanner && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/12 px-4 py-2.5 text-xs font-medium text-emerald-100">
                <span>{paymentBanner}</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => navigateTab("orders")}
                    className="rounded-lg bg-[#DFB96F] px-3 py-1 text-[11px] font-bold text-[#08130B]"
                  >
                    Orders Queue →
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTab("reservations")}
                    className="rounded-lg border border-[#DFB96F]/45 bg-[#08130B] px-3 py-1 text-[11px] font-semibold text-[#DFB96F]"
                  >
                    Confirmed Tables →
                  </button>
                </div>
              </div>
            )}

            {/* 21st.dev Payment-First Verification Data Table */}
            <KitchenTableFrame
              toolbar={
                <>
                  <KitchenSegmentedTabs
                    layoutGroupId="kitchen-payments-filter"
                    value={paymentKindFilter}
                    onChange={setPaymentKindFilter}
                    options={[
                      {
                        key: "all",
                        label: "All Held",
                        count: totalHeldPayments,
                      },
                      {
                        key: "pickup",
                        label: "Pick-up (100%)",
                        shortLabel: "Pick-up",
                        count: pendingPayments.length,
                      },
                      {
                        key: "reservation",
                        label: "Table 50% DP",
                        shortLabel: "50% DP",
                        count: pendingReservationPayments.length,
                      },
                    ]}
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative w-full sm:w-64">
                      <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#DFB96F]/80" />
                      <input
                        type="text"
                        value={paymentSearch}
                        onChange={(e) => setPaymentSearch(e.target.value)}
                        placeholder="Search code, guest, Ref #…"
                        className="h-8.5 w-full rounded-lg border border-white/[0.1] bg-[#061009] pr-8 pl-8 text-xs text-[#FAF6EC] placeholder-[#6E8275] transition focus:border-[#DFB96F]/60 focus:outline-none"
                      />
                      {paymentSearch && (
                        <button
                          type="button"
                          onClick={() => setPaymentSearch("")}
                          aria-label="Clear payment search"
                          className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-[#8EA395] hover:text-white"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        void fetchOrders(activePin);
                        void fetchReservations();
                      }}
                      className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#061009] px-3 text-xs font-medium text-[#FAF6EC] lg:hidden"
                    >
                      <RefreshCw
                        className={cn("h-3.5 w-3.5", loading && "animate-spin")}
                      />
                      <span>Refresh</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSendHeldSamplePickup()}
                      className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-[#DFB96F]/35 bg-[#DFB96F]/12 px-3 text-xs font-semibold text-[#DFB96F] lg:hidden"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Test</span>
                    </button>
                  </div>
                </>
              }
              footer={
                <>
                  <span>
                    <strong className="font-mono text-[#FAF6EC]">
                      {filteredPendingOrders.length + filteredPendingReservations.length}
                    </strong>{" "}
                    held submission
                    {filteredPendingOrders.length + filteredPendingReservations.length === 1
                      ? ""
                      : "s"}{" "}
                    awaiting cashier verification before entering Orders or Confirmed Tables
                  </span>
                  <span className="text-[10.5px] text-amber-300/90">
                    Strict Payment-First Gate Active
                  </span>
                </>
              }
            >
              <table className="w-full min-w-[820px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-white/[0.07] bg-[#08130B]/60 text-[10.5px] font-semibold uppercase tracking-[0.11em] text-[#7F9587]">
                    <th className="whitespace-nowrap px-3.5 py-2.5 w-[130px]">Code / Type</th>
                    <th className="whitespace-nowrap px-3 py-2.5 w-[165px]">Guest</th>
                    <th className="whitespace-nowrap px-3 py-2.5">Items / Pre-Order</th>
                    <th className="whitespace-nowrap px-3 py-2.5 w-[165px]">Method &amp; Ref #</th>
                    <th className="whitespace-nowrap px-3 py-2.5 w-[90px]">Receipt</th>
                    <th className="whitespace-nowrap px-3 py-2.5 w-[105px] text-right">Amount</th>
                    <th className="whitespace-nowrap px-3.5 py-2.5 w-[155px] text-right">Verify</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-xs">
                  {filteredPendingReservations.length === 0 &&
                  filteredPendingOrders.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-14 text-center">
                        <div className="mx-auto flex max-w-md flex-col items-center gap-2">
                          <span className="grid h-10 w-10 place-items-center rounded-xl border border-emerald-400/25 bg-emerald-500/10 text-emerald-300">
                            <ShieldCheck className="h-5 w-5" />
                          </span>
                          <p className="font-serif text-lg font-semibold text-[#FAF6EC]">
                            {paymentSearch
                              ? `No held payments matching "${paymentSearch}"`
                              : "No Pending Payments or Downpayments"}
                          </p>
                          <p className="text-xs leading-relaxed text-[#8EA395]">
                            All verified Pick-up orders and 50% Reservation downpayments have been released. New submissions wait here first until payment is verified.
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    <>
                      {/* Held Table Reservations (50% DP) */}
                      {filteredPendingReservations.map((res) => {
                        const isBusy = resPaymentBusyId === res.id;
                        const payLabel = getPaymentMethodLabel(res.paymentMethod);
                        const draftTable =
                          tableAssignDrafts[res.id] ?? res.assignedTable ?? "";

                        return (
                          <tr
                            key={`res-${res.id}`}
                            className="bg-[#DFB96F]/[0.03] transition-colors hover:bg-[#0E1F13]/85"
                          >
                            <td className="px-4 py-3 align-top">
                              <span className="font-mono text-sm font-bold text-[#DFB96F]">
                                #{res.bookingCode}
                              </span>
                              <div className="mt-1">
                                <KitchenStatusPill label="Table · 50% DP" tone="gold" />
                              </div>
                              <p className="mt-1 font-mono text-[10.5px] text-[#7F9587]">
                                {formatElapsed(res.createdAt, nowMs)}
                              </p>
                            </td>

                            <td className="px-4 py-3 align-top">
                              <p className="font-semibold text-[#FAF6EC]">{res.guestName}</p>
                              <a
                                href={`tel:${res.phone.replace(/\s+/g, "")}`}
                                className="mt-0.5 block font-mono text-[11px] text-[#DFB96F]/90 hover:underline"
                              >
                                {res.phone}
                              </a>
                              <p className="mt-1 text-[11px] text-[#8EA395]">
                                {formatReservationDate(res.visitDate)} · {res.timeSlot}
                              </p>
                              <p className="text-[10.5px] text-[#7F9587]">{res.partySize}</p>
                            </td>

                            <td className="px-4 py-3 align-top">
                              <div className="space-y-0.5">
                                {(res.preorderItems || []).slice(0, 3).map((it, idx) => (
                                  <p
                                    key={`${it.name}-${idx}`}
                                    className="text-xs text-[#E5ECE7]"
                                  >
                                    <span className="mr-1.5 font-mono font-bold text-[#DFB96F]">
                                      {it.qty}×
                                    </span>
                                    <span>{it.name}</span>
                                  </p>
                                ))}
                                {(res.preorderItems || []).length > 3 && (
                                  <p className="text-[10.5px] text-[#DFB96F]/85">
                                    +{(res.preorderItems || []).length - 3} more
                                  </p>
                                )}
                                {res.notes && (
                                  <p className="text-[10.5px] text-amber-300/90">
                                    Note: {res.notes}
                                  </p>
                                )}
                              </div>
                              <input
                                type="text"
                                value={draftTable}
                                onChange={(e) =>
                                  setTableAssignDrafts((prev) => ({
                                    ...prev,
                                    [res.id]: e.target.value,
                                  }))
                                }
                                placeholder="Assign table (optional)"
                                className="mt-2 h-7 w-full max-w-[190px] rounded-md border border-white/[0.1] bg-[#061009] px-2 text-[11px] text-[#FAF6EC] placeholder-[#5F7466] focus:border-[#DFB96F]/60 focus:outline-none"
                              />
                            </td>

                            <td className="px-4 py-3 align-top">
                              <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#9BB0A1]">
                                {payLabel}
                              </span>
                              <div className="mt-1 flex items-center gap-1.5">
                                <span className="truncate font-mono text-xs font-bold text-[#FAF6EC]">
                                  {res.paymentRef || "No Ref #"}
                                </span>
                                {res.paymentRef && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleCopyOrderRef(res.id, res.paymentRef!)
                                    }
                                    className="inline-flex h-6 shrink-0 items-center gap-1 rounded border border-white/[0.1] bg-[#061009] px-1.5 text-[10px] text-[#DFB96F] hover:border-[#DFB96F]/50"
                                  >
                                    {copiedOrderRefId === res.id ? (
                                      <Check className="h-3 w-3 text-emerald-400" />
                                    ) : (
                                      <Copy className="h-3 w-3" />
                                    )}
                                  </button>
                                )}
                              </div>
                            </td>

                            <td className="px-4 py-3 align-top">
                              {res.paymentReceiptUrl || res.paymentReceiptPath ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleInspectReceipt({
                                      title: `Reservation #${res.bookingCode} · 50% DP Receipt`,
                                      subtitle: `${res.guestName} · ${payLabel} (${formatPeso(res.downpaymentAmount || 0)})`,
                                      refNumber: res.paymentRef,
                                      amountLabel: formatPeso(res.downpaymentAmount || 0),
                                      url: res.paymentReceiptUrl,
                                      path: res.paymentReceiptPath,
                                    })
                                  }
                                  className="inline-flex items-center gap-2 rounded-lg border border-emerald-400/30 bg-emerald-500/10 p-1 pr-2.5 text-[11px] font-semibold text-emerald-200 transition hover:bg-emerald-500/20"
                                >
                                  {res.paymentReceiptUrl ? (
                                    <img
                                      src={res.paymentReceiptUrl}
                                      alt={`50% DP receipt for #${res.bookingCode}`}
                                      className="h-7 w-7 rounded object-cover"
                                    />
                                  ) : (
                                    <ImageIcon className="ml-1 h-4 w-4 text-emerald-300" />
                                  )}
                                  <span>View</span>
                                </button>
                              ) : (
                                <span className="text-[11px] text-[#5F7466]">—</span>
                              )}
                            </td>

                            <td className="px-4 py-3 text-right align-top">
                              <span className="font-mono text-sm font-bold tabular-nums text-[#DFB96F]">
                                {formatPeso(res.downpaymentAmount || 0)}
                              </span>
                              <span className="mt-0.5 block text-[10.5px] text-[#8EA395]">
                                Bal {formatPeso(res.remainingBalance || 0)}
                              </span>
                            </td>

                            <td className="px-4 py-3 text-right align-top">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    void handleConfirmReservationDownpayment(res)
                                  }
                                  className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-lg bg-emerald-500 px-2.5 text-[11px] font-bold text-[#061009] transition hover:bg-emerald-400 disabled:opacity-50"
                                >
                                  <ShieldCheck className="h-3.5 w-3.5" />
                                  <span>Confirm 50%</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    void handleRejectReservationDownpayment(res)
                                  }
                                  title="Reject unpaid / invalid 50% downpayment"
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-400/30 bg-rose-500/10 text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
                                >
                                  <XCircle className="h-4 w-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}

                      {/* Held Pick-up Orders (100% Payment First) */}
                      {filteredPendingOrders.map((order) => {
                        const isBusy = paymentBusyId === order.id;
                        const grandTotal = getOrderGrandTotal(order);
                        const payLabel = getPaymentMethodLabel(order.paymentMethod);

                        return (
                          <tr
                            key={`ord-${order.id}`}
                            className="bg-amber-400/[0.03] transition-colors hover:bg-[#0E1F13]/85"
                          >
                            <td className="px-4 py-3 align-top">
                              <span className="font-mono text-sm font-bold text-[#DFB96F]">
                                #{String(order.orderNumber).padStart(4, "0")}
                              </span>
                              <div className="mt-1">
                                <KitchenStatusPill
                                  label={`${order.orderType} · Held`}
                                  tone="amber"
                                />
                              </div>
                              <p className="mt-1 font-mono text-[10.5px] text-[#7F9587]">
                                {formatElapsed(order.createdAt, nowMs)}
                              </p>
                            </td>

                            <td className="px-4 py-3 align-top">
                              <p className="font-semibold text-[#FAF6EC]">
                                {order.customer || "Online Guest"}
                              </p>
                              {order.phone && (
                                <a
                                  href={`tel:${order.phone.replace(/\s+/g, "")}`}
                                  className="mt-0.5 block font-mono text-[11px] text-[#DFB96F]/90 hover:underline"
                                >
                                  {order.phone}
                                </a>
                              )}
                              {order.scheduledFor && (
                                <p className="mt-1 text-[11px] text-[#8EA395]">
                                  {order.scheduledFor}
                                </p>
                              )}
                            </td>

                            <td className="px-4 py-3 align-top">
                              <div className="space-y-0.5">
                                {order.items.slice(0, 3).map((it, idx) => (
                                  <p
                                    key={`${it.name}-${idx}`}
                                    className="text-xs text-[#E5ECE7]"
                                  >
                                    <span className="mr-1.5 font-mono font-bold text-[#DFB96F]">
                                      {it.qty}×
                                    </span>
                                    <span>{it.name}</span>
                                  </p>
                                ))}
                                {order.items.length > 3 && (
                                  <p className="text-[10.5px] text-[#DFB96F]/85">
                                    +{order.items.length - 3} more
                                  </p>
                                )}
                                {order.notes && (
                                  <p className="text-[10.5px] text-amber-300/90">
                                    Note: {order.notes}
                                  </p>
                                )}
                              </div>
                            </td>

                            <td className="px-4 py-3 align-top">
                              <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#9BB0A1]">
                                {payLabel}
                              </span>
                              <div className="mt-1 flex items-center gap-1.5">
                                <span className="truncate font-mono text-xs font-bold text-[#FAF6EC]">
                                  {order.paymentRef || "Awaiting PayMongo"}
                                </span>
                                {order.paymentRef && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleCopyOrderRef(order.id, order.paymentRef!)
                                    }
                                    className="inline-flex h-6 shrink-0 items-center gap-1 rounded border border-white/[0.1] bg-[#061009] px-1.5 text-[10px] text-[#DFB96F] hover:border-[#DFB96F]/50"
                                  >
                                    {copiedOrderRefId === order.id ? (
                                      <Check className="h-3 w-3 text-emerald-400" />
                                    ) : (
                                      <Copy className="h-3 w-3" />
                                    )}
                                  </button>
                                )}
                              </div>
                            </td>

                            <td className="px-4 py-3 align-top">
                              {order.paymentReceiptUrl || order.paymentReceiptPath ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleInspectReceipt({
                                      title: `Pick-up Order #${String(order.orderNumber).padStart(4, "0")} Receipt`,
                                      subtitle: `${order.customer || "Online Guest"} · ${payLabel} (${formatPeso(grandTotal)})`,
                                      refNumber: order.paymentRef,
                                      amountLabel: formatPeso(grandTotal),
                                      url: order.paymentReceiptUrl,
                                      path: order.paymentReceiptPath,
                                    })
                                  }
                                  className="inline-flex items-center gap-2 rounded-lg border border-emerald-400/30 bg-emerald-500/10 p-1 pr-2.5 text-[11px] font-semibold text-emerald-200 transition hover:bg-emerald-500/20"
                                >
                                  {order.paymentReceiptUrl ? (
                                    <img
                                      src={order.paymentReceiptUrl}
                                      alt={`Receipt for #${String(order.orderNumber).padStart(4, "0")}`}
                                      className="h-7 w-7 rounded object-cover"
                                    />
                                  ) : (
                                    <ImageIcon className="ml-1 h-4 w-4 text-emerald-300" />
                                  )}
                                  <span>View</span>
                                </button>
                              ) : (
                                <span className="text-[11px] text-[#5F7466]">—</span>
                              )}
                            </td>

                            <td className="px-4 py-3 text-right align-top">
                              <span className="font-mono text-sm font-bold tabular-nums text-[#FAF6EC]">
                                {formatPeso(grandTotal)}
                              </span>
                              <span className="mt-0.5 block text-[10.5px] text-amber-300/85">
                                100% Upfront
                              </span>
                            </td>

                            <td className="px-4 py-3 text-right align-top">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleConfirmPaymentReceived(order)}
                                  className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-lg bg-emerald-500 px-2.5 text-[11px] font-bold text-[#061009] transition hover:bg-emerald-400 disabled:opacity-50"
                                >
                                  <ShieldCheck className="h-3.5 w-3.5" />
                                  <span>Release Paid</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleRejectUnpaidOrder(order)}
                                  title="Reject unpaid / invalid reference"
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-400/30 bg-rose-500/10 text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
                                >
                                  <XCircle className="h-4 w-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </>
                  )}
                </tbody>
              </table>
            </KitchenTableFrame>
          </div>
        ) : tab === "reservations" ? (
          <div className="space-y-4">
            {pendingReservationPayments.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-amber-400/35 bg-amber-500/10 px-4 py-2.5 text-xs">
                <span className="inline-flex items-center gap-2 font-medium text-amber-100">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-amber-300" />
                  <span>
                    <strong className="text-amber-200">
                      {pendingReservationPayments.length} table reservation
                      {pendingReservationPayments.length === 1 ? "" : "s"}
                    </strong>{" "}
                    awaiting 50% downpayment verification before entering Confirmed Tables.
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => navigateTab("payments")}
                  className="rounded-lg bg-amber-400 px-3 py-1 text-[11px] font-bold text-[#08130B] transition hover:bg-amber-300"
                >
                  Verify 50% DP →
                </button>
              </div>
            )}

            {/* 21st.dev Table Reservations Data Table */}
            <KitchenTableFrame
              toolbar={
                <>
                  <KitchenSegmentedTabs
                    layoutGroupId="kitchen-res-filter"
                    value={reservationFilter}
                    onChange={setReservationFilter}
                    options={[
                      {
                        key: "active",
                        label: "Active Bookings",
                        shortLabel: "Active",
                        count: reservationCounts.active,
                      },
                      { key: "pending", label: "Pending", count: reservationCounts.pending },
                      {
                        key: "confirmed",
                        label: "Confirmed",
                        count: reservationCounts.confirmed,
                      },
                      { key: "seated", label: "Seated", count: reservationCounts.seated },
                      {
                        key: "completed",
                        label: "Completed",
                        count: reservationCounts.completed,
                      },
                      {
                        key: "cancelled",
                        label: "Cancelled",
                        count: reservationCounts.cancelled,
                      },
                    ]}
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative w-full sm:w-64">
                      <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#DFB96F]/80" />
                      <input
                        type="text"
                        value={reservationSearch}
                        onChange={(e) => setReservationSearch(e.target.value)}
                        placeholder="Search code, guest, phone, table…"
                        className="h-8.5 w-full rounded-lg border border-white/[0.1] bg-[#061009] pr-8 pl-8 text-xs text-[#FAF6EC] placeholder-[#6E8275] transition focus:border-[#DFB96F]/60 focus:outline-none"
                      />
                      {reservationSearch && (
                        <button
                          type="button"
                          onClick={() => setReservationSearch("")}
                          aria-label="Clear reservation search"
                          className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-[#8EA395] hover:text-white"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => void fetchReservations()}
                      className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#061009] px-3 text-xs font-medium text-[#FAF6EC] lg:hidden"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Refresh</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCreateSampleReservation()}
                      className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-[#DFB96F]/35 bg-[#DFB96F]/12 px-3 text-xs font-semibold text-[#DFB96F] lg:hidden"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Test</span>
                    </button>
                    {!IS_SUPABASE_LIVE &&
                      (reservationCounts.completed > 0 ||
                        reservationCounts.cancelled > 0) && (
                        <button
                          type="button"
                          onClick={async () => {
                            await clearFinishedReservations();
                            await fetchReservations();
                          }}
                          className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#061009] px-3 text-xs font-medium text-[#9BB0A1] transition hover:text-white"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Clear Done</span>
                        </button>
                      )}
                  </div>
                </>
              }
              footer={
                <>
                  <span>
                    Showing{" "}
                    <strong className="font-mono text-[#FAF6EC]">
                      {filteredReservations.length}
                    </strong>{" "}
                    of{" "}
                    <strong className="font-mono text-[#FAF6EC]">
                      {visibleReservations.length}
                    </strong>{" "}
                    bookings in this view
                  </span>
                  <span>
                    50% downpayment verified in Payments before appearing in Confirmed Tables
                  </span>
                </>
              }
            >
              <table className="w-full min-w-[840px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-white/[0.07] bg-[#08130B]/60 text-[10.5px] font-semibold uppercase tracking-[0.11em] text-[#7F9587]">
                    <th className="whitespace-nowrap px-3.5 py-2.5 w-[112px]">Booking</th>
                    <th className="whitespace-nowrap px-3 py-2.5 w-[155px]">Guest</th>
                    <th className="whitespace-nowrap px-3 py-2.5 w-[150px]">Visit &amp; Party</th>
                    <th className="whitespace-nowrap px-3 py-2.5">Pre-Order &amp; DP</th>
                    <th className="whitespace-nowrap px-3 py-2.5 w-[112px]">Table</th>
                    <th className="whitespace-nowrap px-3 py-2.5 w-[105px]">Status</th>
                    <th className="whitespace-nowrap px-3.5 py-2.5 w-[165px] text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-xs">
                  {filteredReservations.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-14 text-center">
                        <div className="mx-auto flex max-w-md flex-col items-center gap-2">
                          <span className="grid h-10 w-10 place-items-center rounded-xl border border-[#DFB96F]/25 bg-[#DFB96F]/10 text-[#DFB96F]">
                            <Calendar className="h-4.5 w-4.5" />
                          </span>
                          <p className="font-serif text-lg font-semibold text-[#FAF6EC]">
                            {reservationSearch
                              ? `No reservations matching "${reservationSearch}"`
                              : "No table reservations in this view"}
                          </p>
                          <p className="text-xs leading-relaxed text-[#8EA395]">
                            Confirmed table bookings appear here automatically once their{" "}
                            <strong className="text-[#DFB96F]">
                              50% pre-order downpayment
                            </strong>{" "}
                            is verified in the Payments gate.
                          </p>
                          {!reservationSearch && (
                            <button
                              type="button"
                              onClick={() => void handleCreateSampleReservation()}
                              className="mt-2 inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-[#DFB96F] px-3.5 text-xs font-bold text-[#08130B] transition hover:bg-[#E7C88B]"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              <span>Create Sample Table Booking</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredReservations.map((res) => {
                      const statusMeta = getReservationStatusDisplay(res.status);
                      const draftTable =
                        tableAssignDrafts[res.id] ?? res.assignedTable ?? "";
                      const isBusy = resBusyId === res.id;
                      const notifyKind: "confirmed" | "cancelled" =
                        res.status === "cancelled" ? "cancelled" : "confirmed";
                      const confirmSmsHref = buildOwnerSmsHref(
                        res,
                        notifyKind,
                        draftTable,
                      );
                      const confirmEmailHref = buildOwnerEmailHref(
                        res,
                        notifyKind,
                        draftTable,
                      );
                      const isCopied = copiedResId === res.id;

                      const resTone: StatusTone =
                        res.status === "confirmed"
                          ? "emerald"
                          : res.status === "seated"
                            ? "gold"
                            : res.status === "pending"
                              ? "amber"
                              : res.status === "cancelled"
                                ? "rose"
                                : "neutral";

                      return (
                        <tr
                          key={res.id}
                          className="transition-colors hover:bg-[#0E1F13]/80"
                        >
                          {/* BOOKING CODE */}
                          <td className="px-4 py-3 align-top">
                            <span className="font-mono text-sm font-bold text-[#DFB96F]">
                              #{res.bookingCode}
                            </span>
                            <p className="mt-0.5 text-[10.5px] text-[#7F9587]">
                              {formatElapsed(res.createdAt, nowMs)}
                            </p>
                          </td>

                          {/* GUEST */}
                          <td className="px-4 py-3 align-top">
                            <p className="font-semibold text-[#FAF6EC]">{res.guestName}</p>
                            {res.phone && (
                              <a
                                href={`tel:${res.phone.replace(/\s+/g, "")}`}
                                className="mt-0.5 inline-flex items-center gap-1 font-mono text-[11px] text-[#DFB96F]/90 hover:underline"
                              >
                                <Phone className="h-2.5 w-2.5" />
                                <span>{res.phone}</span>
                              </a>
                            )}
                            {res.email && (
                              <p className="mt-0.5 truncate text-[10.5px] text-[#7F9587]">
                                {res.email}
                              </p>
                            )}
                          </td>

                          {/* VISIT, SLOT & PARTY */}
                          <td className="px-3 py-3 align-top">
                            <p className="font-semibold text-[#FAF6EC]">
                              {formatReservationDate(res.visitDate)}
                            </p>
                            <p className="mt-0.5 text-[11px] text-[#8EA395]">
                              {res.timeSlot}
                            </p>
                            <p className="mt-1 inline-flex items-center gap-1 text-[10.5px] text-[#C8D6CD]">
                              <Users className="h-3 w-3 shrink-0 text-[#DFB96F]" />
                              <span>{res.partySize}</span>
                            </p>
                          </td>

                          {/* PRE-ORDER & 50% DP */}
                          <td className="px-3 py-3 align-top">
                            <div className="space-y-1">
                              {res.downpaymentAmount > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="rounded border border-emerald-400/25 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-emerald-300">
                                    DP {formatPeso(res.downpaymentAmount)}
                                  </span>
                                  {res.remainingBalance > 0 && (
                                    <span className="rounded border border-[#DFB96F]/25 bg-[#DFB96F]/10 px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-[#DFB96F]">
                                      Bal {formatPeso(res.remainingBalance)}
                                    </span>
                                  )}
                                  {(res.paymentReceiptUrl || res.paymentReceiptPath) && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void handleInspectReceipt({
                                          title: `Reservation #${res.bookingCode} · 50% DP Receipt`,
                                          subtitle: `${res.guestName} · ${getPaymentMethodLabel(res.paymentMethod)}`,
                                          refNumber: res.paymentRef,
                                          amountLabel: formatPeso(
                                            res.downpaymentAmount || 0,
                                          ),
                                          url: res.paymentReceiptUrl,
                                          path: res.paymentReceiptPath,
                                        })
                                      }
                                      className="inline-flex items-center gap-1 rounded border border-[#DFB96F]/30 bg-[#061009] px-1.5 py-0.5 text-[10px] font-semibold text-[#DFB96F] hover:bg-[#DFB96F]/15"
                                    >
                                      <ImageIcon className="h-2.5 w-2.5" />
                                      <span>Receipt</span>
                                    </button>
                                  )}
                                </div>
                              )}
                              {res.preorderItems && res.preorderItems.length > 0 && (
                                <p className="text-[11px] text-[#C8D6CD]">
                                  {res.preorderItems
                                    .map((it) => `${it.qty}× ${it.name}`)
                                    .join(" · ")}
                                </p>
                              )}
                              {res.notes && (
                                <p className="text-[10.5px] text-amber-300/90">
                                  Note: {res.notes}
                                </p>
                              )}
                            </div>
                          </td>

                          {/* ASSIGN TABLE */}
                          <td className="px-4 py-3 align-top">
                            {res.status === "pending" || res.status === "confirmed" ? (
                              <input
                                type="text"
                                value={draftTable}
                                onChange={(e) =>
                                  setTableAssignDrafts((prev) => ({
                                    ...prev,
                                    [res.id]: e.target.value,
                                  }))
                                }
                                placeholder="e.g. Table 4"
                                className="h-7.5 w-full rounded-lg border border-white/[0.1] bg-[#061009] px-2 text-[11px] text-[#FAF6EC] placeholder-[#5F7466] focus:border-[#DFB96F]/60 focus:outline-none"
                              />
                            ) : res.assignedTable ? (
                              <span className="inline-flex rounded-md border border-[#DFB96F]/30 bg-[#DFB96F]/10 px-2 py-0.5 text-[11px] font-semibold text-[#DFB96F]">
                                {res.assignedTable}
                              </span>
                            ) : (
                              <span className="text-[#5F7466]">—</span>
                            )}
                          </td>

                          {/* STATUS */}
                          <td className="px-4 py-3 align-top">
                            <KitchenStatusPill label={statusMeta.label} tone={resTone} />
                            {res.notifiedAt && (
                              <p className="mt-1 text-[10px] text-emerald-300/80">
                                Notified · {res.notifiedVia || "SMS"}
                              </p>
                            )}
                          </td>

                          {/* ACTIONS */}
                          <td className="px-4 py-3 text-right align-top">
                            <div className="flex flex-col items-end gap-1.5">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                {res.status === "pending" && (
                                  <>
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() =>
                                        void handleUpdateReservation(res, "confirmed")
                                      }
                                      className="inline-flex h-7.5 items-center gap-1 whitespace-nowrap rounded-lg bg-[#DFB96F] px-2.5 text-[11px] font-bold text-[#08130B] hover:bg-[#E7C88B] disabled:opacity-50"
                                    >
                                      <Check className="h-3.5 w-3.5" />
                                      <span>Confirm</span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() =>
                                        void handleUpdateReservation(res, "cancelled")
                                      }
                                      title="Decline booking"
                                      className="inline-flex h-7.5 w-7.5 items-center justify-center rounded-lg border border-rose-400/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 disabled:opacity-50"
                                    >
                                      <XCircle className="h-3.5 w-3.5" />
                                    </button>
                                  </>
                                )}

                                {res.status === "confirmed" && (
                                  <>
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() =>
                                        void handleUpdateReservation(res, "seated")
                                      }
                                      className="inline-flex h-7.5 items-center gap-1 whitespace-nowrap rounded-lg bg-emerald-500 px-2.5 text-[11px] font-bold text-[#061009] hover:bg-emerald-400 disabled:opacity-50"
                                    >
                                      <Users className="h-3.5 w-3.5" />
                                      <span>Seat</span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() =>
                                        void handleUpdateReservation(res, "cancelled")
                                      }
                                      title="Cancel booking"
                                      className="inline-flex h-7.5 w-7.5 items-center justify-center rounded-lg border border-white/[0.1] bg-[#061009] text-[#8EA395] hover:border-rose-400/35 hover:text-rose-300 disabled:opacity-50"
                                    >
                                      <XCircle className="h-3.5 w-3.5" />
                                    </button>
                                  </>
                                )}

                                {res.status === "seated" && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      void handleUpdateReservation(res, "completed")
                                    }
                                    className="inline-flex h-7.5 items-center gap-1 whitespace-nowrap rounded-lg bg-[#DFB96F] px-2.5 text-[11px] font-bold text-[#08130B] hover:bg-[#E7C88B] disabled:opacity-50"
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                    <span>Complete</span>
                                  </button>
                                )}

                                {res.status === "completed" && (
                                  <span className="text-[11px] text-[#7F9587]">
                                    Done · {formatElapsed(res.updatedAt, nowMs)}
                                  </span>
                                )}
                              </div>

                              {/* Compact Notify Guest Row (SMS / Email / Copy) */}
                              {(res.status === "confirmed" ||
                                res.status === "cancelled") && (
                                <div className="inline-flex items-center gap-1">
                                  {confirmSmsHref && (
                                    <a
                                      href={confirmSmsHref}
                                      onClick={() =>
                                        void handleMarkNotified(res.id, "SMS")
                                      }
                                      className="inline-flex h-6.5 items-center gap-1 rounded-md border border-[#DFB96F]/30 bg-[#DFB96F]/10 px-2 text-[10px] font-semibold text-[#DFB96F] hover:bg-[#DFB96F]/20"
                                    >
                                      <MessageSquare className="h-3 w-3" />
                                      <span>SMS</span>
                                    </a>
                                  )}
                                  {confirmEmailHref && (
                                    <a
                                      href={confirmEmailHref}
                                      onClick={() =>
                                        void handleMarkNotified(res.id, "Email")
                                      }
                                      className="inline-flex h-6.5 items-center gap-1 rounded-md border border-white/[0.1] bg-[#061009] px-2 text-[10px] font-medium text-[#C8D6CD] hover:border-[#DFB96F]/40"
                                    >
                                      <Mail className="h-3 w-3 text-[#DFB96F]" />
                                      <span>Email</span>
                                    </a>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleCopyGuestNotification(
                                        res,
                                        notifyKind,
                                        draftTable,
                                      )
                                    }
                                    className="inline-flex h-6.5 items-center gap-1 rounded-md border border-white/[0.1] bg-[#061009] px-2 text-[10px] font-medium text-[#C8D6CD] hover:border-[#DFB96F]/40"
                                  >
                                    {isCopied ? (
                                      <Check className="h-3 w-3 text-emerald-400" />
                                    ) : (
                                      <Copy className="h-3 w-3 text-[#DFB96F]" />
                                    )}
                                    <span>{isCopied ? "Copied" : "Copy"}</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </KitchenTableFrame>
          </div>
        ) : tab === "controls" ? (
          <KitchenStoreControls
            storeControls={storeControls}
            saving={storeSaving}
            error={storeError}
            notice={storeNotice}
            onUpdate={handleUpdateStoreControls}
          />
        ) : (
          <TableQrStudio activePin={activePin} />
        )}
      </main>

      {/* Private Payment Receipt Screenshot Lightbox (PIN-authenticated staff only) */}
      {receiptLightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={receiptLightbox.title}
          onClick={() => setReceiptLightbox(null)}
        >
          <div
            className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-[#DFB96F]/35 bg-[#0B170F] text-[#FAF6EC] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-[#08130B] px-5 py-3.5">
              <div className="min-w-0">
                <h3 className="truncate font-serif text-lg font-semibold text-[#FAF6EC]">
                  {receiptLightbox.title}
                </h3>
                <p className="truncate text-xs text-[#9BB0A1]">{receiptLightbox.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setReceiptLightbox(null)}
                aria-label="Close receipt viewer"
                className="rounded-full p-1.5 text-[#9BB0A1] transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {(receiptLightbox.refNumber || receiptLightbox.amountLabel) && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#0D1C11] px-5 py-2.5 text-xs">
                {receiptLightbox.refNumber && (
                  <span className="font-mono font-bold text-[#DFB96F]">
                    Entered Ref #: {receiptLightbox.refNumber}
                  </span>
                )}
                {receiptLightbox.amountLabel && (
                  <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono font-bold text-emerald-300 ring-1 ring-emerald-400/30">
                    Expected: {receiptLightbox.amountLabel}
                  </span>
                )}
              </div>
            )}

            <div className="flex flex-1 items-center justify-center overflow-auto bg-[#061009] p-4">
              {receiptLightbox.loading ? (
                <div className="flex flex-col items-center gap-2 py-12 text-xs text-[#B7C7BD]">
                  <Loader2 className="h-6 w-6 animate-spin text-[#DFB96F]" />
                  <span>Loading private receipt image…</span>
                </div>
              ) : receiptLightbox.error ? (
                <div className="space-y-3 py-10 text-center text-xs text-rose-200">
                  <p>{receiptLightbox.error}</p>
                  {receiptLightbox.path && (
                    <button
                      type="button"
                      onClick={() =>
                        void handleInspectReceipt({
                          title: receiptLightbox.title,
                          subtitle: receiptLightbox.subtitle,
                          refNumber: receiptLightbox.refNumber,
                          amountLabel: receiptLightbox.amountLabel,
                          path: receiptLightbox.path,
                        })
                      }
                      className="rounded-full bg-[#DFB96F] px-4 py-1.5 text-xs font-bold text-[#08130B]"
                    >
                      Retry Signed Link
                    </button>
                  )}
                </div>
              ) : (
                <img
                  src={receiptLightbox.url}
                  alt={receiptLightbox.title}
                  onError={() => {
                    if (receiptLightbox.path) {
                      void handleInspectReceipt({
                        title: receiptLightbox.title,
                        subtitle: receiptLightbox.subtitle,
                        refNumber: receiptLightbox.refNumber,
                        amountLabel: receiptLightbox.amountLabel,
                        path: receiptLightbox.path,
                      });
                    }
                  }}
                  className="max-h-[64vh] w-auto rounded-2xl border border-white/15 object-contain shadow-xl"
                />
              )}
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-white/10 bg-[#08130B] px-5 py-3 text-xs">
              <span className="text-[11px] text-[#8EA395]">
                Private signed link · Staff-only verification
              </span>
              <div className="flex items-center gap-2">
                {receiptLightbox.url && (
                  <a
                    href={receiptLightbox.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-full border border-[#DFB96F]/35 px-3 py-1.5 text-[11px] font-bold text-[#DFB96F] hover:bg-[#DFB96F]/15"
                  >
                    <ExternalLink className="h-3 w-3" />
                    <span>Full Size</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setReceiptLightbox(null)}
                  className="rounded-full bg-[#DFB96F] px-4 py-1.5 text-[11px] font-extrabold text-[#08130B] hover:bg-[#E7C88B]"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 1-Click Backup & Daily Sales Export Modal */}
      {backupOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="piyo-backup-title"
          onClick={() => setBackupOpen(false)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-3xl border border-[#DFB96F]/30 bg-[#0B170F] text-[#FAF6EC] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/10 bg-[#08130B] px-5 py-4">
              <div className="flex items-center gap-2.5">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#DFB96F]/15 text-[#DFB96F] ring-1 ring-[#DFB96F]/35">
                  <Database className="h-4 w-4" />
                </span>
                <div>
                  <h2 id="piyo-backup-title" className="font-serif text-xl font-semibold">
                    Backup &amp; Daily Sales Export
                  </h2>
                  <p className="text-[11px] text-[#9BB0A1]">
                    {IS_SUPABASE_LIVE
                      ? "Live Supabase Postgres snapshot · Save daily to PC or Google Drive"
                      : "Local Preview snapshot"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBackupOpen(false)}
                aria-label="Close backup modal"
                className="rounded-full p-1.5 text-[#9BB0A1] transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              {/* Live Summary Strip */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {[
                  {
                    label: "Paid Orders",
                    value: backupSnapshot ? String(backupSnapshot.counts.paidOrders) : "—",
                  },
                  {
                    label: "Paid Sales",
                    value: backupSnapshot
                      ? formatPeso(backupSnapshot.counts.paidRevenuePhp)
                      : "—",
                  },
                  {
                    label: "All Orders",
                    value: backupSnapshot ? String(backupSnapshot.counts.orders) : "—",
                  },
                  {
                    label: "Bookings",
                    value: backupSnapshot
                      ? String(backupSnapshot.counts.reservations)
                      : "—",
                  },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-2xl border border-white/10 bg-[#061009] px-3 py-2.5 text-center"
                  >
                    <p className="text-[9.5px] font-bold uppercase tracking-wider text-[#8EA395]">
                      {stat.label}
                    </p>
                    <p className="mt-0.5 font-serif text-lg font-bold text-[#DFB96F]">
                      {stat.value}
                    </p>
                  </div>
                ))}
              </div>

              {backupError && (
                <p className="rounded-xl border border-rose-400/30 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200">
                  {backupError}
                </p>
              )}

              {backupNotice && (
                <p className="flex items-center gap-1.5 rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-200">
                  <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  <span>{backupNotice}</span>
                </p>
              )}

              {/* 3 1-Click Export Cards */}
              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={backupLoading}
                  onClick={() => void handleRunBackupDownload("orders_csv")}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[#DFB96F]/35 bg-[#DFB96F]/10 px-4 py-3 text-left transition hover:bg-[#DFB96F]/20 disabled:opacity-50"
                >
                  <div className="flex items-center gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#DFB96F] text-[#08130B]">
                      <FileSpreadsheet className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-[#FAF6EC]">
                        Sales &amp; Orders (Excel / CSV)
                      </p>
                      <p className="text-[11px] text-[#B7C7BD]">
                        Order #, items, payment method, verified Ref #, totals — opens straight in Excel
                      </p>
                    </div>
                  </div>
                  <Download className="h-4 w-4 shrink-0 text-[#DFB96F]" />
                </button>

                <button
                  type="button"
                  disabled={backupLoading}
                  onClick={() => void handleRunBackupDownload("reservations_csv")}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl border border-white/12 bg-[#061009] px-4 py-3 text-left transition hover:border-[#DFB96F]/45 disabled:opacity-50"
                >
                  <div className="flex items-center gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/10 text-[#DFB96F]">
                      <Calendar className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-[#FAF6EC]">
                        Table Reservations (Excel / CSV)
                      </p>
                      <p className="text-[11px] text-[#9BB0A1]">
                        Booking codes, guest contacts, dates, party sizes &amp; assigned tables
                      </p>
                    </div>
                  </div>
                  <Download className="h-4 w-4 shrink-0 text-[#DFB96F]" />
                </button>

                <button
                  type="button"
                  disabled={backupLoading}
                  onClick={() => void handleRunBackupDownload("full_json")}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-left transition hover:bg-emerald-500/20 disabled:opacity-50"
                >
                  <div className="flex items-center gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-500/20 text-emerald-300">
                      <Database className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-[#FAF6EC]">
                        Full Database Backup (JSON)
                      </p>
                      <p className="text-[11px] text-emerald-200/80">
                        Complete snapshot of all Orders, Pending Payments, Bookings &amp; Payment Logs
                      </p>
                    </div>
                  </div>
                  <Download className="h-4 w-4 shrink-0 text-emerald-300" />
                </button>
              </div>

              {/* Footer Status */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-[11px] text-[#8EA395]">
                <span>
                  {lastBackupAt
                    ? `Last backup: ${new Date(lastBackupAt).toLocaleString("en-PH")}`
                    : "Tip: Download once every evening at closing time"}
                </span>
                <button
                  type="button"
                  disabled={backupLoading}
                  onClick={() => void handleOpenBackupModal()}
                  className="inline-flex items-center gap-1 font-bold text-[#DFB96F] hover:underline disabled:opacity-50"
                >
                  <RefreshCw className={`h-3 w-3 ${backupLoading ? "animate-spin" : ""}`} />
                  <span>Refresh Stats</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}

const SIGNED_QR_CACHE = new Map<
  string,
  { tables: SignedTableQr[]; qrMap: Record<string, string> }
>();

function TableQrStudio({ activePin }: { activePin: string }) {
  const cached = SIGNED_QR_CACHE.get(activePin);
  const [signedTables, setSignedTables] = useState<SignedTableQr[]>(
    () => cached?.tables || [],
  );
  const [qrMap, setQrMap] = useState<Record<string, string>>(
    () => cached?.qrMap || {},
  );
  const [qrLoading, setQrLoading] = useState(!cached);
  const [qrError, setQrError] = useState("");

  useEffect(() => {
    const existing = SIGNED_QR_CACHE.get(activePin);
    if (existing) {
      setSignedTables(existing.tables);
      setQrMap(existing.qrMap);
      setQrLoading(false);
      return;
    }

    let active = true;
    const loadSignedQrs = async () => {
      try {
        setQrLoading(true);
        setQrError("");
        const data = await fetchSignedTableQrs(activePin);
        if (!active) return;
        const tables = data.tables || [];
        setSignedTables(tables);

        // Generate all 12 QR data URLs in parallel for instant display
        const entries = await Promise.all(
          tables.map(async (t) => {
            try {
              const dataUrl = await QRCode.toDataURL(t.url, {
                width: 320,
                margin: 1,
                color: { dark: "#08130B", light: "#FAF6EC" },
              });
              return [t.tableNumber, dataUrl] as const;
            } catch {
              return [t.tableNumber, ""] as const;
            }
          }),
        );
        const next: Record<string, string> = {};
        for (const [k, v] of entries) {
          if (v) next[k] = v;
        }
        if (active) {
          SIGNED_QR_CACHE.set(activePin, { tables, qrMap: next });
          setQrMap(next);
        }
      } catch (err) {
        if (active) {
          setQrError(
            err instanceof Error
              ? err.message
              : "Could not load fixed Table QR codes right now.",
          );
        }
      } finally {
        if (active) setQrLoading(false);
      }
    };
    void loadSignedQrs();
    return () => {
      active = false;
    };
  }, [activePin]);

  return (
    <div className="space-y-5">
      {/* Compact Anti-Tamper Status Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-white/[0.08] bg-[#0A160E]/95 p-4 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#DFB96F]/30 bg-[#DFB96F]/12 text-[#DFB96F]">
            <Lock className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[#FAF6EC]">
                Fixed · Tables #1 – #{FIXED_TABLE_COUNT}
              </span>
              <span className="inline-flex items-center gap-1 rounded-md border border-emerald-400/25 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                <ShieldCheck className="h-3 w-3" />
                <span>Signed Anti-Tamper QR</span>
              </span>
            </div>
            <p className="mt-0.5 text-xs leading-relaxed text-[#8EA395]">
              Scanning locks the guest&apos;s Dine-In <strong className="text-[#DFB96F]">Table #</strong>{" "}
              automatically so nobody can edit the URL or change table numbers.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#DFB96F] px-3.5 text-xs font-bold text-[#08130B] transition hover:bg-[#E7C88B] lg:hidden"
        >
          <Printer className="h-3.5 w-3.5 shrink-0" />
          <span>Print Fixed QR Cards</span>
        </button>
      </div>

      {qrError && (
        <p className="rounded-xl border border-rose-400/35 bg-rose-500/12 px-4 py-3 text-xs font-medium text-rose-200 print:hidden">
          {qrError}
        </p>
      )}

      <div className="grid grid-cols-2 gap-3.5 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: FIXED_TABLE_COUNT }, (_, i) => String(i + 1)).map(
          (tableNum) => {
            const signed = signedTables.find((t) => t.tableNumber === tableNum);
            const tableUrl = signed?.url || "";
            return (
              <div
                key={tableNum}
                className="flex flex-col items-center rounded-2xl border border-[#DFB96F]/30 bg-[#FAF6EC] p-4 text-center text-[#08130B] shadow-lg transition hover:border-[#DFB96F]/60 sm:p-5"
              >
                <span className="text-[9.5px] font-bold uppercase tracking-[0.2em] text-[#8A5316]">
                  PIYO · Tagaytay
                </span>
                <h3 className="mt-1 font-serif text-xl font-bold sm:text-2xl">
                  Table #{tableNum}
                </h3>
                <span className="mt-1 inline-flex items-center gap-1 rounded-md bg-[#08130B]/[0.07] px-2 py-0.5 text-[9.5px] font-semibold text-[#3A4D40]">
                  <Lock className="h-2.5 w-2.5 text-[#8A5316]" />
                  <span>Fixed · Locked QR</span>
                </span>

                <div className="my-3.5 rounded-xl border border-[#08130B]/10 bg-[#FAF6EC] p-2 shadow-inner">
                  {!qrLoading && qrMap[tableNum] ? (
                    <img
                      src={qrMap[tableNum]}
                      alt={`Signed Fixed QR Code for PIYO Table #${tableNum}`}
                      className="h-28 w-28 object-contain sm:h-36 sm:w-36"
                    />
                  ) : (
                    <div className="grid h-28 w-28 animate-pulse place-items-center rounded-lg bg-[#08130B]/[0.06] text-[11px] font-medium text-[#6E8275] sm:h-36 sm:w-36">
                      Signing QR…
                    </div>
                  )}
                </div>

                {tableUrl ? (
                  <a
                    href={tableUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#08130B] px-3 text-[11px] font-bold text-[#FAF6EC] transition hover:bg-[#152517] print:hidden"
                    title={`Open locked signed link for Table #${tableNum}`}
                  >
                    <span className="sm:hidden">Test #{tableNum}</span>
                    <span className="hidden sm:inline">Test Table #{tableNum}</span>
                    <ExternalLink className="h-3 w-3 shrink-0 text-[#DFB96F]" />
                  </a>
                ) : (
                  <span className="inline-flex h-8 items-center rounded-xl bg-[#08130B]/10 px-3 text-[11px] font-semibold text-[#4B5E50] print:hidden">
                    Loading…
                  </span>
                )}
              </div>
            );
          },
        )}
      </div>
    </div>
  );
}
