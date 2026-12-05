import React, { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  Bike,
  Car,
  CheckCircle2,
  Clock,
  Crosshair,
  ExternalLink,
  Layers,
  Loader2,
  LocateFixed,
  MapPin,
  Minus,
  Navigation,
  Phone,
  Plus,
  Radio,
} from "lucide-react";
import {
  computeDistanceKm,
  getDeliveryZoneById,
  getDeliveryZoneForOrder,
  inferDeliveryZoneForCoords,
  PIYO_ORIGIN_MAP,
  type DeliveryZone,
  type KitchenOrder,
  type OrderStatus,
} from "@/services/orderService";
import { RESTAURANT_INFO } from "@/data/menuData";

export type PinnedLocationUpdate = {
  lat: number;
  lng: number;
  zoneId: string;
  address?: string;
};

type DeliveryTrackerMapProps = {
  /** Pass either a live KitchenOrder (tracker mode) or zoneId + lat/lng (preview/picker mode) */
  order?: KitchenOrder | null;
  zoneId?: string;
  lat?: number;
  lng?: number;
  destinationLabel?: string;
  variant?: "live" | "preview";
  /** Allow tapping or dragging the destination pin directly on the map (Grab / Foodpanda style) */
  interactive?: boolean;
  onPinChange?: (next: PinnedLocationUpdate) => void;
  /** Emits real OSRM road distance (km) and ETA whenever route resolves so checkout fees stay accurate per km */
  onRouteMetricsChange?: (metrics: {
    distanceKm: number;
    etaMins: number;
    isLiveOsrm: boolean;
  }) => void;
  /** Optional custom Tailwind height class for the Leaflet map canvas */
  mapHeightClass?: string;
  /** Hide the bottom customer-oriented rider info / Call Rider footer (used inside the Rider App itself) */
  hideFooter?: boolean;
  /** Render edge-to-edge full-height map with + / - zoom controls (used inside full-viewport Rider Console) */
  fullBleed?: boolean;
  /** Custom positioning class for the floating top HUD bar */
  topBarClass?: string;
  /** Custom positioning class for the floating right-side map controls */
  controlsPositionClass?: string;
  className?: string;
};

type LatLngTuple = [number, number];

const GOOGLE_STREETS_URL = "https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}";
const GOOGLE_STREETS_TRAFFIC_URL =
  "https://mt{s}.google.com/vt/lyrs=m,traffic&x={x}&y={y}&z={z}";
const GOOGLE_HYBRID_URL = "https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}";
const GOOGLE_HYBRID_TRAFFIC_URL =
  "https://mt{s}.google.com/vt/lyrs=y,traffic&x={x}&y={y}&z={z}";
const CARTO_VOYAGER_URL =
  "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png";
const ESRI_SATELLITE_URL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";

function formatRelativeSync(
  timestamp: string | number | undefined | null,
  nowMs: number,
): string {
  const ts =
    typeof timestamp === "number"
      ? timestamp
      : timestamp
        ? Date.parse(timestamp)
        : NaN;
  if (!Number.isFinite(ts)) return "just now";
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 4) return "just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  return `${Math.floor(diffMin / 60)}h ago`;
}

function formatEtaCompact(mins: number): string {
  const safe = Math.max(1, Math.round(mins));
  if (safe < 60) return `${safe} min`;
  const hrs = Math.floor(safe / 60);
  const rem = safe % 60;
  return rem === 0 ? `${hrs}h` : `${hrs}h ${rem}m`;
}

/**
 * Built-in Tagaytay–Nasugbu Highway & Northbound CALAX/SLEX/EDSA Metro Manila waypoints
 * so the route ALWAYS hugs real Luzon highways before OSRM street geometry loads (or if offline).
 */
const HIGHWAY_SPINE: LatLngTuple[] = [
  [14.0548, 120.855], // Canyon Woods / Laurel
  [14.066, 120.8625],
  [14.0725, 120.8691], // Twin Lakes
  [14.0802, 120.8842],
  [14.0854, 120.8965],
  [14.088086, 120.906166], // PIYO Grill · Km. 64, Brgy. Bagong Tubig
  [14.0912, 120.9165],
  [14.0956, 120.9275],
  [14.0955, 120.9383], // Sky Ranch / Mendez Crossing
  [14.1018, 120.9445], // Wind Residences / Aguinaldo
  [14.1086, 120.9532],
  [14.1153, 120.9621], // Tagaytay Rotonda / Ayala Malls Serin
];

const METRO_MANILA_SPINE: LatLngTuple[] = [
  [14.0955, 120.9383], // Mendez Crossing
  [14.1153, 120.9621], // Tagaytay Rotonda
  [14.185, 121.012], // Silang / CALAX
  [14.242, 121.062], // Sta. Rosa / Nuvali Exit
  [14.345, 121.052], // SLEX San Pedro
  [14.4234, 121.0445], // SLEX Alabang / Filinvest
  [14.489, 121.046], // Bicutan / Skyway
  [14.544, 121.028], // Makati / BGC corridor
  [14.585, 121.056], // Ortigas / Mandaluyong
  [14.635, 121.042], // Quezon City / EDSA
];

function buildFallbackRoadRoute(
  origin: LatLngTuple,
  dest: LatLngTuple,
): LatLngTuple[] {
  // Route northbound via CALAX / SLEX / Skyway when destination is north of Tagaytay (Cavite / Laguna / Metro Manila)
  if (dest[0] > 14.145) {
    const northPoints = METRO_MANILA_SPINE.filter(
      (pt) => pt[0] > origin[0] + 0.004 && pt[0] < dest[0] - 0.015,
    );
    return [origin, ...northPoints, dest];
  }

  const goingEast = dest[1] >= origin[1];
  const between = HIGHWAY_SPINE.filter((pt) =>
    goingEast
      ? pt[1] > origin[1] + 0.002 && pt[1] < dest[1] - 0.002
      : pt[1] < origin[1] - 0.002 && pt[1] > dest[1] + 0.002,
  );
  if (!goingEast) between.reverse();
  return [origin, ...between, dest];
}

/** Interpolates exact [lat, lng] + split completed/remaining polylines at progress t in [0, 1]. */
function samplePolyline(points: LatLngTuple[], t: number) {
  if (points.length === 0) {
    return {
      point: [PIYO_ORIGIN_MAP.lat, PIYO_ORIGIN_MAP.lng] as LatLngTuple,
      completed: [] as LatLngTuple[],
      remaining: [] as LatLngTuple[],
    };
  }
  if (points.length === 1) {
    return { point: points[0], completed: [points[0]], remaining: [points[0]] };
  }

  const clamped = Math.max(0, Math.min(1, t));
  const segLens: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < points.length - 1; i += 1) {
    const d = Math.hypot(
      points[i + 1][0] - points[i][0],
      points[i + 1][1] - points[i][1],
    );
    segLens.push(d);
    totalLen += d;
  }

  if (totalLen <= 0) {
    return {
      point: points[0],
      completed: [points[0]],
      remaining: points,
    };
  }

  const target = totalLen * clamped;
  let acc = 0;
  for (let i = 0; i < segLens.length; i += 1) {
    const seg = segLens[i];
    if (acc + seg >= target || i === segLens.length - 1) {
      const localT = seg > 0 ? Math.max(0, Math.min(1, (target - acc) / seg)) : 0;
      const p0 = points[i];
      const p1 = points[i + 1];
      const pt: LatLngTuple = [
        p0[0] + (p1[0] - p0[0]) * localT,
        p0[1] + (p1[1] - p0[1]) * localT,
      ];
      return {
        point: pt,
        completed: [...points.slice(0, i + 1), pt],
        remaining: [pt, ...points.slice(i + 1)],
      };
    }
    acc += seg;
  }

  return {
    point: points[points.length - 1],
    completed: points,
    remaining: [points[points.length - 1]],
  };
}

function createRestaurantIcon() {
  return L.divIcon({
    className: "piyo-leaflet-pin",
    iconSize: [112, 42],
    iconAnchor: [56, 36],
    html: `
      <div style="display:flex;flex-direction:column;align-items:center;pointer-events:auto;">
        <div style="background:#08130B;color:#DFB96F;border:1.5px solid #DFB96F;border-radius:999px;padding:3px 9px;font-size:10px;font-weight:800;letter-spacing:0.04em;white-space:nowrap;box-shadow:0 6px 14px rgba(0,0,0,0.42);">
          PIYO · Km. 64
        </div>
        <div style="width:14px;height:14px;margin-top:3px;border-radius:999px;background:#08130B;border:3px solid #DFB96F;box-shadow:0 3px 10px rgba(0,0,0,0.45);"></div>
      </div>
    `,
  });
}

function createDestinationIcon(label: string, delivered: boolean, draggable: boolean) {
  const short = label.length > 22 ? `${label.slice(0, 21)}…` : label;
  const safe = short
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  const pinColor = delivered ? "#10B981" : "#D92D20";
  return L.divIcon({
    className: "piyo-leaflet-pin",
    iconSize: [148, 48],
    iconAnchor: [74, 42],
    html: `
      <div style="display:flex;flex-direction:column;align-items:center;cursor:${draggable ? "grab" : "pointer"};">
        <div style="background:#FFFFFF;color:#08130B;border:1.5px solid rgba(8,19,11,0.22);border-radius:999px;padding:3px 9px;font-size:10px;font-weight:800;white-space:nowrap;box-shadow:0 6px 14px rgba(0,0,0,0.28);">
          ${delivered ? "✓ " : "📍 "}${safe}
        </div>
        <div style="position:relative;margin-top:3px;width:16px;height:16px;border-radius:999px;background:${pinColor};border:3px solid #FFFFFF;box-shadow:0 4px 12px rgba(0,0,0,0.42);"></div>
      </div>
    `,
  });
}

function createRiderIcon(riderName: string, isMoving: boolean) {
  const cleaned = riderName.replace(/\s*\(.*?\)\s*/g, "").trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  const short =
    parts.length >= 2 && /^kuya$/i.test(parts[0])
      ? `${parts[0]} ${parts[1]}`
      : parts[0] || "Rider";
  const safe = short
    .slice(0, 14)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return L.divIcon({
    className: "piyo-leaflet-rider",
    iconSize: [52, 52],
    iconAnchor: [26, 26],
    html: `
      <div style="position:relative;width:52px;height:52px;display:grid;place-items:center;">
        ${
          isMoving
            ? `<span style="position:absolute;inset:2px;border-radius:999px;background:rgba(16,185,129,0.32);animation:ping 1.5s cubic-bezier(0,0,0.2,1) infinite;"></span>`
            : ""
        }
        <div style="position:relative;z-index:2;width:36px;height:36px;border-radius:999px;background:#0D1C11;border:2.5px solid #DFB96F;display:grid;place-items:center;box-shadow:0 8px 20px rgba(8,19,11,0.55);">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#DFB96F" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="18.5" cy="17.5" r="3.5"></circle>
            <circle cx="5.5" cy="17.5" r="3.5"></circle>
            <circle cx="15" cy="5" r="1"></circle>
            <path d="M12 17.5V14l-3-3 4-3 2 3h2"></path>
          </svg>
        </div>
        <div style="position:absolute;bottom:-15px;left:50%;transform:translateX(-50%);background:#08130B;color:#FAF6EC;border:1px solid rgba(223,185,111,0.55);border-radius:999px;padding:1.5px 8px;font-size:9px;font-weight:700;letter-spacing:0.02em;white-space:nowrap;box-shadow:0 4px 10px rgba(0,0,0,0.4);">
          ${safe}
        </div>
      </div>
    `,
  });
}

export function DeliveryTrackerMap({
  order,
  zoneId,
  lat,
  lng,
  destinationLabel,
  variant = "live",
  interactive = false,
  onPinChange,
  onRouteMetricsChange,
  mapHeightClass,
  hideFooter = false,
  fullBleed = false,
  topBarClass,
  controlsPositionClass,
  className = "",
}: DeliveryTrackerMapProps) {
  const zone: DeliveryZone = useMemo(
    () => (order ? getDeliveryZoneForOrder(order) : getDeliveryZoneById(zoneId)),
    [order, zoneId],
  );

  const destLat =
    typeof order?.deliveryLat === "number"
      ? order.deliveryLat
      : typeof lat === "number"
        ? lat
        : zone.lat;
  const destLng =
    typeof order?.deliveryLng === "number"
      ? order.deliveryLng
      : typeof lng === "number"
        ? lng
        : zone.lng;

  const originTuple = useMemo<LatLngTuple>(
    () => [PIYO_ORIGIN_MAP.lat, PIYO_ORIGIN_MAP.lng],
    [],
  );
  const destTuple = useMemo<LatLngTuple>(
    () => [destLat, destLng],
    [destLat, destLng],
  );

  const status: OrderStatus = order?.status || "new";
  const isEnRoute = variant === "live" && status === "out_for_delivery";
  const isDelivered = variant === "live" && status === "completed";
  const isReadyForRider = variant === "live" && status === "ready";

  const [mapStyle, setMapStyle] = useState<"streets" | "satellite">("streets");
  const [showTraffic, setShowTraffic] = useState(true);
  const [trafficTick, setTrafficTick] = useState(0);
  const [routeRefreshTick, setRouteRefreshTick] = useState(0);
  const [routeCoords, setRouteCoords] = useState<LatLngTuple[]>(() =>
    buildFallbackRoadRoute(originTuple, destTuple),
  );
  const [liveRiderRemainingCoords, setLiveRiderRemainingCoords] = useState<
    LatLngTuple[] | null
  >(null);
  const [liveRiderMetrics, setLiveRiderMetrics] = useState<{
    distanceKm: number;
    etaMins: number;
  } | null>(null);
  const [routeDistanceKm, setRouteDistanceKm] = useState<number>(() =>
    computeDistanceKm(originTuple[0], originTuple[1], destTuple[0], destTuple[1]),
  );
  const [routeEtaMins, setRouteEtaMins] = useState<number>(zone.etaMins);
  const [isLiveRoute, setIsLiveRoute] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [isWatchingGps, setIsWatchingGps] = useState(false);
  const [gpsFeedback, setGpsFeedback] = useState<string>("");
  const [userGpsFix, setUserGpsFix] = useState<{
    lat: number;
    lng: number;
    accuracy: number;
    updatedAt: number;
  } | null>(null);
  const [lastLiveSyncMs, setLastLiveSyncMs] = useState<number>(() => Date.now());
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Auto-refresh Google live traffic tiles every 60 seconds while Traffic is enabled
  useEffect(() => {
    if (!showTraffic) return undefined;
    const id = window.setInterval(() => {
      setTrafficTick((t) => t + 1);
    }, 60_000);
    return () => window.clearInterval(id);
  }, [showTraffic]);

  // Periodically refresh OSRM live road route & ETA every 45 seconds while rider is en route
  useEffect(() => {
    if (!isEnRoute) return undefined;
    const id = window.setInterval(() => {
      setRouteRefreshTick((t) => t + 1);
    }, 45_000);
    return () => window.clearInterval(id);
  }, [isEnRoute]);

  // Real-time 1-second sync heartbeat clock for live order tracker & active customer GPS
  useEffect(() => {
    if (variant !== "live" && !isWatchingGps) return undefined;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [variant, isWatchingGps]);

  useEffect(() => {
    setLastLiveSyncMs(Date.now());
  }, [
    order?.updatedAt,
    order?.status,
    order?.riderLat,
    order?.riderLng,
    order?.riderProgress,
  ]);

  const onRouteMetricsChangeRef = useRef(onRouteMetricsChange);
  onRouteMetricsChangeRef.current = onRouteMetricsChange;

  // Fetch real turn-by-turn Tagaytay / Metro Manila road route from OSRM (falls back seamlessly to highway spine)
  useEffect(() => {
    let cancelled = false;
    const fallback = buildFallbackRoadRoute(originTuple, destTuple);
    setRouteCoords(fallback);
    setIsLiveRoute(false);
    const estDist = computeDistanceKm(
      originTuple[0],
      originTuple[1],
      destTuple[0],
      destTuple[1],
    );
    const estEta = Math.max(12, Math.round(12 + estDist * 1.6));
    setRouteDistanceKm(estDist);
    setRouteEtaMins(estEta);
    onRouteMetricsChangeRef.current?.({
      distanceKm: estDist,
      etaMins: estEta,
      isLiveOsrm: false,
    });

    const controller = new AbortController();
    const url = `https://router.project-osrm.org/route/v1/driving/${originTuple[1]},${originTuple[0]};${destTuple[1]},${destTuple[0]}?overview=full&geometries=geojson`;

    fetch(url, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data?.routes?.[0]?.geometry?.coordinates?.length) return;
        const route = data.routes[0];
        const latLngs: LatLngTuple[] = route.geometry.coordinates.map(
          ([lon, lt]: [number, number]) => [lt, lon],
        );
        if (latLngs.length >= 2) {
          setRouteCoords(latLngs);
          setIsLiveRoute(true);
          const nextDist =
            typeof route.distance === "number"
              ? Math.max(0.3, Number((route.distance / 1000).toFixed(1)))
              : estDist;
          const nextEta =
            typeof route.duration === "number"
              ? Math.max(8, Math.round(route.duration / 60))
              : estEta;
          setRouteDistanceKm(nextDist);
          setRouteEtaMins(nextEta);
          onRouteMetricsChangeRef.current?.({
            distanceKm: nextDist,
            etaMins: nextEta,
            isLiveOsrm: true,
          });
        }
      })
      .catch(() => {
        // Keep clean Tagaytay / Metro Manila highway fallback route silently
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [originTuple, destTuple]);

  // If the Rider App is broadcasting real phone GPS coordinates, pin the rider to their EXACT GPS location!
  const hasRealRiderGps =
    isEnRoute &&
    typeof order?.riderLat === "number" &&
    typeof order?.riderLng === "number" &&
    Number.isFinite(order.riderLat) &&
    Number.isFinite(order.riderLng);

  const realRiderTuple = useMemo<LatLngTuple | null>(
    () =>
      hasRealRiderGps
        ? [order!.riderLat as number, order!.riderLng as number]
        : null,
    [hasRealRiderGps, order?.riderLat, order?.riderLng],
  );

  // When real Rider phone GPS is active, live-route OSRM from the rider's real coordinates to the drop-off pin
  const lastLiveRouteFixRef = useRef<LatLngTuple | null>(null);
  const lastRouteRefreshTickRef = useRef<number>(0);
  useEffect(() => {
    if (!realRiderTuple) {
      setLiveRiderRemainingCoords(null);
      setLiveRiderMetrics(null);
      lastLiveRouteFixRef.current = null;
      return undefined;
    }
    const tickChanged = routeRefreshTick !== lastRouteRefreshTickRef.current;
    lastRouteRefreshTickRef.current = routeRefreshTick;

    const prevFix = lastLiveRouteFixRef.current;
    if (
      !tickChanged &&
      prevFix &&
      Math.hypot(
        realRiderTuple[0] - prevFix[0],
        realRiderTuple[1] - prevFix[1],
      ) < 0.00035
    ) {
      return undefined;
    }
    lastLiveRouteFixRef.current = realRiderTuple;

    let cancelled = false;
    const controller = new AbortController();
    const url = `https://router.project-osrm.org/route/v1/driving/${realRiderTuple[1]},${realRiderTuple[0]};${destTuple[1]},${destTuple[0]}?overview=full&geometries=geojson`;
    fetch(url, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data?.routes?.[0]?.geometry?.coordinates?.length) return;
        const route = data.routes[0];
        const coords: LatLngTuple[] = route.geometry.coordinates.map(
          ([lon, lt]: [number, number]) => [lt, lon],
        );
        if (coords.length >= 2) {
          setLiveRiderRemainingCoords(coords);
          setIsLiveRoute(true);
          setLastLiveSyncMs(Date.now());
          if (typeof route.distance === "number" && typeof route.duration === "number") {
            setLiveRiderMetrics({
              distanceKm: Math.max(0.1, Number((route.distance / 1000).toFixed(1))),
              etaMins: Math.max(2, Math.round(route.duration / 60)),
            });
          }
        }
      })
      .catch(() => {
        // Retain current route smoothly
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [realRiderTuple, destTuple, routeRefreshTick]);

  const baseProgress = useMemo(() => {
    if (variant === "preview") return 0;
    if (status === "completed") return 100;
    if (hasRealRiderGps && realRiderTuple) {
      const remKm = computeDistanceKm(
        realRiderTuple[0],
        realRiderTuple[1],
        destTuple[0],
        destTuple[1],
      );
      const totalKm = Math.max(0.4, routeDistanceKm);
      return Math.max(4, Math.min(98, Math.round((1 - remKm / totalKm) * 100)));
    }
    if (status === "out_for_delivery") {
      return Math.max(12, Math.min(96, order?.riderProgress ?? 18));
    }
    if (status === "ready") return 3;
    return 0;
  }, [
    variant,
    status,
    hasRealRiderGps,
    realRiderTuple,
    destTuple,
    routeDistanceKm,
    order?.riderProgress,
  ]);

  const [liveProgress, setLiveProgress] = useState(baseProgress);

  useEffect(() => {
    setLiveProgress(baseProgress);
  }, [baseProgress, order?.id]);

  // Smooth GPS glide ONLY when rider is en route without live phone GPS coordinates
  useEffect(() => {
    if (!isEnRoute || hasRealRiderGps) return undefined;
    const cap = Math.min(96, baseProgress + 28);
    const id = window.setInterval(() => {
      setLiveProgress((prev) => {
        if (prev >= cap) return prev;
        return Math.min(cap, Number((prev + 0.45).toFixed(2)));
      });
    }, 600);
    return () => window.clearInterval(id);
  }, [isEnRoute, hasRealRiderGps, baseProgress]);

  const sampled = useMemo(
    () => samplePolyline(routeCoords, liveProgress / 100),
    [routeCoords, liveProgress],
  );

  const riderPoint: LatLngTuple = realRiderTuple || sampled.point;

  const destShort =
    destinationLabel?.trim() ||
    order?.deliveryAddress?.trim() ||
    zone.shortName;

  // Leaflet refs
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const originMarkerRef = useRef<L.Marker | null>(null);
  const destMarkerRef = useRef<L.Marker | null>(null);
  const riderMarkerRef = useRef<L.Marker | null>(null);
  const casingLineRef = useRef<L.Polyline | null>(null);
  const remainingLineRef = useRef<L.Polyline | null>(null);
  const completedLineRef = useRef<L.Polyline | null>(null);
  const gpsAccuracyCircleRef = useRef<L.Circle | null>(null);
  const gpsWatchIdRef = useRef<number | null>(null);
  const lastGpsGeocodeRef = useRef<LatLngTuple | null>(null);
  const hasCenteredGpsRef = useRef(false);
  const gpsToastTimerRef = useRef<number | null>(null);
  const onPinChangeRef = useRef(onPinChange);
  onPinChangeRef.current = onPinChange;
  const interactiveRef = useRef(interactive);
  interactiveRef.current = interactive;

  const stopCustomerGpsWatch = () => {
    if (gpsWatchIdRef.current !== null && typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.clearWatch(gpsWatchIdRef.current);
      gpsWatchIdRef.current = null;
    }
    hasCenteredGpsRef.current = false;
    setIsWatchingGps(false);
    setIsLocating(false);
  };

  useEffect(
    () => () => {
      if (gpsWatchIdRef.current !== null && typeof navigator !== "undefined" && navigator.geolocation) {
        navigator.geolocation.clearWatch(gpsWatchIdRef.current);
        gpsWatchIdRef.current = null;
      }
      if (gpsToastTimerRef.current !== null) {
        window.clearTimeout(gpsToastTimerRef.current);
      }
    },
    [],
  );

  const reverseGeocodeAndEmit = (nextLat: number, nextLng: number) => {
    const matchedZone = inferDeliveryZoneForCoords(nextLat, nextLng);
    onPinChangeRef.current?.({
      lat: nextLat,
      lng: nextLng,
      zoneId: matchedZone.id,
    });

    fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${nextLat}&lon=${nextLng}&zoom=17`,
      { headers: { Accept: "application/json" } },
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data?.address) return;
        const a = data.address;
        const parts = [
          a.amenity || a.building || a.hotel || a.tourism || a.road,
          a.suburb || a.village || a.neighbourhood || a.quarter,
          a.city || a.town || a.municipality || a.state_district || a.state,
        ].filter(Boolean);
        const formatted = parts.slice(0, 3).join(", ");
        if (formatted) {
          onPinChangeRef.current?.({
            lat: nextLat,
            lng: nextLng,
            zoneId: matchedZone.id,
            address: formatted,
          });
        }
      })
      .catch(() => {
        // Coordinates + inferred zone already saved cleanly
      });
  };

  // Initialize Leaflet Map once
  useEffect(() => {
    const el = mapContainerRef.current;
    if (!el || mapRef.current) return undefined;

    const map = L.map(el, {
      center: destTuple,
      zoom: 14,
      zoomControl: false,
      attributionControl: false,
      scrollWheelZoom: true,
    });

    map.on("click", (ev: L.LeafletMouseEvent) => {
      if (!interactiveRef.current) return;
      stopCustomerGpsWatch();
      reverseGeocodeAndEmit(ev.latlng.lat, ev.latlng.lng);
    });

    mapRef.current = map;

    // Ensure proper sizing inside modals, drawers & web/mobile viewport resizes
    const t1 = window.setTimeout(() => map.invalidateSize({ animate: false }), 120);
    const t2 = window.setTimeout(() => map.invalidateSize({ animate: false }), 420);
    let roRaf = 0;
    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            if (roRaf) window.cancelAnimationFrame(roRaf);
            roRaf = window.requestAnimationFrame(() => {
              roRaf = 0;
              map.invalidateSize({ animate: false });
            });
          })
        : null;
    ro?.observe(el);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      if (roRaf) window.cancelAnimationFrame(roRaf);
      ro?.disconnect();
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      originMarkerRef.current = null;
      destMarkerRef.current = null;
      riderMarkerRef.current = null;
      casingLineRef.current = null;
      remainingLineRef.current = null;
      completedLineRef.current = null;
      gpsAccuracyCircleRef.current = null;
    };
  }, []);

  // Swap Google Street / Hybrid Satellite + Live Traffic tile layers with zero-flicker 60s refresh & tiered fallback
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return undefined;

    let cancelled = false;
    let fallbackStage = 0; // 0 = primary, 1 = Google base (no traffic), 2 = CARTO/Esri
    const prevLayer = tileLayerRef.current;

    const baseGoogleUrl =
      mapStyle === "satellite" ? GOOGLE_HYBRID_URL : GOOGLE_STREETS_URL;
    const trafficGoogleUrl =
      mapStyle === "satellite"
        ? GOOGLE_HYBRID_TRAFFIC_URL
        : GOOGLE_STREETS_TRAFFIC_URL;
    const primaryUrl = showTraffic
      ? trafficTick > 0
        ? `${trafficGoogleUrl}&_t=${trafficTick}`
        : trafficGoogleUrl
      : baseGoogleUrl;
    const fallbackUrl =
      mapStyle === "satellite" ? ESRI_SATELLITE_URL : CARTO_VOYAGER_URL;

    let cleanupTimer: number | null = null;
    const removePrevLayer = () => {
      if (cleanupTimer !== null) {
        window.clearTimeout(cleanupTimer);
        cleanupTimer = null;
      }
      if (prevLayer && mapRef.current && mapRef.current.hasLayer(prevLayer)) {
        mapRef.current.removeLayer(prevLayer);
      }
    };

    const mountCartoOrEsri = (failedLayer: L.TileLayer) => {
      if (cancelled || !mapRef.current) return;
      if (mapRef.current.hasLayer(failedLayer)) {
        mapRef.current.removeLayer(failedLayer);
      }
      removePrevLayer();
      const fb = L.tileLayer(fallbackUrl, {
        subdomains: ["a", "b", "c", "d"],
        maxZoom: 19,
      }).addTo(mapRef.current);
      tileLayerRef.current = fb;
    };

    const layer = L.tileLayer(primaryUrl, {
      subdomains: ["0", "1", "2", "3"],
      maxZoom: 20,
    });

    layer.once("load", () => {
      if (!cancelled) removePrevLayer();
    });

    layer.on("tileerror", () => {
      if (cancelled || !mapRef.current || fallbackStage > 0) return;
      if (showTraffic) {
        fallbackStage = 1;
        if (mapRef.current.hasLayer(layer)) {
          mapRef.current.removeLayer(layer);
        }
        removePrevLayer();
        const baseLayer = L.tileLayer(baseGoogleUrl, {
          subdomains: ["0", "1", "2", "3"],
          maxZoom: 20,
        });
        baseLayer.on("tileerror", () => {
          if (cancelled || fallbackStage >= 2) return;
          fallbackStage = 2;
          mountCartoOrEsri(baseLayer);
        });
        baseLayer.addTo(mapRef.current);
        tileLayerRef.current = baseLayer;
      } else {
        fallbackStage = 2;
        mountCartoOrEsri(layer);
      }
    });

    layer.addTo(map);
    tileLayerRef.current = layer;

    if (prevLayer) {
      cleanupTimer = window.setTimeout(removePrevLayer, 1400);
    }

    return () => {
      cancelled = true;
      if (cleanupTimer !== null) {
        window.clearTimeout(cleanupTimer);
      }
    };
  }, [mapStyle, showTraffic, trafficTick]);

  // Sync Origin Pin, Destination Pin, and Road Route Polylines
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // Origin Pin: PIYO Grill Km. 64
    if (!originMarkerRef.current) {
      originMarkerRef.current = L.marker(originTuple, {
        icon: createRestaurantIcon(),
        interactive: false,
      }).addTo(map);
    } else {
      originMarkerRef.current.setLatLng(originTuple);
    }

    // Destination Pin (draggable in interactive picker/checkout mode!)
    if (!destMarkerRef.current) {
      const m = L.marker(destTuple, {
        icon: createDestinationIcon(destShort, isDelivered, interactive),
        draggable: interactive,
      }).addTo(map);
      m.on("dragend", () => {
        stopCustomerGpsWatch();
        const pos = m.getLatLng();
        reverseGeocodeAndEmit(pos.lat, pos.lng);
      });
      destMarkerRef.current = m;
    } else {
      destMarkerRef.current.setLatLng(destTuple);
      destMarkerRef.current.setIcon(
        createDestinationIcon(destShort, isDelivered, interactive),
      );
      if (interactive) destMarkerRef.current.dragging?.enable();
      else destMarkerRef.current.dragging?.disable();
    }

    const activeRemaining =
      hasRealRiderGps && liveRiderRemainingCoords
        ? liveRiderRemainingCoords
        : isEnRoute || isDelivered
          ? sampled.remaining
          : routeCoords;
    const activeCompleted =
      hasRealRiderGps && realRiderTuple
        ? [originTuple, realRiderTuple]
        : isEnRoute || isDelivered
          ? sampled.completed
          : [];
    const activeCasing =
      hasRealRiderGps && liveRiderRemainingCoords
        ? [originTuple, ...liveRiderRemainingCoords]
        : routeCoords;

    // White road casing + crisp Grab/Move-It emerald route polylines
    if (!casingLineRef.current) {
      casingLineRef.current = L.polyline(activeCasing, {
        color: "#FFFFFF",
        weight: 8,
        opacity: 0.9,
        lineJoin: "round",
        lineCap: "round",
      }).addTo(map);
    } else {
      casingLineRef.current.setLatLngs(activeCasing);
    }

    if (!remainingLineRef.current) {
      remainingLineRef.current = L.polyline(activeRemaining, {
        color: "#0F9D58",
        weight: 5,
        opacity: 0.95,
        lineJoin: "round",
        lineCap: "round",
      }).addTo(map);
    } else {
      remainingLineRef.current.setLatLngs(activeRemaining);
    }

    if (!completedLineRef.current) {
      completedLineRef.current = L.polyline(activeCompleted, {
        color: "#DFB96F",
        weight: 5,
        opacity: 0.9,
        dashArray: "7 6",
        lineJoin: "round",
        lineCap: "round",
      }).addTo(map);
    } else {
      completedLineRef.current.setLatLngs(activeCompleted);
    }

    // Optional live device GPS accuracy halo when customer pins via GPS
    if (userGpsFix && interactive) {
      const clampedRadius = Math.max(18, Math.min(240, userGpsFix.accuracy));
      if (!gpsAccuracyCircleRef.current) {
        gpsAccuracyCircleRef.current = L.circle([userGpsFix.lat, userGpsFix.lng], {
          radius: clampedRadius,
          color: "#0F9D58",
          weight: 1.5,
          fillColor: "#10B981",
          fillOpacity: 0.14,
          interactive: false,
        }).addTo(map);
      } else {
        gpsAccuracyCircleRef.current.setLatLng([userGpsFix.lat, userGpsFix.lng]);
        gpsAccuracyCircleRef.current.setRadius(clampedRadius);
      }
    } else if (gpsAccuracyCircleRef.current) {
      map.removeLayer(gpsAccuracyCircleRef.current);
      gpsAccuracyCircleRef.current = null;
    }

    // Rider Scooter Marker (Move It / Foodpanda / Grab style — uses real phone GPS when broadcast!)
    const showRider = isEnRoute || isReadyForRider || isDelivered;
    if (showRider) {
      const rIcon = createRiderIcon(
        order?.riderName || "PIYO Rider",
        isEnRoute,
      );
      if (!riderMarkerRef.current) {
        riderMarkerRef.current = L.marker(riderPoint, {
          icon: rIcon,
          zIndexOffset: 500,
        }).addTo(map);
      } else {
        riderMarkerRef.current.setLatLng(riderPoint);
        riderMarkerRef.current.setIcon(rIcon);
      }
    } else if (riderMarkerRef.current) {
      map.removeLayer(riderMarkerRef.current);
      riderMarkerRef.current = null;
    }
  }, [
    originTuple,
    destTuple,
    destShort,
    routeCoords,
    liveRiderRemainingCoords,
    hasRealRiderGps,
    realRiderTuple,
    userGpsFix,
    sampled,
    riderPoint,
    interactive,
    isEnRoute,
    isReadyForRider,
    isDelivered,
    order?.riderName,
  ]);

  // Fit map bounds cleanly whenever destination changes (extra top/right padding so pin labels never collide with HUD)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const pts: LatLngTuple[] = realRiderTuple
      ? [originTuple, destTuple, realRiderTuple]
      : [originTuple, destTuple];
    const bounds = L.latLngBounds(pts);
    map.fitBounds(bounds, {
      paddingTopLeft: [46, 76],
      paddingBottomRight: [58, 44],
      maxZoom: 15,
      animate: true,
    });
  }, [originTuple, destTuple, realRiderTuple]);

  const showGpsToast = (msg: string) => {
    setGpsFeedback(msg);
    if (gpsToastTimerRef.current !== null) {
      window.clearTimeout(gpsToastTimerRef.current);
    }
    gpsToastTimerRef.current = window.setTimeout(() => {
      setGpsFeedback((prev) => (prev === msg ? "" : prev));
      gpsToastTimerRef.current = null;
    }, 4200);
  };

  const handleUseMyGps = () => {
    if (isWatchingGps) {
      stopCustomerGpsWatch();
      showGpsToast("Live GPS tracking paused");
      return;
    }
    if (isLocating) return;
    if (!navigator.geolocation) {
      showGpsToast("GPS unavailable on this browser — tap or drag the pin.");
      return;
    }
    setIsLocating(true);
    setIsWatchingGps(true);
    hasCenteredGpsRef.current = false;
    lastGpsGeocodeRef.current = null;
    setGpsFeedback("Acquiring real-time GPS lock…");

    gpsWatchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        setIsLocating(false);
        const curLat = pos.coords.latitude;
        const curLng = pos.coords.longitude;
        const acc = Math.round(pos.coords.accuracy || 25);
        const now = Date.now();
        setUserGpsFix({
          lat: curLat,
          lng: curLng,
          accuracy: acc,
          updatedAt: now,
        });
        setLastLiveSyncMs(now);

        const prevGeo = lastGpsGeocodeRef.current;
        const movedEnough =
          !prevGeo ||
          Math.hypot(curLat - prevGeo[0], curLng - prevGeo[1]) >= 0.0002;
        if (movedEnough) {
          lastGpsGeocodeRef.current = [curLat, curLng];
          reverseGeocodeAndEmit(curLat, curLng);
        }

        if (!hasCenteredGpsRef.current) {
          hasCenteredGpsRef.current = true;
          mapRef.current?.setView([curLat, curLng], 16, { animate: true });
          showGpsToast(`Live GPS active (±${acc}m) · tap again to stop`);
        }
      },
      (err) => {
        stopCustomerGpsWatch();
        if (err.code === err.PERMISSION_DENIED) {
          showGpsToast("Location permission blocked — tap or drag the red pin.");
        } else {
          showGpsToast("Could not lock GPS — tap or drag the red pin.");
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 2500 },
    );
  };

  const handleToggleTraffic = () => {
    setShowTraffic((prev) => {
      const next = !prev;
      showGpsToast(
        next
          ? "Live Google traffic ON · auto-updates every 60s"
          : "Live traffic overlay hidden",
      );
      return next;
    });
  };

  const handleRecenter = () => {
    const map = mapRef.current;
    if (!map) return;
    if (isEnRoute) {
      map.setView(riderPoint, 15, { animate: true });
      return;
    }
    const bounds = L.latLngBounds([originTuple, destTuple]);
    map.fitBounds(bounds, {
      paddingTopLeft: [46, 76],
      paddingBottomRight: [58, 44],
      maxZoom: 15,
      animate: true,
    });
  };

  const remainingFraction = Math.max(0, 1 - liveProgress / 100);
  const remainingKm = hasRealRiderGps
    ? liveRiderMetrics?.distanceKm ??
      computeDistanceKm(riderPoint[0], riderPoint[1], destTuple[0], destTuple[1])
    : Math.max(0.1, Number((routeDistanceKm * remainingFraction).toFixed(1)));
  const remainingMins = isDelivered
    ? 0
    : isEnRoute
      ? Math.max(
          2,
          hasRealRiderGps
            ? liveRiderMetrics?.etaMins ?? Math.round(remainingKm * 2.8)
            : Math.round(routeEtaMins * remainingFraction),
        )
      : Math.max(15, routeEtaMins + 10);

  const liveSyncAge = formatRelativeSync(
    order?.updatedAt || lastLiveSyncMs,
    nowMs,
  );

  const mapsDirOrigin = hasRealRiderGps && realRiderTuple ? realRiderTuple : originTuple;
  const mapsDirUrl = `https://www.google.com/maps/dir/?api=1&origin=${mapsDirOrigin[0]},${mapsDirOrigin[1]}&destination=${destTuple[0]},${destTuple[1]}&travelmode=driving`;

  return (
    <div
      onWheel={(e) => e.stopPropagation()}
      className={`relative isolate z-0 overflow-hidden bg-[#E8E4D8] text-[#FAF6EC] ${
        fullBleed
          ? "h-full w-full"
          : "rounded-2xl border border-[#0D1C11]/20 shadow-[0_16px_36px_-18px_rgba(0,0,0,0.65)]"
      } ${className}`}
    >
      {/* Dedicated Map Canvas Wrapper — keeps floating HUD & controls strictly inside the map viewport */}
      <div className={`relative w-full ${fullBleed ? "h-full" : ""}`}>
        {/* Top Floating Status & Map-Layer Bar */}
        <div
          className={`pointer-events-none absolute z-[410] flex items-center justify-between gap-1.5 ${
            topBarClass || (fullBleed ? "inset-x-3.5 top-3.5 sm:inset-x-4 sm:top-4" : "inset-x-2 top-2")
          }`}
        >
          <span
            className={`inline-flex min-w-0 shrink items-center gap-1.5 truncate rounded-full border px-2.5 py-1 text-[9.5px] font-bold uppercase tracking-[0.09em] shadow-lg backdrop-blur-md ${
              fullBleed ? "sm:px-3 sm:text-[10px] sm:tracking-[0.12em]" : ""
            } ${
              isEnRoute
                ? "border-[#DFB96F]/40 bg-[#08130B]/90 text-[#FAF6EC]"
                : isDelivered
                  ? "border-emerald-400/50 bg-[#08130B]/92 text-emerald-200"
                  : "border-[#DFB96F]/45 bg-[#08130B]/90 text-[#DFB96F]"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                isEnRoute || isDelivered || isLiveRoute
                  ? "animate-pulse bg-emerald-400"
                  : "animate-pulse bg-[#DFB96F]"
              }`}
            />
            <span className="truncate">
              {variant === "preview"
                ? interactive
                  ? isLiveRoute
                    ? "Live · Drag Pin"
                    : "Tap / Drag Pin"
                  : "Live Route"
                : isEnRoute
                  ? hasRealRiderGps
                    ? "Live Rider GPS"
                    : "Rider En Route"
                  : isDelivered
                    ? "Delivered"
                    : isReadyForRider
                      ? "Ready at Km. 64"
                      : "Preparing · Km. 64"}
            </span>
          </span>

          <div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 rounded-full border border-white/15 bg-[#08130B]/90 px-2 py-1 text-[9.5px] font-semibold text-[#FAF6EC] shadow-lg backdrop-blur-md ${
                fullBleed ? "sm:px-3 sm:text-[10.5px]" : ""
              }`}
            >
              <Clock className="h-3 w-3 shrink-0 text-[#DFB96F]" aria-hidden="true" />
              {isDelivered ? (
                <span className="text-emerald-300">Arrived</span>
              ) : isEnRoute ? (
                <span className="whitespace-nowrap tabular-nums">
                  <strong className="text-[#DFB96F]">~{formatEtaCompact(remainingMins)}</strong> · {remainingKm} km
                </span>
              ) : (
                <span className="whitespace-nowrap tabular-nums">
                  <strong className="text-[#DFB96F]">~{formatEtaCompact(remainingMins)}</strong> · {routeDistanceKm} km
                </span>
              )}
            </span>

            <button
              type="button"
              onClick={() =>
                setMapStyle((prev) => (prev === "streets" ? "satellite" : "streets"))
              }
              title={mapStyle === "streets" ? "Switch to Satellite view" : "Switch to Street Map"}
              className={`inline-flex shrink-0 items-center gap-1 rounded-full border border-[#DFB96F]/30 bg-[#08130B]/90 px-2.5 py-1 text-[9.5px] font-semibold text-[#FAF6EC] shadow-lg backdrop-blur-md transition hover:border-[#DFB96F]/65 hover:bg-[#0D1C11] ${
                fullBleed ? "sm:px-3 sm:text-[10.5px]" : ""
              }`}
            >
              <Layers className="h-3 w-3 shrink-0 text-[#DFB96F]" aria-hidden="true" />
              <span>
                {mapStyle === "streets" ? "Satellite" : "Street"}
              </span>
            </button>
          </div>
        </div>

        {/* Real Interactive Google Maps / Leaflet Canvas */}
        <div
          ref={mapContainerRef}
          className={`relative z-0 w-full ${
            fullBleed
              ? mapHeightClass || "h-full min-h-[260px]"
              : mapHeightClass
                ? mapHeightClass
                : variant === "preview"
                  ? "h-[220px] sm:h-[245px]"
                  : "h-[255px] sm:h-[285px]"
          }`}
        />

        {/* Transient Live GPS / Traffic Feedback Pill or Persistent Live GPS Badge */}
        {gpsFeedback ? (
          <div className="pointer-events-none absolute bottom-2.5 left-2.5 z-[415] max-w-[calc(100%-96px)] rounded-full border border-[#DFB96F]/35 bg-[#08130B]/92 px-3 py-1 text-[10px] font-semibold text-[#FAF6EC] shadow-lg backdrop-blur-md">
            {gpsFeedback}
          </div>
        ) : isWatchingGps && userGpsFix ? (
          <div className="pointer-events-none absolute bottom-2.5 left-2.5 z-[415] inline-flex max-w-[calc(100%-96px)] items-center gap-1.5 rounded-full border border-emerald-400/45 bg-[#08130B]/92 px-2.5 py-1 text-[10px] font-semibold text-emerald-200 shadow-lg backdrop-blur-md">
            <Radio className="h-3 w-3 shrink-0 animate-pulse text-emerald-400" />
            <span className="truncate tabular-nums">
              Live GPS · ±{userGpsFix.accuracy}m ·{" "}
              {formatRelativeSync(userGpsFix.updatedAt, nowMs)}
            </span>
          </div>
        ) : null}

        {/* Floating Map Controls (+ / - / Live Traffic / Live GPS / Re-center) */}
        <div
          className={`pointer-events-auto absolute z-[410] flex flex-col gap-1.5 ${
            controlsPositionClass || (fullBleed ? "right-4 bottom-24" : "right-2.5 bottom-2.5")
          }`}
        >
          {fullBleed && (
            <div className="hidden flex-col overflow-hidden rounded-full border border-white/15 bg-[#08130B]/90 shadow-lg backdrop-blur-md sm:flex">
              <button
                type="button"
                onClick={() => mapRef.current?.zoomIn()}
                title="Zoom in"
                aria-label="Zoom in"
                className="grid h-9 w-9 place-items-center text-[#FAF6EC] transition hover:bg-white/10 hover:text-[#DFB96F]"
              >
                <Plus className="h-4 w-4" />
              </button>
              <div className="mx-2 h-px bg-white/12" />
              <button
                type="button"
                onClick={() => mapRef.current?.zoomOut()}
                title="Zoom out"
                aria-label="Zoom out"
                className="grid h-9 w-9 place-items-center text-[#FAF6EC] transition hover:bg-white/10 hover:text-[#DFB96F]"
              >
                <Minus className="h-4 w-4" />
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={handleToggleTraffic}
            aria-pressed={showTraffic}
            title={
              showTraffic
                ? "Live Google traffic ON — tap to hide"
                : "Show live Google traffic"
            }
            aria-label={
              showTraffic ? "Hide live Google traffic" : "Show live Google traffic"
            }
            className={`relative grid h-9 w-9 place-items-center rounded-full border shadow-lg backdrop-blur-md transition ${
              showTraffic
                ? "border-emerald-400/55 bg-[#08130B]/92 text-emerald-300 hover:border-emerald-300"
                : "border-white/15 bg-[#08130B]/90 text-[#9BB0A1] hover:border-[#DFB96F]/55 hover:text-[#DFB96F]"
            }`}
          >
            <Car className="h-4 w-4" />
            {showTraffic && (
              <span
                aria-hidden="true"
                className="absolute right-1.5 top-1.5 h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400"
              />
            )}
          </button>
          {interactive && (
            <button
              type="button"
              onClick={handleUseMyGps}
              aria-pressed={isWatchingGps}
              title={
                isWatchingGps
                  ? "Live GPS tracking ON — tap to pause"
                  : "Track my real-time GPS location"
              }
              aria-label={
                isWatchingGps
                  ? "Pause live GPS tracking"
                  : "Track my real-time GPS location"
              }
              className={`relative grid h-9 w-9 place-items-center rounded-full border shadow-lg backdrop-blur-md transition ${
                isWatchingGps
                  ? "border-emerald-400/75 bg-emerald-950/92 text-emerald-300 ring-2 ring-emerald-400/25"
                  : "border-white/15 bg-[#08130B]/90 text-[#DFB96F] hover:border-[#DFB96F]/55 hover:bg-[#0D1C11]"
              }`}
            >
              {isLocating ? (
                <Loader2 className="h-4 w-4 animate-spin text-emerald-300" />
              ) : (
                <LocateFixed className="h-4 w-4" />
              )}
              {isWatchingGps && !isLocating && (
                <span
                  aria-hidden="true"
                  className="absolute right-1.5 top-1.5 h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400"
                />
              )}
            </button>
          )}
          <button
            type="button"
            onClick={handleRecenter}
            title={isEnRoute ? "Focus on rider" : "Fit full route"}
            aria-label={isEnRoute ? "Focus on rider" : "Fit full route"}
            className="grid h-9 w-9 place-items-center rounded-full border border-white/15 bg-[#08130B]/90 text-[#DFB96F] shadow-lg backdrop-blur-md transition hover:border-[#DFB96F]/55 hover:bg-[#0D1C11]"
          >
            <Crosshair className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Bottom Live Rider & Route Footer Bar (Customer View only; hidden inside Rider App) */}
      {variant === "live" && !hideFooter && (
        <div className="relative z-[415] flex flex-wrap items-center justify-between gap-2 border-t border-[#DFB96F]/20 bg-[#0A180F] px-3.5 py-2.5 text-[11px]">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${
                isEnRoute || isDelivered
                  ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/40"
                  : "bg-[#DFB96F]/15 text-[#DFB96F] ring-1 ring-[#DFB96F]/35"
              }`}
            >
              {isDelivered ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : isEnRoute || isReadyForRider ? (
                <Bike className="h-4 w-4" />
              ) : (
                <MapPin className="h-4 w-4" />
              )}
            </span>
            <div className="min-w-0">
              <p className="truncate font-bold text-[#FAF6EC]">
                {isEnRoute
                  ? `${order?.riderName || "Kuya Mark (PIYO Rider)"} · ${Math.round(liveProgress)}% there`
                  : isDelivered
                    ? `Delivered by ${order?.riderName || "Kuya Mark (PIYO Rider)"}`
                    : isReadyForRider
                      ? "Order packed — assigning PIYO rider"
                      : `Pinned route · ${zone.shortName}`}
              </p>
              <p className="flex items-center gap-1.5 truncate text-[10.5px] text-[#9BB0A1]">
                <span className="inline-flex shrink-0 items-center gap-1 font-semibold tabular-nums text-emerald-300">
                  <Radio className="h-2.5 w-2.5 animate-pulse" aria-hidden="true" />
                  <span>
                    {hasRealRiderGps ? "Live GPS" : "Live"} · {liveSyncAge}
                  </span>
                </span>
                <span aria-hidden="true" className="opacity-45">
                  ·
                </span>
                <span className="truncate">
                  {order?.riderCheckpoint ||
                    (order?.deliveryAddress ? order.deliveryAddress : zone.name)}
                </span>
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <a
              href={`tel:${(order?.riderPhone || RESTAURANT_INFO.mobileTel).replace(/\s+/g, "")}`}
              className="inline-flex items-center gap-1 rounded-full border border-[#DFB96F]/35 bg-[#DFB96F]/12 px-2.5 py-1 text-[10.5px] font-bold text-[#DFB96F] transition hover:bg-[#DFB96F]/25"
            >
              <Phone className="h-3 w-3" />
              <span>{order?.riderPhone ? "Call Rider" : "Call"}</span>
            </a>
            <a
              href={mapsDirUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/8 px-2.5 py-1 text-[10.5px] font-semibold text-[#FAF6EC] transition hover:bg-white/15"
            >
              <Navigation className="h-3 w-3 text-[#DFB96F]" />
              <span>Google Maps</span>
              <ExternalLink className="h-2.5 w-2.5 opacity-75" />
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
