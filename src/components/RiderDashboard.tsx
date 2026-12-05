import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  BellOff,
  Bike,
  Check,
  CheckCircle2,
  ChefHat,
  ChevronDown,
  Clock,
  Compass,
  Flame,
  Home,
  Lock,
  LogOut,
  MapPin,
  MessageSquare,
  Navigation,
  PackageCheck,
  Phone,
  Play,
  Plus,
  Radio,
  RefreshCw,
  ShieldCheck,
  Square,
  User,
} from "lucide-react";
import {
  buildCustomerOrderSmsHref,
  computeDistanceKm,
  createOrder,
  getDeliveryZoneForOrder,
  getOrderGrandTotal,
  getPaymentMethodLabel,
  IS_CLOUD_API_ENABLED,
  listOrders,
  markOrderSmsNotified,
  PIYO_ORIGIN_MAP,
  playKitchenBell,
  RIDER_CHECKPOINTS,
  subscribeToOrderUpdates,
  updateOrderStatus,
  type KitchenOrder,
} from "@/services/orderService";
import { DeliveryTrackerMap } from "@/components/DeliveryTrackerMap";

const SESSION_RIDER_PIN_KEY = "piyo_rider_pin_v1";
const SESSION_KITCHEN_PIN_KEY = "piyo_kitchen_pin_v1";
const STORAGE_RIDER_PROFILE_KEY = "piyo_rider_profile_v1";
const DEFAULT_LOCAL_PIN = "2025";

type RiderTab = "pickups" | "active" | "completed";

function getRiderTabFromHash(): RiderTab {
  if (typeof window === "undefined") return "pickups";
  const hash = window.location.hash.toLowerCase();
  if (hash.startsWith("#rider/active")) return "active";
  if (hash.startsWith("#rider/trips") || hash.startsWith("#rider/completed")) {
    return "completed";
  }
  return "pickups";
}

type RiderProfile = {
  name: string;
  shortName: string;
  initials: string;
  phone: string;
  plate: string;
};

const PRESET_RIDERS: RiderProfile[] = [
  {
    name: "Kuya Mark (PIYO Rider)",
    shortName: "Kuya Mark",
    initials: "KM",
    phone: "0917 812 4401",
    plate: "TAG-402",
  },
  {
    name: "Kuya Jun (PIYO Rider)",
    shortName: "Kuya Jun",
    initials: "KJ",
    phone: "0918 745 2290",
    plate: "TAG-618",
  },
  {
    name: "Kuya Leo (PIYO Rider)",
    shortName: "Kuya Leo",
    initials: "KL",
    phone: "0927 604 1188",
    plate: "TAG-905",
  },
];

function formatPeso(amount: number) {
  return `₱${Math.round(amount).toLocaleString("en-US")}`;
}

function formatElapsed(iso: string, nowMs: number) {
  const diffSec = Math.max(
    0,
    Math.floor((nowMs - new Date(iso).getTime()) / 1000),
  );
  if (diffSec < 45) return "Just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ${mins % 60}m ago`;
}

function getShortRiderName(profile: { name: string; shortName?: string }) {
  if (profile.shortName) return profile.shortName;
  return profile.name.replace(/\s*\(PIYO Rider\)\s*/i, "").trim() || profile.name;
}

export function RiderDashboard({
  onExit,
  onOpenKitchen,
}: {
  onExit: (section?: string) => void;
  onOpenKitchen?: () => void;
}) {
  const [riderProfile, setRiderProfile] = useState<RiderProfile>(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_RIDER_PROFILE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.name) {
          const matched = PRESET_RIDERS.find((r) => r.name === parsed.name);
          if (matched) return matched;
          const short = getShortRiderName(parsed);
          return {
            name: String(parsed.name),
            shortName: short,
            initials: short
              .split(/\s+/)
              .map((w) => w[0])
              .join("")
              .slice(0, 2)
              .toUpperCase(),
            phone: String(parsed.phone || PRESET_RIDERS[0].phone),
            plate: String(parsed.plate || PRESET_RIDERS[0].plate),
          };
        }
      }
    } catch {
      // Ignore
    }
    return PRESET_RIDERS[0];
  });

  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState("");
  const [activePin, setActivePin] = useState<string>(() => {
    try {
      return (
        window.sessionStorage.getItem(SESSION_RIDER_PIN_KEY) ||
        window.sessionStorage.getItem(SESSION_KITCHEN_PIN_KEY) ||
        ""
      );
    } catch {
      return "";
    }
  });
  const [unlocked, setUnlocked] = useState<boolean>(() => Boolean(activePin));
  const [isOnline, setIsOnline] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<RiderTab>(() =>
    getRiderTabFromHash(),
  );
  const [selectedActiveOrderId, setSelectedActiveOrderId] = useState<string | null>(
    null,
  );
  const [previewOrderId, setPreviewOrderId] = useState<string | null>(null);
  const [orders, setOrders] = useState<KitchenOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [gpsOrderId, setGpsOrderId] = useState<string | null>(null);
  const [gpsStatusText, setGpsStatusText] = useState("");
  const [simOrderId, setSimOrderId] = useState<string | null>(null);
  const gpsWatchIdRef = useRef<number | null>(null);
  const knownReadyIdsRef = useRef<Set<string>>(new Set());
  const initializedRef = useRef(false);
  const sidebarScrollRef = useRef<HTMLDivElement | null>(null);

  const navigateTab = useCallback(
    (nextTab: RiderTab, options?: { scrollTargetId?: string }) => {
      setProfileMenuOpen(false);
      setActiveTab(nextTab);
      try {
        const basePath =
          window.location.pathname.replace(/\/(kitchen|rider)\/?$/i, "/") || "/";
        const slug = nextTab === "completed" ? "trips" : nextTab;
        const nextHash = `#rider/${slug}`;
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
      if (options?.scrollTargetId) {
        window.requestAnimationFrame(() => {
          const target = document.getElementById(options.scrollTargetId!);
          if (target) {
            target.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        });
      } else {
        window.scrollTo({ top: 0, behavior: "auto" });
        sidebarScrollRef.current?.scrollTo({ top: 0, behavior: "auto" });
      }
    },
    [],
  );

  useEffect(() => {
    const syncTabFromHistory = () => {
      const hash = window.location.hash.toLowerCase();
      const path = window.location.pathname.toLowerCase();
      if (
        hash === "#rider" ||
        hash.startsWith("#rider/") ||
        path.endsWith("/rider") ||
        path.endsWith("/rider/")
      ) {
        setProfileMenuOpen(false);
        setActiveTab(getRiderTabFromHash());
        window.scrollTo({ top: 0, behavior: "auto" });
        sidebarScrollRef.current?.scrollTo({ top: 0, behavior: "auto" });
      }
    };
    window.addEventListener("hashchange", syncTabFromHistory);
    window.addEventListener("popstate", syncTabFromHistory);
    return () => {
      window.removeEventListener("hashchange", syncTabFromHistory);
      window.removeEventListener("popstate", syncTabFromHistory);
    };
  }, []);

  useEffect(() => {
    if (!profileMenuOpen) return undefined;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") setProfileMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [profileMenuOpen]);

  const selectRiderProfile = (profile: RiderProfile) => {
    setRiderProfile(profile);
    setProfileMenuOpen(false);
    try {
      window.localStorage.setItem(
        STORAGE_RIDER_PROFILE_KEY,
        JSON.stringify(profile),
      );
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  const fetchOrders = useCallback(
    async (pinToUse: string) => {
      try {
        setLoading(true);
        const list = await listOrders(pinToUse);
        setOrders(list);

        const readyDeliveries = list.filter(
          (o) => o.orderType === "Delivery" && o.status === "ready",
        );
        if (!initializedRef.current) {
          knownReadyIdsRef.current = new Set(readyDeliveries.map((o) => o.id));
          initializedRef.current = true;
        } else {
          const newlyReady = readyDeliveries.find(
            (o) => !knownReadyIdsRef.current.has(o.id),
          );
          if (newlyReady) {
            knownReadyIdsRef.current.add(newlyReady.id);
            if (isOnline && soundEnabled) playKitchenBell();
          }
        }
      } catch (err) {
        if (err instanceof Error && err.message === "INVALID_PIN") {
          setUnlocked(false);
          setActivePin("");
          setPinError("Incorrect Rider / Staff PIN.");
          try {
            window.sessionStorage.removeItem(SESSION_RIDER_PIN_KEY);
          } catch {
            // Ignore
          }
        }
      } finally {
        setLoading(false);
      }
    },
    [isOnline, soundEnabled],
  );

  useEffect(() => {
    if (!unlocked) return undefined;
    void fetchOrders(activePin);
    return subscribeToOrderUpdates(() => {
      void fetchOrders(activePin);
    }, 1500);
  }, [unlocked, activePin, fetchOrders]);

  const deliveryOrders = useMemo(
    () => orders.filter((o) => o.orderType === "Delivery"),
    [orders],
  );

  const readyPickups = useMemo(
    () => deliveryOrders.filter((o) => o.status === "ready"),
    [deliveryOrders],
  );

  const preparingPickups = useMemo(
    () =>
      deliveryOrders.filter(
        (o) =>
          o.status === "new" ||
          o.status === "accepted" ||
          o.status === "preparing",
      ),
    [deliveryOrders],
  );

  const activeDeliveries = useMemo(
    () => deliveryOrders.filter((o) => o.status === "out_for_delivery"),
    [deliveryOrders],
  );

  const completedDeliveries = useMemo(
    () => deliveryOrders.filter((o) => o.status === "completed"),
    [deliveryOrders],
  );

  const todayEarnings = useMemo(
    () =>
      completedDeliveries.reduce(
        (sum, o) => sum + Math.max(49, o.deliveryFee || 49),
        0,
      ),
    [completedDeliveries],
  );

  const selectedActiveOrder = useMemo(() => {
    if (activeDeliveries.length === 0) return null;
    if (selectedActiveOrderId) {
      const found = activeDeliveries.find((o) => o.id === selectedActiveOrderId);
      if (found) return found;
    }
    return activeDeliveries[0];
  }, [activeDeliveries, selectedActiveOrderId]);

  useEffect(() => {
    if (selectedActiveOrder && selectedActiveOrder.id !== selectedActiveOrderId) {
      setSelectedActiveOrderId(selectedActiveOrder.id);
    } else if (!selectedActiveOrder && selectedActiveOrderId !== null) {
      setSelectedActiveOrderId(null);
    }
  }, [selectedActiveOrder, selectedActiveOrderId]);

  // Determine which order is displayed on the full-bleed map stage
  const mapTargetOrder = useMemo(() => {
    if (activeTab === "active") return selectedActiveOrder;
    if (activeTab === "pickups") {
      const pool = [...readyPickups, ...preparingPickups];
      if (previewOrderId) {
        const found = pool.find((o) => o.id === previewOrderId);
        if (found) return found;
      }
      return pool[0] || selectedActiveOrder || null;
    }
    if (activeTab === "completed") {
      if (previewOrderId) {
        const found = completedDeliveries.find((o) => o.id === previewOrderId);
        if (found) return found;
      }
      return completedDeliveries[0] || selectedActiveOrder || null;
    }
    return selectedActiveOrder;
  }, [
    activeTab,
    selectedActiveOrder,
    readyPickups,
    preparingPickups,
    completedDeliveries,
    previewOrderId,
  ]);

  const stopPhoneGps = useCallback(() => {
    if (gpsWatchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(gpsWatchIdRef.current);
      gpsWatchIdRef.current = null;
    }
    setGpsOrderId(null);
    setGpsStatusText("");
  }, []);

  useEffect(() => () => stopPhoneGps(), [stopPhoneGps]);

  const handleLockSession = () => {
    stopPhoneGps();
    setSimOrderId(null);
    setProfileMenuOpen(false);
    setUnlocked(false);
    setActivePin("");
    setPinInput("");
    try {
      window.sessionStorage.removeItem(SESSION_RIDER_PIN_KEY);
      window.sessionStorage.removeItem(SESSION_KITCHEN_PIN_KEY);
    } catch {
      // Ignore
    }
  };

  const togglePhoneGps = (order: KitchenOrder) => {
    if (gpsOrderId === order.id) {
      stopPhoneGps();
      return;
    }
    if (!navigator.geolocation) {
      setGpsStatusText("GPS unavailable on this device — use Simulate instead.");
      return;
    }
    setSimOrderId(null);
    stopPhoneGps();
    setGpsOrderId(order.id);
    setGpsStatusText("Acquiring satellite GPS lock…");

    const zone = getDeliveryZoneForOrder(order);
    const destLat =
      typeof order.deliveryLat === "number" ? order.deliveryLat : zone.lat;
    const destLng =
      typeof order.deliveryLng === "number" ? order.deliveryLng : zone.lng;
    const totalDist = Math.max(
      0.4,
      computeDistanceKm(
        PIYO_ORIGIN_MAP.lat,
        PIYO_ORIGIN_MAP.lng,
        destLat,
        destLng,
      ),
    );

    let lastBroadcastAt = 0;
    gpsWatchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const now = Date.now();
        if (lastBroadcastAt > 0 && now - lastBroadcastAt < 1500) return;
        lastBroadcastAt = now;

        const curLat = pos.coords.latitude;
        const curLng = pos.coords.longitude;
        const remDist = computeDistanceKm(curLat, curLng, destLat, destLng);
        const pct = Math.max(
          10,
          Math.min(96, Math.round((1 - remDist / totalDist) * 100)),
        );
        setGpsStatusText(`Broadcasting live GPS · ${remDist} km remaining`);
        void updateOrderStatus(order.id, "out_for_delivery", activePin, {
          riderName: riderProfile.name,
          riderPhone: riderProfile.phone,
          riderLat: curLat,
          riderLng: curLng,
          riderProgress: pct,
          riderCheckpoint: `Live GPS · ${remDist} km away`,
        }).then(() => fetchOrders(activePin));
      },
      () => {
        setGpsStatusText(
          "Location access denied — tap a route stage or Simulate.",
        );
        stopPhoneGps();
      },
      { enableHighAccuracy: true, maximumAge: 2500, timeout: 10000 },
    );
  };

  useEffect(() => {
    if (!simOrderId) return undefined;
    const id = window.setInterval(() => {
      const target = activeDeliveries.find((o) => o.id === simOrderId);
      if (!target) {
        setSimOrderId(null);
        return;
      }
      const nextPct = Math.min(95, (target.riderProgress || 15) + 8);
      const isMetroRoute = (target.deliveryLat ?? 14.1) >= 14.37;
      const checkpoint =
        nextPct >= 85
          ? "Arriving near drop-off gate"
          : nextPct >= 45
            ? isMetroRoute
              ? "Cruising SLEX / Skyway → Metro Manila"
              : "Cruising Tagaytay–Nasugbu Hwy"
            : "Departed PIYO Km. 64";

      void updateOrderStatus(target.id, "out_for_delivery", activePin, {
        riderName: target.riderName || riderProfile.name,
        riderPhone: target.riderPhone || riderProfile.phone,
        riderProgress: nextPct,
        riderCheckpoint: checkpoint,
      }).then(() => fetchOrders(activePin));

      if (nextPct >= 95) {
        setSimOrderId(null);
      }
    }, 2000);
    return () => window.clearInterval(id);
  }, [simOrderId, activeDeliveries, activePin, riderProfile, fetchOrders]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pinInput.trim();
    if (!cleaned) return;
    setPinError("");

    if (!IS_CLOUD_API_ENABLED) {
      if (cleaned !== DEFAULT_LOCAL_PIN) {
        setPinError(`Local demo Rider PIN is ${DEFAULT_LOCAL_PIN}.`);
        return;
      }
      try {
        window.sessionStorage.setItem(SESSION_RIDER_PIN_KEY, cleaned);
        window.sessionStorage.setItem(SESSION_KITCHEN_PIN_KEY, cleaned);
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
      window.sessionStorage.setItem(SESSION_RIDER_PIN_KEY, cleaned);
      window.sessionStorage.setItem(SESSION_KITCHEN_PIN_KEY, cleaned);
      setActivePin(cleaned);
      setUnlocked(true);
      playKitchenBell();
    } catch {
      setPinError("Incorrect Staff PIN.");
    } finally {
      setLoading(false);
    }
  };

  const handleAcceptPickup = async (order: KitchenOrder) => {
    setBusyId(order.id);
    try {
      await updateOrderStatus(order.id, "out_for_delivery", activePin, {
        riderName: riderProfile.name,
        riderPhone: riderProfile.phone,
        riderProgress: 15,
        riderCheckpoint: "Departed PIYO Km. 64",
      });
      await fetchOrders(activePin);
      setSelectedActiveOrderId(order.id);
      navigateTab("active");
    } finally {
      setBusyId(null);
    }
  };

  const handleSetCheckpoint = async (
    order: KitchenOrder,
    progress: number,
    label: string,
  ) => {
    setBusyId(order.id);
    try {
      await updateOrderStatus(order.id, "out_for_delivery", activePin, {
        riderName: order.riderName || riderProfile.name,
        riderPhone: order.riderPhone || riderProfile.phone,
        riderProgress: progress,
        riderCheckpoint: label,
      });
      await fetchOrders(activePin);
    } finally {
      setBusyId(null);
    }
  };

  const handleCompleteDelivery = async (order: KitchenOrder) => {
    setBusyId(order.id);
    if (gpsOrderId === order.id) stopPhoneGps();
    if (simOrderId === order.id) setSimOrderId(null);
    try {
      await updateOrderStatus(order.id, "completed", activePin, {
        riderName: order.riderName || riderProfile.name,
        riderPhone: order.riderPhone || riderProfile.phone,
        riderProgress: 100,
        riderCheckpoint: "Delivered at doorstep",
      });
      await fetchOrders(activePin);
      navigateTab("completed");
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateDemoReadyOrder = async () => {
    const subtotal = 1398;
    const created = await createOrder({
      orderType: "Delivery",
      customer: "Carla Mendoza",
      phone: "0917 555 0194",
      deliveryZoneId: "mahogany-mendez",
      deliveryZone: "Mahogany / Mendez Crossing / Sky Ranch",
      deliveryAddress: "Wind Residences Tower 3 Unit 1408, Aguinaldo Hwy",
      deliveryLandmark: "Call at Tower 3 Lobby",
      deliveryLat: 14.1038,
      deliveryLng: 120.9462,
      deliveryEta: "25–35 min",
      deliveryFee: 69,
      total: subtotal + 69,
      paymentMethod: "GCash",
      paymentRef: "GC-9014823751",
      scheduledFor: "ASAP (Fastest)",
      notes: "Extra batwan broth & sili",
      items: [
        {
          name: "Bacolod Cansi",
          qty: 1,
          price: 666,
          meta: "Classic Sharing Bowl",
        },
        {
          name: "Bacolod Chicken Inasal",
          qty: 2,
          price: 366,
          meta: "Paa · Garlic Rice",
        },
      ],
      subtotal,
    });
    await updateOrderStatus(created.id, "ready", activePin);
    await fetchOrders(activePin);
    setPreviewOrderId(created.id);
  };

  /* =========================================================================
   * EDITORIAL LUXURY RIDER SIGN-IN PORTAL
   * ========================================================================= */
  if (!unlocked) {
    return (
      <div
        className="flex min-h-[100dvh] items-center justify-center bg-[#060E09] px-4 py-8 text-[#FAF6EC]"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 80% 55% at 50% 0%, rgba(223,185,111,0.10) 0%, rgba(6,14,9,0) 68%)",
        }}
      >
        <div className="grid w-full max-w-4xl overflow-hidden rounded-[32px] border border-[#DFB96F]/20 bg-[#08130B] shadow-[0_32px_90px_-24px_rgba(0,0,0,0.9)] md:grid-cols-12">
          {/* Left Editorial Brand Panel (Desktop) */}
          <div className="hidden flex-col justify-between border-r border-white/[0.07] bg-[#0B170F] p-8 md:col-span-5 md:flex">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-[#DFB96F]/30 bg-[#DFB96F]/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-[#DFB96F]">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                PIYO Tagaytay Fleet
              </span>
              <h1 className="mt-5 font-serif text-4xl font-semibold leading-[1.08] tracking-tight text-[#FAF6EC]">
                Delivery
                <span className="block text-[#DFB96F]">Dispatch</span>
              </h1>
              <p className="mt-3 text-xs leading-relaxed text-[#9BB0A1]">
                Real-time Tagaytay routing, cashless order handoff, and live customer GPS telemetry from Km. 64.
              </p>
            </div>

            <div className="space-y-3 border-t border-white/[0.08] pt-5 text-xs">
              <div className="flex items-center gap-2.5 text-[#CDD9D0]">
                <ShieldCheck className="h-4 w-4 text-[#DFB96F]" />
                <span>100% Prepaid Online Orders · ₱0 Cash Collect</span>
              </div>
              <div className="flex items-center gap-2.5 text-[#CDD9D0]">
                <Navigation className="h-4 w-4 text-[#DFB96F]" />
                <span>Google Maps &amp; Waze Turn-by-Turn Sync</span>
              </div>
              <div className="flex items-center gap-2.5 text-[#CDD9D0]">
                <Radio className="h-4 w-4 text-emerald-400" />
                <span>Live Customer Map GPS Broadcasting</span>
              </div>
            </div>
          </div>

          {/* Right Sign-In Form */}
          <div className="p-6 sm:p-8 md:col-span-7">
            <div className="mb-6 flex items-center gap-3 md:hidden">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-[#DFB96F]/30 bg-[#0D1C11] text-[#DFB96F]">
                <Bike className="h-5 w-5" />
              </span>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#DFB96F]">
                  PIYO Tagaytay Fleet
                </p>
                <h1 className="font-serif text-2xl font-semibold">
                  Rider Sign-In
                </h1>
              </div>
            </div>

            <p className="hidden text-[10px] font-bold uppercase tracking-[0.2em] text-[#8EA395] md:block">
              Select Active Rider &amp; Authenticate
            </p>

            <form onSubmit={handleUnlock} className="mt-4 space-y-5">
              <div className="space-y-2">
                {PRESET_RIDERS.map((r) => {
                  const selected = riderProfile.name === r.name;
                  return (
                    <button
                      key={r.name}
                      type="button"
                      onClick={() => selectRiderProfile(r)}
                      className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition ${
                        selected
                          ? "border-[#DFB96F]/60 bg-[#0F2016] text-[#FAF6EC]"
                          : "border-white/[0.08] bg-[#060E09]/70 text-[#B7C7BD] hover:border-white/20"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-xs font-bold ${
                            selected
                              ? "bg-[#DFB96F] text-[#08130B]"
                              : "border border-white/10 bg-[#0D1C11] text-[#DFB96F]"
                          }`}
                        >
                          {r.initials}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">
                            {r.shortName}
                          </p>
                          <p className="text-[11px] text-[#8EA395]">
                            {r.plate} · {r.phone}
                          </p>
                        </div>
                      </div>
                      {selected && (
                        <Check className="h-4 w-4 shrink-0 text-[#DFB96F]" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div>
                <label
                  htmlFor="piyo-rider-pin"
                  className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.18em] text-[#8EA395]"
                >
                  Staff Dispatch PIN
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#DFB96F]/70" />
                  <input
                    id="piyo-rider-pin"
                    type="password"
                    inputMode="numeric"
                    autoFocus
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value)}
                    placeholder="Enter 4-digit PIN"
                    className="w-full rounded-2xl border border-white/[0.12] bg-[#060E09] py-3.5 pr-4 pl-11 text-sm tracking-[0.28em] text-[#FAF6EC] placeholder:tracking-normal placeholder:text-[#5F7466] focus:border-[#DFB96F]/65 focus:outline-none"
                  />
                </div>
                {!IS_CLOUD_API_ENABLED && (
                  <p className="mt-2 text-[11px] text-[#8EA395]">
                    Local Live Sync — enter PIN{" "}
                    <strong className="font-mono text-[#DFB96F]">
                      {DEFAULT_LOCAL_PIN}
                    </strong>
                  </p>
                )}
                {pinError && (
                  <p className="mt-2 text-xs font-medium text-red-400">
                    {pinError}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#DFB96F] px-6 py-3.5 text-xs font-extrabold uppercase tracking-[0.16em] text-[#08130B] shadow-[0_14px_32px_-12px_rgba(223,185,111,0.55)] transition hover:bg-[#E7C88B] disabled:opacity-60"
              >
                <Bike className="h-4 w-4" />
                <span>Start Rider Shift</span>
              </button>
            </form>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-4 text-xs">
              {onOpenKitchen && (
                <button
                  type="button"
                  onClick={onOpenKitchen}
                  className="inline-flex items-center gap-1.5 font-semibold text-[#DFB96F] transition hover:text-[#E7C88B]"
                >
                  <ChefHat className="h-3.5 w-3.5" />
                  <span>Kitchen KDS</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onExit("home")}
                className="inline-flex items-center gap-1.5 font-medium text-[#8EA395] transition hover:text-[#FAF6EC]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Customer Website</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* =========================================================================
   * MAIN FULL-VIEWPORT APPLICATION SHELL
   * - Desktop (lg+): Fixed 100dvh Split-Viewport (Left Editorial Operations Rail + Right Full-Bleed Map)
   * - Mobile (<lg): Native Driver App (Full-Width Map + Overlapping Bottom Sheet + Frosted Bottom Bar)
   * ========================================================================= */
  const showMobileActiveMap = activeTab === "active" && Boolean(selectedActiveOrder);
  const activeOrder = selectedActiveOrder;
  const activeZone = activeOrder ? getDeliveryZoneForOrder(activeOrder) : null;
  const activeDestLat =
    activeOrder && typeof activeOrder.deliveryLat === "number"
      ? activeOrder.deliveryLat
      : activeZone?.lat ?? PIYO_ORIGIN_MAP.lat;
  const activeDestLng =
    activeOrder && typeof activeOrder.deliveryLng === "number"
      ? activeOrder.deliveryLng
      : activeZone?.lng ?? PIYO_ORIGIN_MAP.lng;
  const activeProgressPct = activeOrder
    ? Math.max(10, Math.min(100, Math.round(activeOrder.riderProgress || 15)))
    : 0;
  const activeGmapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${activeDestLat},${activeDestLng}&travelmode=driving&dir_action=navigate`;
  const activeWazeUrl = `https://waze.com/ul?ll=${activeDestLat},${activeDestLng}&navigate=yes`;
  const activeSmsHref = activeOrder
    ? buildCustomerOrderSmsHref(activeOrder, "out_for_delivery") || ""
    : "";
  const activeArrivedSmsHref = activeOrder
    ? buildCustomerOrderSmsHref(
        activeOrder,
        "out_for_delivery",
        `PIYO Grill: Hi ${activeOrder.customer || "Ma'am/Sir"}, this is ${
          activeOrder.riderName || riderProfile.name
        }. I've arrived outside your drop-off gate with Order #${String(
          activeOrder.orderNumber,
        ).padStart(4, "0")}!`,
      ) || ""
    : "";
  const isBroadcastingActiveGps = Boolean(
    activeOrder && gpsOrderId === activeOrder.id,
  );
  const isSimulatingActive = Boolean(
    activeOrder && simOrderId === activeOrder.id,
  );

  return (
    <div className="flex min-h-[100dvh] flex-col overflow-x-clip bg-[#060E09] pb-[72px] text-[#FAF6EC] lg:h-[100dvh] lg:overflow-hidden lg:pb-0">
      {/* =====================================================================
       * SLIM EXECUTIVE TOP NAVIGATION BAR
       * ===================================================================== */}
      <header className="sticky top-0 z-40 shrink-0 border-b border-white/[0.08] bg-[#08130B]/95 backdrop-blur-md">
        <div className="flex h-14 items-center justify-between gap-2 px-3 sm:px-5 lg:h-[60px] lg:px-6">
          {/* Left: Rider Profile Identity & Switcher */}
          <div className="relative flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setProfileMenuOpen((v) => !v)}
              aria-expanded={profileMenuOpen}
              className="group flex min-w-0 items-center gap-2.5 rounded-full py-1 pr-2.5 text-left transition hover:bg-white/[0.04]"
              title="Switch rider profile or navigate"
            >
              <span className="relative grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[#DFB96F]/35 bg-[#0D1C11] text-xs font-bold text-[#DFB96F]">
                {riderProfile.initials}
                <span
                  className={`absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-[#08130B] ${
                    isOnline ? "bg-emerald-400" : "bg-[#5D7064]"
                  }`}
                />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <p className="truncate font-serif text-[14.5px] font-semibold leading-tight text-[#FAF6EC]">
                    {riderProfile.shortName}
                  </p>
                  <ChevronDown
                    className={`h-3.5 w-3.5 shrink-0 text-[#8EA395] transition-transform ${
                      profileMenuOpen ? "rotate-180 text-[#DFB96F]" : ""
                    }`}
                  />
                </div>
                <p className="truncate text-[10px] tracking-wide text-[#8EA395]">
                  {riderProfile.plate}
                  <span className="hidden sm:inline"> · PIYO Tagaytay Fleet</span>
                </p>
              </div>
            </button>

            {profileMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setProfileMenuOpen(false)}
                />
                <div className="absolute top-full left-0 z-50 mt-2 w-64 rounded-2xl border border-[#DFB96F]/25 bg-[#0B160F] p-2 shadow-[0_24px_56px_-12px_rgba(0,0,0,0.9)]">
                  <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#DFB96F]">
                    Active Rider
                  </p>
                  <div className="space-y-0.5">
                    {PRESET_RIDERS.map((r) => {
                      const selected = riderProfile.name === r.name;
                      return (
                        <button
                          key={r.name}
                          type="button"
                          onClick={() => selectRiderProfile(r)}
                          className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs transition ${
                            selected
                              ? "bg-[#DFB96F]/15 text-[#FAF6EC]"
                              : "text-[#B7C7BD] hover:bg-white/[0.05]"
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold">{r.shortName}</p>
                            <p className="text-[10px] text-[#8EA395]">
                              {r.plate} · {r.phone}
                            </p>
                          </div>
                          {selected && (
                            <Check className="h-3.5 w-3.5 shrink-0 text-[#DFB96F]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-2 space-y-0.5 border-t border-white/[0.08] pt-2">
                    <p className="px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#8EA395]">
                      Navigate
                    </p>
                    {onOpenKitchen && (
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          onOpenKitchen();
                        }}
                        className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-[#DFB96F] transition hover:bg-white/[0.05] lg:hidden"
                      >
                        <ChefHat className="h-3.5 w-3.5" />
                        <span>Kitchen &amp; Cashier KDS</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onExit("menu");
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-[#FAF6EC] transition hover:bg-white/[0.05] lg:hidden"
                    >
                      <ArrowLeft className="h-3.5 w-3.5 text-[#DFB96F]" />
                      <span>Online Menu</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onExit("home");
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-[#B7C7BD] transition hover:bg-white/[0.05]"
                    >
                      <Home className="h-3.5 w-3.5 text-[#8EA395]" />
                      <span>PIYO Home Website</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleLockSession}
                      className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-red-300/90 transition hover:bg-red-500/12"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Lock Session</span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Center (Desktop Web View): Editorial Segmented Tabs */}
          <nav
            aria-label="Rider sections"
            className="hidden items-center gap-1 rounded-full border border-white/[0.08] bg-[#060E09] p-1 lg:inline-flex"
          >
            <button
              type="button"
              onClick={() => navigateTab("pickups")}
              aria-current={activeTab === "pickups" ? "page" : undefined}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                activeTab === "pickups"
                  ? "bg-[#DFB96F] text-[#08130B]"
                  : "text-[#9BB0A1] hover:text-[#FAF6EC]"
              }`}
            >
              <PackageCheck className="h-3.5 w-3.5" />
              <span>Pickups</span>
              {readyPickups.length > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                    activeTab === "pickups"
                      ? "bg-[#08130B]/15 text-[#08130B]"
                      : "bg-red-500 text-white"
                  }`}
                >
                  {readyPickups.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigateTab("active")}
              aria-current={activeTab === "active" ? "page" : undefined}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                activeTab === "active"
                  ? "bg-[#DFB96F] text-[#08130B]"
                  : "text-[#9BB0A1] hover:text-[#FAF6EC]"
              }`}
            >
              <Bike className="h-3.5 w-3.5" />
              <span>Active Trip</span>
              {activeDeliveries.length > 0 && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                    activeTab === "active"
                      ? "bg-[#08130B]/15 text-[#08130B]"
                      : "bg-emerald-500/20 text-emerald-300"
                  }`}
                >
                  {activeDeliveries.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigateTab("completed")}
              aria-current={activeTab === "completed" ? "page" : undefined}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                activeTab === "completed"
                  ? "bg-[#DFB96F] text-[#08130B]"
                  : "text-[#9BB0A1] hover:text-[#FAF6EC]"
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Trips</span>
              <span className="font-mono text-[10.5px] opacity-75">
                ({completedDeliveries.length})
              </span>
            </button>
          </nav>

          {/* Right: Inline Shift Earnings + Duty Status + Staff Actions */}
          <div className="flex shrink-0 items-center gap-1.5 lg:gap-2">
            {/* Compact Desktop Shift Earnings Readout */}
            <button
              type="button"
              onClick={() => navigateTab("completed")}
              className="hidden items-center gap-2 rounded-full border border-white/[0.08] bg-[#0D1C11]/70 px-3 py-1.5 text-xs transition hover:border-[#DFB96F]/35 lg:inline-flex"
              title="View shift earnings ledger"
            >
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8EA395]">
                Shift Fees
              </span>
              <span className="font-serif text-sm font-semibold tabular-nums text-[#DFB96F]">
                {formatPeso(todayEarnings)}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setIsOnline((v) => !v)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[11px] font-semibold transition lg:h-9 lg:px-3.5 lg:text-xs ${
                isOnline
                  ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/18"
                  : "border-white/[0.1] bg-[#0D1C11] text-[#8EA395] hover:text-[#FAF6EC]"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isOnline ? "animate-pulse bg-emerald-400" : "bg-[#5D7064]"
                }`}
              />
              <span>{isOnline ? "Online" : "Offline"}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) playKitchenBell();
              }}
              aria-label={
                soundEnabled ? "Mute pickup chime" : "Enable pickup chime"
              }
              title={soundEnabled ? "Alerts ON" : "Alerts Muted"}
              className={`grid h-8 w-8 place-items-center rounded-full border transition lg:h-9 lg:w-9 ${
                soundEnabled
                  ? "border-white/[0.1] bg-[#0D1C11] text-[#DFB96F] hover:border-[#DFB96F]/40"
                  : "border-white/[0.08] bg-[#0D1C11] text-[#687C6F]"
              }`}
            >
              {soundEnabled ? (
                <Bell className="h-3.5 w-3.5" />
              ) : (
                <BellOff className="h-3.5 w-3.5" />
              )}
            </button>

            {onOpenKitchen && (
              <button
                type="button"
                onClick={onOpenKitchen}
                title="Switch to Kitchen KDS"
                className="hidden h-9 items-center justify-center gap-1.5 rounded-full border border-[#DFB96F]/28 bg-[#0D1C11] px-3.5 text-xs font-semibold text-[#DFB96F] transition hover:border-[#DFB96F]/55 hover:bg-[#14291B] lg:inline-flex"
              >
                <ChefHat className="h-3.5 w-3.5" />
                <span>Kitchen</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onExit("menu")}
              title="Back to Customer Menu"
              className="inline-flex h-8 items-center justify-center gap-1 rounded-full border border-white/[0.12] bg-[#0D1C11] px-2.5 text-[11px] font-semibold text-[#FAF6EC] transition hover:border-[#DFB96F]/45 lg:h-9 lg:gap-1.5 lg:px-3.5 lg:text-xs"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#DFB96F]" />
              <span>Menu</span>
            </button>
          </div>
        </div>
      </header>

      {/* =====================================================================
       * FULL-BLEED SPLIT-VIEWPORT WORKSPACE
       * - Single shared live Leaflet map (Right full-bleed on desktop, Top edge-to-edge on mobile Active Trip)
       * - Left Editorial Operations Rail on desktop / Overlapping Native Bottom Sheet on mobile
       * ===================================================================== */}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* -------------------------------------------------------------------
         * SINGLE FULL-BLEED LIVE GOOGLE MAP STAGE
         * - Desktop: Always visible, fills 100% of right viewport edge-to-edge
         * - Mobile: Edge-to-edge top hero on Active Trip, hidden on Pickups/Trips
         * ------------------------------------------------------------------- */}
        <section
          aria-label="Live Tagaytay delivery map"
          className={`relative order-1 lg:order-2 lg:block lg:h-full lg:flex-1 ${
            showMobileActiveMap
              ? "block h-[42dvh] min-h-[260px] max-h-[380px] shrink-0 lg:max-h-none"
              : "hidden"
          }`}
        >
          <DeliveryTrackerMap
            order={mapTargetOrder}
            variant={
              mapTargetOrder && activeTab === "active"
                ? "live"
                : mapTargetOrder
                  ? "preview"
                  : "preview"
            }
            fullBleed
            hideFooter
            topBarClass="inset-x-3 top-3 sm:inset-x-4 sm:top-4"
            controlsPositionClass={
              showMobileActiveMap
                ? "right-3 bottom-8 lg:right-4 lg:bottom-28"
                : "right-4 bottom-24"
            }
          />

          {/* DESKTOP FLOATING FROSTED-GLASS TELEMETRY HUD OVER BOTTOM OF MAP (Active Trip) */}
          {activeTab === "active" && activeOrder && (
            <div className="pointer-events-auto absolute bottom-5 left-1/2 z-[420] hidden w-[min(660px,calc(100%-32px))] -translate-x-1/2 rounded-2xl border border-[#DFB96F]/28 bg-[#08130B]/92 px-4 py-3.5 shadow-[0_24px_56px_-12px_rgba(0,0,0,0.85)] backdrop-blur-xl lg:block">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-emerald-400" />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#FAF6EC]">
                      {activeOrder.riderCheckpoint ||
                        "En route along Tagaytay–Nasugbu Hwy"}
                    </p>
                    <p className="text-[10.5px] text-[#9BB0A1]">
                      {gpsStatusText ||
                        `Order #${String(activeOrder.orderNumber).padStart(4, "0")} · Syncing live with customer map`}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => togglePhoneGps(activeOrder)}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[11px] font-semibold transition ${
                      isBroadcastingActiveGps
                        ? "border-red-400/50 bg-red-500/20 text-red-200 hover:bg-red-500/30"
                        : "border-[#DFB96F]/40 bg-[#DFB96F]/14 text-[#DFB96F] hover:bg-[#DFB96F]/24"
                    }`}
                  >
                    <Radio
                      className={`h-3.5 w-3.5 ${
                        isBroadcastingActiveGps ? "animate-pulse" : ""
                      }`}
                    />
                    <span>
                      {isBroadcastingActiveGps ? "Stop GPS" : "Broadcast GPS"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (isBroadcastingActiveGps) stopPhoneGps();
                      setSimOrderId(
                        isSimulatingActive ? null : activeOrder.id,
                      );
                    }}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[11px] font-semibold transition ${
                      isSimulatingActive
                        ? "border-amber-400/50 bg-amber-500/18 text-amber-200"
                        : "border-white/[0.12] bg-white/[0.04] text-[#B7C7BD] hover:border-white/25 hover:text-[#FAF6EC]"
                    }`}
                  >
                    {isSimulatingActive ? (
                      <>
                        <Square className="h-3 w-3 fill-current" />
                        <span>Stop</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-3 w-3 fill-current" />
                        <span>Simulate</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Connected Route Progress Track & Stage Milestones */}
              <div className="mt-3">
                <div className="mb-2 h-1 w-full overflow-hidden rounded-full bg-white/[0.1]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#DFB96F] to-emerald-400 transition-all duration-500"
                    style={{ width: `${activeProgressPct}%` }}
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {RIDER_CHECKPOINTS.map((cp) => {
                    const reached = (activeOrder.riderProgress || 0) >= cp.progress;
                    const current =
                      reached &&
                      (activeOrder.riderProgress || 0) < cp.progress + 30;
                    return (
                      <button
                        key={cp.progress}
                        type="button"
                        disabled={busyId === activeOrder.id}
                        onClick={() =>
                          void handleSetCheckpoint(
                            activeOrder,
                            cp.progress,
                            cp.label,
                          )
                        }
                        className={`flex items-center justify-between rounded-xl border px-3 py-1.5 text-[11px] transition ${
                          current
                            ? "border-[#DFB96F]/60 bg-[#DFB96F]/16 font-semibold text-[#FAF6EC]"
                            : reached
                              ? "border-emerald-400/20 bg-white/[0.04] text-emerald-200/90"
                              : "border-white/[0.08] bg-white/[0.02] text-[#9BB0A1] hover:border-white/20 hover:text-[#FAF6EC]"
                        }`}
                      >
                        <span>{cp.short}</span>
                        <span
                          className={`font-mono text-[10px] ${
                            current ? "text-[#DFB96F]" : "opacity-70"
                          }`}
                        >
                          {cp.progress}%
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* DESKTOP FLOATING ROUTE PREVIEW PILL (Pickups / Trips Tabs) */}
          {activeTab !== "active" && (
            <div className="pointer-events-auto absolute bottom-5 left-1/2 z-[420] hidden -translate-x-1/2 items-center gap-3 rounded-full border border-[#DFB96F]/28 bg-[#08130B]/92 px-5 py-2.5 text-xs shadow-2xl backdrop-blur-xl lg:inline-flex">
              <span className="h-2 w-2 rounded-full bg-[#DFB96F]" />
              {mapTargetOrder ? (
                <>
                  <span className="font-mono font-bold text-[#DFB96F]">
                    #{String(mapTargetOrder.orderNumber).padStart(4, "0")}
                  </span>
                  <span className="max-w-[300px] truncate font-medium text-[#FAF6EC]">
                    {mapTargetOrder.deliveryAddress ||
                      mapTargetOrder.deliveryZone}
                  </span>
                  <span className="text-[#8EA395]">
                    · {mapTargetOrder.deliveryEta || "25–35 min"}
                  </span>
                </>
              ) : (
                <span className="text-[#CDD9D0]">
                  <strong className="text-[#DFB96F]">PIYO Grill Km. 64</strong>{" "}
                  · Tagaytay–Nasugbu Hwy Dispatch Ready
                </span>
              )}
            </div>
          )}
        </section>

        {/* -------------------------------------------------------------------
         * OPERATIONS SIDEBAR (Desktop Left Rail) / NATIVE BOTTOM SHEET (Mobile)
         * ------------------------------------------------------------------- */}
        <aside
          className={`order-2 flex min-h-0 flex-1 flex-col bg-[#08130B] lg:order-1 lg:h-full lg:w-[420px] lg:flex-none lg:shrink-0 lg:border-r lg:border-white/[0.08] xl:w-[452px] ${
            showMobileActiveMap
              ? "relative z-10 -mt-5 rounded-t-[28px] border-t border-[#DFB96F]/25 shadow-[0_-18px_45px_rgba(0,0,0,0.75)] lg:mt-0 lg:rounded-none lg:border-t-0 lg:shadow-none"
              : ""
          }`}
        >
          {/* Mobile Native Bottom-Sheet Drag Indicator */}
          {showMobileActiveMap && (
            <div className="flex justify-center pt-2.5 pb-1 lg:hidden">
              <span className="h-1 w-10 rounded-full bg-white/20" />
            </div>
          )}

          {/* Persistent 1-Tap Return Banner if Active Trip is running while browsing Pickups/Trips */}
          {activeOrder && activeTab !== "active" && (
            <button
              type="button"
              onClick={() => navigateTab("active")}
              className="flex shrink-0 items-center justify-between gap-3 border-b border-emerald-400/20 bg-[#0D1F14] px-4 py-3 text-left transition hover:bg-[#11281A] sm:px-5"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-emerald-400" />
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-300">
                    Active Trip · {activeProgressPct}% On Route
                  </p>
                  <p className="truncate text-xs font-semibold text-[#FAF6EC]">
                    #{String(activeOrder.orderNumber).padStart(4, "0")} ·{" "}
                    {activeOrder.customer || "Tagaytay Customer"}
                  </p>
                </div>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#DFB96F] px-3 py-1 text-[10.5px] font-bold text-[#08130B]">
                <span>Resume</span>
                <ArrowRight className="h-3 w-3" />
              </span>
            </button>
          )}

          {/* Scrollable Editorial Operations Pane */}
          <div
            ref={sidebarScrollRef}
            className="flex-1 overflow-y-auto"
          >
            {/* ===============================================================
             * VIEW 1: PICKUPS QUEUE
             * =============================================================== */}
            {activeTab === "pickups" && (
              <div className="divide-y divide-white/[0.07]">
                {/* Compact Interactive Shift Metrics Bar (Mobile only — Desktop header already shows tab counts & Shift Fees) */}
                <div className="grid grid-cols-3 divide-x divide-white/[0.07] bg-[#0A160E] lg:hidden">
                  <button
                    type="button"
                    onClick={() => navigateTab("pickups")}
                    className="px-3 py-3 text-center transition hover:bg-white/[0.025]"
                  >
                    <p className="text-[9.5px] font-semibold uppercase tracking-[0.16em] text-[#DFB96F]">
                      Ready
                    </p>
                    <p className="mt-0.5 font-serif text-xl font-semibold tabular-nums text-[#FAF6EC]">
                      {readyPickups.length}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTab("active")}
                    className="px-3 py-3 text-center transition hover:bg-white/[0.025]"
                  >
                    <p className="text-[9.5px] font-semibold uppercase tracking-[0.16em] text-[#8EA395]">
                      Active
                    </p>
                    <p className="mt-0.5 font-serif text-xl font-semibold tabular-nums text-emerald-300">
                      {activeDeliveries.length}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTab("completed")}
                    className="px-3 py-3 text-center transition hover:bg-white/[0.025]"
                  >
                    <p className="text-[9.5px] font-semibold uppercase tracking-[0.16em] text-[#8EA395]">
                      Shift Fees
                    </p>
                    <p className="mt-0.5 font-serif text-xl font-semibold tabular-nums text-[#DFB96F]">
                      {formatPeso(todayEarnings)}
                    </p>
                  </button>
                </div>

                {/* Queue Header & Quick Actions */}
                <div className="px-4 py-4 sm:px-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="font-serif text-xl font-semibold text-[#FAF6EC]">
                        Ready for Pickup
                      </h2>
                      <p className="mt-0.5 text-[11px] text-[#8EA395]">
                        PIYO Grill Km. 64 · Prepaid online orders only
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void fetchOrders(activePin)}
                      className="inline-flex h-8 items-center gap-1 rounded-full border border-white/[0.1] bg-[#0D1C11] px-2.5 text-[11px] font-semibold text-[#B7C7BD] transition hover:border-[#DFB96F]/40 hover:text-[#FAF6EC]"
                    >
                      <RefreshCw
                        className={`h-3 w-3 ${loading ? "animate-spin" : ""}`}
                      />
                      <span>Sync</span>
                    </button>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${PIYO_ORIGIN_MAP.lat},${PIYO_ORIGIN_MAP.lng}&travelmode=driving&dir_action=navigate`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-[#0D1C11] px-3 py-1.5 text-[11px] font-semibold text-[#FAF6EC] transition hover:border-[#DFB96F]/45"
                    >
                      <Navigation className="h-3 w-3 text-[#DFB96F]" />
                      <span>Navigate to PIYO</span>
                    </a>
                    {readyPickups.length > 0 && (
                      <button
                        type="button"
                        onClick={() => void handleCreateDemoReadyOrder()}
                        className="inline-flex items-center gap-1 rounded-full border border-[#DFB96F]/30 bg-[#DFB96F]/10 px-3 py-1.5 text-[11px] font-semibold text-[#DFB96F] transition hover:bg-[#DFB96F]/20"
                      >
                        <Plus className="h-3 w-3" />
                        <span>Demo Pickup</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Ready Pickups List */}
                {readyPickups.length === 0 ? (
                  <div className="px-5 py-12 text-center">
                    <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl border border-[#DFB96F]/25 bg-[#0D1C11] text-[#DFB96F]">
                      <PackageCheck className="h-5 w-5" />
                    </div>
                    <p className="font-serif text-lg font-semibold text-[#FAF6EC]">
                      Queue is clear
                    </p>
                    <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-[#8EA395]">
                      Packed deliveries from PIYO Kitchen chime automatically and appear here for 1-tap dispatch.
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleCreateDemoReadyOrder()}
                      className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#DFB96F] px-4 py-2 text-xs font-bold text-[#08130B] transition hover:bg-[#E7C88B]"
                    >
                      <Bike className="h-3.5 w-3.5" />
                      <span>Create Demo Pickup</span>
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-white/[0.07]">
                    {readyPickups.map((order) => {
                      const zone = getDeliveryZoneForOrder(order);
                      const destLat =
                        typeof order.deliveryLat === "number"
                          ? order.deliveryLat
                          : zone.lat;
                      const destLng =
                        typeof order.deliveryLng === "number"
                          ? order.deliveryLng
                          : zone.lng;
                      const distKm = computeDistanceKm(
                        PIYO_ORIGIN_MAP.lat,
                        PIYO_ORIGIN_MAP.lng,
                        destLat,
                        destLng,
                      );
                      const isSelected = mapTargetOrder?.id === order.id;
                      const isBusy = busyId === order.id;

                      return (
                        <article
                          key={order.id}
                          onClick={() => setPreviewOrderId(order.id)}
                          className={`cursor-pointer border-l-2 px-4 py-4 transition sm:px-5 ${
                            isSelected
                              ? "border-l-[#DFB96F] bg-[#0D1C11]/90"
                              : "border-l-transparent hover:bg-white/[0.02]"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-sm font-bold text-[#DFB96F]">
                                  #{String(order.orderNumber).padStart(4, "0")}
                                </span>
                                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                                  <ShieldCheck className="h-3 w-3" />
                                  Paid · ₱0 Collect
                                </span>
                              </div>
                              <p className="mt-1 text-[11px] text-[#8EA395]">
                                {distKm} km · {order.deliveryEta || zone.eta} ·{" "}
                                {formatElapsed(order.createdAt, nowMs)}
                              </p>
                            </div>
                            <div className="shrink-0 text-right">
                              <p className="font-serif text-lg font-semibold tabular-nums text-[#DFB96F]">
                                {formatPeso(
                                  Math.max(49, order.deliveryFee || zone.fee),
                                )}
                              </p>
                              <p className="text-[9.5px] uppercase tracking-wider text-[#8EA395]">
                                Rider Fee
                              </p>
                            </div>
                          </div>

                          <div className="mt-3 space-y-1 text-xs">
                            <p className="flex items-start gap-2 font-semibold text-[#FAF6EC]">
                              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#DFB96F]" />
                              <span>
                                {order.deliveryAddress || zone.name}
                                {order.deliveryLandmark && (
                                  <span className="block font-normal text-[#8EA395]">
                                    {order.deliveryLandmark}
                                  </span>
                                )}
                              </span>
                            </p>
                            <p className="pl-5.5 text-[11px] text-[#9BB0A1]">
                              {order.customer || "Customer"} ·{" "}
                              {order.items.reduce((s, it) => s + it.qty, 0)}{" "}
                              items ({getPaymentMethodLabel(order.paymentMethod)})
                            </p>
                          </div>

                          <div className="mt-3.5 flex items-center gap-2">
                            <a
                              href={`https://www.google.com/maps/dir/?api=1&origin=${PIYO_ORIGIN_MAP.lat},${PIYO_ORIGIN_MAP.lng}&destination=${destLat},${destLng}&travelmode=driving`}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full border border-white/[0.1] bg-[#060E09] px-3.5 text-[11px] font-semibold text-[#FAF6EC] transition hover:border-[#DFB96F]/45"
                            >
                              <Navigation className="h-3.5 w-3.5 text-[#DFB96F]" />
                              <span>Route</span>
                            </a>
                            <button
                              type="button"
                              disabled={isBusy || !isOnline}
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleAcceptPickup(order);
                              }}
                              className="flex h-10 flex-1 items-center justify-center gap-2 rounded-full bg-[#DFB96F] px-4 text-xs font-extrabold uppercase tracking-[0.1em] text-[#08130B] transition hover:bg-[#E7C88B] disabled:opacity-45"
                            >
                              <Bike className="h-4 w-4 shrink-0" />
                              <span className="truncate">
                                {isOnline
                                  ? "Accept & Pick Up"
                                  : "Go Online Above"}
                              </span>
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}

                {/* Upcoming Kitchen Queue */}
                <div
                  id="rider-kitchen-queue"
                  className="scroll-mt-16 px-4 py-4 sm:px-5"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#8EA395]">
                      <Flame className="h-3.5 w-3.5 text-[#DFB96F]" />
                      <span>Cooking in Kitchen</span>
                    </span>
                    <span className="font-mono text-xs text-[#9BB0A1]">
                      {preparingPickups.length}
                    </span>
                  </div>

                  {preparingPickups.length === 0 ? (
                    <p className="text-xs text-[#6E8275]">
                      No delivery orders currently cooking in the kitchen.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {preparingPickups.map((order) => (
                        <div
                          key={order.id}
                          onClick={() => setPreviewOrderId(order.id)}
                          className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-white/[0.07] bg-[#0D1C11]/70 px-3.5 py-2.5 text-xs transition hover:border-[#DFB96F]/30"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[#FAF6EC]">
                              <span className="mr-1.5 font-mono text-[#DFB96F]">
                                #{String(order.orderNumber).padStart(4, "0")}
                              </span>
                              {order.deliveryAddress ||
                                order.deliveryZone ||
                                "Tagaytay"}
                            </p>
                            <p className="mt-0.5 text-[11px] text-[#8EA395]">
                              {order.items.reduce((s, it) => s + it.qty, 0)}{" "}
                              items · Awaiting kitchen packing
                            </p>
                          </div>
                          <span className="shrink-0 rounded-full border border-[#DFB96F]/25 bg-[#DFB96F]/10 px-2.5 py-1 text-[10.5px] font-semibold capitalize text-[#DFB96F]">
                            {order.status === "new"
                              ? "Incoming"
                              : order.status === "accepted"
                                ? "Accepted"
                                : "Cooking"}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ===============================================================
             * VIEW 2: ACTIVE TRIP — EDITORIAL ROUTE SHEET (ZERO BOX-IN-BOX CLUTTER)
             * =============================================================== */}
            {activeTab === "active" && (
              <>
                {!activeOrder ? (
                  <div className="flex h-full flex-col items-center justify-center px-6 py-16 text-center">
                    <div className="mb-3.5 grid h-14 w-14 place-items-center rounded-2xl border border-[#DFB96F]/25 bg-[#0D1C11] text-[#DFB96F]">
                      <Bike className="h-6 w-6" />
                    </div>
                    <h2 className="font-serif text-2xl font-semibold text-[#FAF6EC]">
                      No active delivery
                    </h2>
                    <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-[#8EA395]">
                      Claim a ready pickup to start live navigation and share real-time GPS tracking with the guest.
                    </p>
                    <div className="mt-5 flex flex-wrap justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => navigateTab("pickups")}
                        className="rounded-full bg-[#DFB96F] px-5 py-2.5 text-xs font-bold text-[#08130B] transition hover:bg-[#E7C88B]"
                      >
                        Open Pickups ({readyPickups.length})
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await handleCreateDemoReadyOrder();
                          navigateTab("pickups");
                        }}
                        className="rounded-full border border-white/[0.12] bg-[#0D1C11] px-4 py-2.5 text-xs font-semibold text-[#FAF6EC] transition hover:border-[#DFB96F]/40"
                      >
                        + Demo Pickup
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="divide-y divide-white/[0.07]">
                    {/* Multi-Trip Switcher */}
                    {activeDeliveries.length > 1 && (
                      <div className="flex items-center gap-1.5 overflow-x-auto px-4 py-2.5 no-scrollbar sm:px-5">
                        {activeDeliveries.map((trip) => {
                          const current = trip.id === activeOrder.id;
                          return (
                            <button
                              key={trip.id}
                              type="button"
                              onClick={() => setSelectedActiveOrderId(trip.id)}
                              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                                current
                                  ? "border-[#DFB96F] bg-[#DFB96F] text-[#08130B]"
                                  : "border-white/[0.1] bg-[#0D1C11] text-[#B7C7BD] hover:border-[#DFB96F]/40"
                              }`}
                            >
                              <span className="font-mono">
                                #{String(trip.orderNumber).padStart(4, "0")}
                              </span>
                              <span className="max-w-[95px] truncate">
                                {trip.customer || "Guest"}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Hero Order Title + Verified Payment Status */}
                    <div className="px-4 pt-3 pb-4 sm:px-6 sm:pt-5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#DFB96F]">
                          <span className="font-mono">
                            Order #{String(activeOrder.orderNumber).padStart(4, "0")}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-200">
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                          <span className="tabular-nums">
                            {activeProgressPct}% · On Route
                          </span>
                        </span>
                      </div>

                      <h1 className="mt-1.5 font-serif text-2xl font-semibold leading-tight text-[#FAF6EC]">
                        {activeOrder.customer || "Tagaytay Customer"}
                      </h1>

                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-400/20 bg-emerald-500/[0.08] px-3 py-2 text-[11.5px]">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-200">
                          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
                          <span>
                            Paid Online ({getPaymentMethodLabel(activeOrder.paymentMethod)})
                          </span>
                        </span>
                        <span className="font-mono text-[11px] font-bold text-emerald-300">
                          ₱0 Collect
                        </span>
                      </div>
                    </div>

                    {/* Unified 4-Tile Quick Navigation & Customer Contact Row */}
                    <div className="px-4 py-3.5 sm:px-6">
                      <div
                        className={`grid gap-2 ${
                          activeOrder.phone ? "grid-cols-4" : "grid-cols-2"
                        }`}
                      >
                        <a
                          href={activeGmapsUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="group flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-[#DFB96F]/30 bg-[#0F1F15] px-2 py-2.5 text-[11px] font-semibold text-[#FAF6EC] transition hover:border-[#DFB96F]/65 hover:bg-[#142A1C]"
                        >
                          <Navigation className="h-4 w-4 text-[#DFB96F]" />
                          <span>Maps</span>
                        </a>
                        <a
                          href={activeWazeUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-white/[0.09] bg-[#0B160F] px-2 py-2.5 text-[11px] font-semibold text-[#FAF6EC] transition hover:border-[#DFB96F]/45 hover:bg-[#112217]"
                        >
                          <Compass className="h-4 w-4 text-[#DFB96F]" />
                          <span>Waze</span>
                        </a>
                        {activeOrder.phone && (
                          <>
                            <a
                              href={`tel:${activeOrder.phone.replace(/\s+/g, "")}`}
                              className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-white/[0.09] bg-[#0B160F] px-2 py-2.5 text-[11px] font-semibold text-[#FAF6EC] transition hover:border-[#DFB96F]/45 hover:bg-[#112217]"
                            >
                              <Phone className="h-4 w-4 text-[#DFB96F]" />
                              <span>Call</span>
                            </a>
                            <a
                              href={activeSmsHref}
                              onClick={() => {
                                if (activeOrder) {
                                  void markOrderSmsNotified(
                                    activeOrder.id,
                                    activeOrder.status,
                                    "SMS",
                                    activePin,
                                  );
                                }
                              }}
                              className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-white/[0.09] bg-[#0B160F] px-2 py-2.5 text-[11px] font-semibold text-[#FAF6EC] transition hover:border-[#DFB96F]/45 hover:bg-[#112217]"
                            >
                              <MessageSquare className="h-4 w-4 text-[#DFB96F]" />
                              <span>SMS</span>
                            </a>
                          </>
                        )}
                      </div>
                      {activeArrivedSmsHref && (
                        <a
                          href={activeArrivedSmsHref}
                          onClick={() => {
                            if (activeOrder) {
                              void markOrderSmsNotified(
                                activeOrder.id,
                                activeOrder.status,
                                "SMS",
                                activePin,
                              );
                            }
                          }}
                          className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3 py-2 text-[11px] font-bold text-emerald-200 transition hover:border-emerald-400/50 hover:bg-emerald-500/18"
                        >
                          <MessageSquare className="h-3.5 w-3.5 text-emerald-400" />
                          <span>1-Tap SMS Customer: &ldquo;I&apos;ve Arrived Outside&rdquo;</span>
                        </a>
                      )}
                    </div>

                    {/* Grab / Uber-Style Vertical Route Leg Timeline (PIYO Km. 64 -> Drop-Off) */}
                    <div className="px-4 py-4 sm:px-6">
                      <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[#8EA395]">
                        Delivery Route
                      </p>

                      <div className="relative space-y-4 pl-6">
                        {/* Vertical dotted connector */}
                        <span
                          aria-hidden="true"
                          className="absolute top-2.5 bottom-3 left-[7px] w-px border-l border-dashed border-[#DFB96F]/40"
                        />

                        {/* Origin: PIYO Grill Km. 64 */}
                        <div className="relative">
                          <span className="absolute top-1 -left-6 grid h-4 w-4 place-items-center rounded-full border border-[#DFB96F]/70 bg-[#08130B]">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#DFB96F]" />
                          </span>
                          <p className="text-[11px] font-semibold text-[#9BB0A1]">
                            PIYO Grill · Km. 64 Tagaytay–Nasugbu Hwy
                          </p>
                          <p className="text-[10.5px] text-[#6E8275]">
                            Picked up · {formatElapsed(activeOrder.createdAt, nowMs)}
                          </p>
                        </div>

                        {/* Destination: Customer Drop-off */}
                        <div className="relative">
                          <span className="absolute top-1 -left-6 grid h-4 w-4 place-items-center rounded-full bg-[#DFB96F] text-[#08130B]">
                            <MapPin className="h-2.5 w-2.5 stroke-[2.8]" />
                          </span>
                          <p className="text-[13.5px] font-semibold leading-snug text-[#FAF6EC]">
                            {activeOrder.deliveryAddress || activeZone?.name}
                          </p>
                          {activeOrder.deliveryLandmark && (
                            <p className="mt-0.5 text-xs text-[#9BB0A1]">
                              Landmark: {activeOrder.deliveryLandmark}
                            </p>
                          )}
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#8EA395]">
                            <span className="inline-flex items-center gap-1">
                              <User className="h-3 w-3 text-[#DFB96F]/80" />
                              {activeOrder.customer || "Tagaytay Guest"}
                            </span>
                            {activeOrder.phone && (
                              <span className="font-mono text-[#DFB96F]">
                                {activeOrder.phone}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {activeOrder.notes && (
                        <p className="mt-3.5 rounded-xl border border-[#DFB96F]/25 bg-[#DFB96F]/[0.07] px-3 py-2 text-[11.5px] text-[#FAF6EC]">
                          <strong className="text-[#DFB96F]">Guest Note:</strong>{" "}
                          {activeOrder.notes}
                        </p>
                      )}
                    </div>

                    {/* Mobile Route Telemetry & Checkpoints (Desktop renders this floating on the map!) */}
                    <div className="px-4 py-4 lg:hidden">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#8EA395]">
                          Live GPS &amp; Progress
                        </p>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => togglePhoneGps(activeOrder)}
                            className={`inline-flex h-7 items-center gap-1 rounded-full border px-2.5 text-[10.5px] font-semibold ${
                              isBroadcastingActiveGps
                                ? "border-red-400/50 bg-red-500/20 text-red-200"
                                : "border-[#DFB96F]/35 bg-[#DFB96F]/12 text-[#DFB96F]"
                            }`}
                          >
                            <Radio
                              className={`h-3 w-3 ${
                                isBroadcastingActiveGps ? "animate-pulse" : ""
                              }`}
                            />
                            <span>
                              {isBroadcastingActiveGps ? "Stop GPS" : "Phone GPS"}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (isBroadcastingActiveGps) stopPhoneGps();
                              setSimOrderId(
                                isSimulatingActive ? null : activeOrder.id,
                              );
                            }}
                            className={`inline-flex h-7 items-center gap-1 rounded-full border px-2.5 text-[10.5px] font-semibold ${
                              isSimulatingActive
                                ? "border-amber-400/50 bg-amber-500/18 text-amber-200"
                                : "border-white/[0.1] bg-[#0D1C11] text-[#9BB0A1]"
                            }`}
                          >
                            {isSimulatingActive ? (
                              <>
                                <Square className="h-2.5 w-2.5 fill-current" />
                                <span>Stop</span>
                              </>
                            ) : (
                              <>
                                <Play className="h-2.5 w-2.5 fill-current" />
                                <span>Simulate</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-white/[0.08]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#DFB96F] to-emerald-400 transition-all duration-500"
                          style={{ width: `${activeProgressPct}%` }}
                        />
                      </div>

                      <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                        {RIDER_CHECKPOINTS.map((cp) => {
                          const reached =
                            (activeOrder.riderProgress || 0) >= cp.progress;
                          const current =
                            reached &&
                            (activeOrder.riderProgress || 0) < cp.progress + 30;
                          return (
                            <button
                              key={cp.progress}
                              type="button"
                              disabled={busyId === activeOrder.id}
                              onClick={() =>
                                void handleSetCheckpoint(
                                  activeOrder,
                                  cp.progress,
                                  cp.label,
                                )
                              }
                              className={`flex flex-col items-center justify-center rounded-xl border py-2 text-center leading-tight transition ${
                                current
                                  ? "border-[#DFB96F]/60 bg-[#DFB96F]/15 text-[#FAF6EC]"
                                  : reached
                                    ? "border-emerald-400/20 bg-[#0D1C11] text-emerald-200"
                                    : "border-white/[0.08] bg-[#0B160F] text-[#8EA395]"
                              }`}
                            >
                              <span className="text-[10.5px] font-semibold">
                                {cp.short}
                              </span>
                              <span
                                className={`font-mono text-[9.5px] ${
                                  current ? "text-[#DFB96F]" : "opacity-70"
                                }`}
                              >
                                {cp.progress}%
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {gpsStatusText && (
                        <p className="mt-2 text-[11px] font-medium text-emerald-300">
                          {gpsStatusText}
                        </p>
                      )}
                    </div>

                    {/* Clean Typographic Order Bag Manifest */}
                    <div className="px-4 py-4 sm:px-6">
                      <div className="mb-3 flex items-center justify-between">
                        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#8EA395]">
                          Order Bag ·{" "}
                          {activeOrder.items.reduce((s, it) => s + it.qty, 0)}{" "}
                          items
                        </p>
                        <span className="font-serif text-base font-semibold tabular-nums text-[#DFB96F]">
                          {formatPeso(getOrderGrandTotal(activeOrder))}
                        </span>
                      </div>

                      <ul className="space-y-2.5 text-xs">
                        {activeOrder.items.map((it, i) => (
                          <li
                            key={`${it.name}-${i}`}
                            className="flex items-start justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="font-medium text-[#FAF6EC]">
                                <span className="mr-1.5 font-mono text-[#DFB96F]">
                                  {it.qty}×
                                </span>
                                {it.name}
                              </p>
                              {it.meta && (
                                <p className="mt-0.5 pl-5 text-[10.5px] text-[#7E9486]">
                                  {it.meta}
                                </p>
                              )}
                            </div>
                            <span className="shrink-0 font-mono text-[11.5px] text-[#9BB0A1]">
                              {formatPeso(it.qty * it.price)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </>
            )}

            {/* ===============================================================
             * VIEW 3: COMPLETED TRIPS & EARNINGS LEDGER
             * =============================================================== */}
            {activeTab === "completed" && (
              <div className="divide-y divide-white/[0.07]">
                <div className="bg-[#0A160E] px-4 py-5 sm:px-6">
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8EA395]">
                    Shift Delivery Earnings
                  </p>
                  <div className="mt-1 flex items-baseline justify-between gap-3">
                    <p className="font-serif text-4xl font-semibold tabular-nums text-[#DFB96F]">
                      {formatPeso(todayEarnings)}
                    </p>
                    <span className="rounded-full border border-white/[0.1] bg-[#08130B] px-3 py-1 text-xs font-semibold text-[#FAF6EC]">
                      {completedDeliveries.length}{" "}
                      {completedDeliveries.length === 1 ? "Trip" : "Trips"}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-[#8EA395]">
                    {riderProfile.shortName} · {riderProfile.plate} ·{" "}
                    {riderProfile.phone}
                  </p>
                </div>

                {completedDeliveries.length === 0 ? (
                  <div className="px-6 py-14 text-center text-xs text-[#8EA395]">
                    Completed Tagaytay deliveries will appear in your shift ledger here.
                  </div>
                ) : (
                  <div className="divide-y divide-white/[0.07]">
                    {completedDeliveries.map((order) => {
                      const isSelected = mapTargetOrder?.id === order.id;
                      return (
                        <button
                          key={order.id}
                          type="button"
                          onClick={() => setPreviewOrderId(order.id)}
                          className={`flex w-full items-center justify-between gap-3 border-l-2 px-4 py-4 text-left text-xs transition sm:px-6 ${
                            isSelected
                              ? "border-l-[#DFB96F] bg-[#0D1C11]/85"
                              : "border-l-transparent hover:bg-white/[0.02]"
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[#FAF6EC]">
                              <span className="mr-1.5 font-mono text-[#DFB96F]">
                                #{String(order.orderNumber).padStart(4, "0")}
                              </span>
                              {order.customer || "Guest"}
                            </p>
                            <p className="mt-0.5 truncate text-[11px] text-[#8EA395]">
                              {order.deliveryAddress || order.deliveryZone}
                            </p>
                            <p className="mt-1 inline-flex items-center gap-1 text-[10.5px] text-emerald-300/90">
                              <Clock className="h-3 w-3" />
                              <span>
                                Delivered · {formatElapsed(order.updatedAt, nowMs)}
                              </span>
                            </p>
                          </div>
                          <div className="shrink-0 text-right">
                            <span className="block font-serif text-lg font-semibold tabular-nums text-[#DFB96F]">
                              +{formatPeso(Math.max(49, order.deliveryFee || 49))}
                            </span>
                            <span className="text-[10px] text-[#8EA395]">
                              {getPaymentMethodLabel(order.paymentMethod)}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* PINNED BOTTOM PRIMARY ACTION FOOTER (Active Trip only — stays anchored at bottom of Desktop Sidebar & Mobile Sheet) */}
          {activeTab === "active" && activeOrder && (
            <div className="shrink-0 border-t border-white/[0.08] bg-[#08130B]/95 px-4 py-3.5 sm:px-6 sm:py-4">
              <button
                type="button"
                disabled={busyId === activeOrder.id}
                onClick={() => void handleCompleteDelivery(activeOrder)}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#DFB96F] px-5 py-3.5 text-xs font-extrabold uppercase tracking-[0.14em] text-[#08130B] shadow-[0_14px_32px_-12px_rgba(223,185,111,0.55)] transition hover:bg-[#E7C88B] active:scale-[0.99] disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Confirm Delivered at Doorstep</span>
              </button>
            </div>
          )}
        </aside>
      </div>

      {/* =====================================================================
       * MOBILE APP VIEW BOTTOM NAVIGATION BAR (Frosted Dark Forest · <lg)
       * ===================================================================== */}
      <nav
        aria-label="Mobile rider navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.09] bg-[#08130B]/95 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden"
      >
        <div
          className={`mx-auto grid max-w-md gap-1 ${
            onOpenKitchen ? "grid-cols-4" : "grid-cols-3"
          }`}
        >
          <button
            type="button"
            onClick={() => navigateTab("pickups")}
            aria-current={activeTab === "pickups" ? "page" : undefined}
            className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10.5px] font-semibold transition ${
              activeTab === "pickups"
                ? "text-[#DFB96F]"
                : "text-[#8EA395] hover:text-[#FAF6EC]"
            }`}
          >
            {activeTab === "pickups" && (
              <span className="absolute -top-1.5 left-1/2 h-0.5 w-8 -translate-x-1/2 rounded-full bg-[#DFB96F]" />
            )}
            <div className="relative">
              <PackageCheck className="h-5 w-5" />
              {readyPickups.length > 0 && (
                <span className="absolute -top-1.5 -right-2.5 grid h-4 min-w-4 place-items-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">
                  {readyPickups.length}
                </span>
              )}
            </div>
            <span>Pickups</span>
          </button>

          <button
            type="button"
            onClick={() => navigateTab("active")}
            aria-current={activeTab === "active" ? "page" : undefined}
            className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10.5px] font-semibold transition ${
              activeTab === "active"
                ? "text-[#DFB96F]"
                : "text-[#8EA395] hover:text-[#FAF6EC]"
            }`}
          >
            {activeTab === "active" && (
              <span className="absolute -top-1.5 left-1/2 h-0.5 w-8 -translate-x-1/2 rounded-full bg-[#DFB96F]" />
            )}
            <div className="relative">
              <Bike className="h-5 w-5" />
              {activeDeliveries.length > 0 && (
                <span className="absolute -top-1.5 -right-2.5 grid h-4 min-w-4 place-items-center rounded-full bg-emerald-400 px-1 text-[9px] font-extrabold text-[#060E09]">
                  {activeDeliveries.length}
                </span>
              )}
            </div>
            <span>Active</span>
          </button>

          <button
            type="button"
            onClick={() => navigateTab("completed")}
            aria-current={activeTab === "completed" ? "page" : undefined}
            className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10.5px] font-semibold transition ${
              activeTab === "completed"
                ? "text-[#DFB96F]"
                : "text-[#8EA395] hover:text-[#FAF6EC]"
            }`}
          >
            {activeTab === "completed" && (
              <span className="absolute -top-1.5 left-1/2 h-0.5 w-8 -translate-x-1/2 rounded-full bg-[#DFB96F]" />
            )}
            <CheckCircle2 className="h-5 w-5" />
            <span>
              Trips
              {completedDeliveries.length > 0
                ? ` (${completedDeliveries.length})`
                : ""}
            </span>
          </button>

          {onOpenKitchen && (
            <button
              type="button"
              onClick={onOpenKitchen}
              className="relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10.5px] font-semibold text-[#8EA395] transition hover:text-[#DFB96F]"
            >
              <ChefHat className="h-5 w-5" />
              <span>Kitchen</span>
            </button>
          )}
        </div>
      </nav>
    </div>
  );
}
