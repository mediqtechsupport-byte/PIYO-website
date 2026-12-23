import React, { Suspense, lazy, useState, useEffect, useMemo, useRef } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  Facebook,
  Instagram,
  ExternalLink,
  ArrowRight,
  QrCode,
  Lock,
  Bell,
  X,
  Check,
  MapPin,
  Navigation,
  Compass,
  Phone,
  Mail,
  Clock,
  Smartphone,
  Laptop,
} from 'lucide-react';
import { RESTAURANT_INFO, MENU_ITEMS } from './data/menuData';
import { getTagaytayOpenStatus, formatPeso } from './utils/hours';
import {
  DEFAULT_STORE_CONTROLS,
  fetchStoreControls,
  subscribeToStoreUpdates,
} from '@/services/storeControlService';
import {
  getLockedTableSession,
  resolveLockedTableFromUrl,
  getPaymentReturnParams,
  clearPaymentReturnParams,
  getOrderById,
  getSavedCustomerOrderIds,
  addSavedCustomerOrderId,
  removeSavedCustomerOrderId,
  saveCustomerOrderId,
  getSavedOrderPrefs,
  saveOrderPrefs,
  getOrderStatusDisplay,
  getOrderSteps,
  subscribeToOrderUpdates,
  playCustomerReadyChime,
} from '@/services/orderService';
import {
  getReservationById,
  getSavedCustomerReservationId,
  subscribeToReservationUpdates,
} from '@/services/reservationService';
import { initAnalytics, trackEvent } from '@/services/analyticsService';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { HistorySection } from './components/HistorySection';
import { GrillPromiseSection } from './components/GrillPromiseSection';
import { SignatureOrbitSection } from './components/SignatureOrbitSection';
import { MenuSection } from './components/MenuSection';
import { HeritageAndReviews } from './components/HeritageAndReviews';
import { QuickAnswersFaq } from './components/QuickAnswersFaq';
import { SectionScrollRail } from './components/SectionScrollRail';
import { useSectionReveal } from './hooks/useSectionReveal';

// Toggle to `true` when ready to re-enable public online ordering, table QR, and 50% deposit reservations.
// All ordering, checkout, reservation, and /kitchen/ staff files stay intact and dormant in the codebase.
const ORDERING_ENABLED = false;

// Code-split heavy overlays & staff KDS so initial customer page load stays lean
const DishDetailModal = lazy(() =>
  import('./components/DishDetailModal').then((m) => ({ default: m.DishDetailModal }))
);
const OrderTrayDrawer = lazy(() =>
  import('./components/OrderTrayDrawer').then((m) => ({ default: m.OrderTrayDrawer }))
);
const VisitAndReserveSection = lazy(() =>
  import('./components/VisitAndReserveSection').then((m) => ({
    default: m.VisitAndReserveSection,
  }))
);
const KitchenDashboard = lazy(() =>
  import('./components/KitchenDashboard').then((m) => ({ default: m.KitchenDashboard }))
);

function getAppBasePath() {
  if (typeof window === 'undefined') return '/';
  const cleaned = window.location.pathname.replace(/\/kitchen\/?$/i, '/');
  return cleaned || '/';
}

function isKitchenLocation() {
  if (typeof window === 'undefined') return false;
  const hash = window.location.hash.toLowerCase();
  const path = window.location.pathname.toLowerCase();
  return (
    hash === '#kitchen' ||
    hash.startsWith('#kitchen/') ||
    path.endsWith('/kitchen') ||
    path.endsWith('/kitchen/')
  );
}

function detectTabletOrFlipDevice() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }
  const ua = navigator.userAgent || '';
  const platform = navigator.platform || '';
  const maxTouch = navigator.maxTouchPoints || 0;
  const w = window.innerWidth || 0;
  const h = window.innerHeight || 0;

  const isIpad =
    /iPad/i.test(ua) || (platform === 'MacIntel' && maxTouch > 1);
  const isAndroidTablet =
    (/Android/i.test(ua) && !/Mobile/i.test(ua)) ||
    /Tablet|PlayBook|Silk|Kindle|SM-T|SM-X|SM-P/i.test(ua);
  const isFlipOrFoldUA =
    /SM-F\d|Galaxy\s*Z\s*(Fold|Flip)|Pixel\s*Fold|Razr|Find\s*N|Mate\s*X|Magic\s*V|OnePlus\s*Open|Surface\s*Duo/i.test(
      ua
    );

  const isCoarseTouch =
    typeof window.matchMedia === 'function' &&
    (window.matchMedia('(pointer: coarse)').matches ||
      window.matchMedia('(hover: none)').matches);
  const aspect = Math.min(w, h) > 0 ? Math.max(w, h) / Math.min(w, h) : 2;
  const isFoldableUnfoldedViewport =
    w >= 600 && w <= 960 && aspect < 1.38;
  const isPortraitTabletViewport =
    w >= 768 && w <= 1024 && h > w;
  const isTouchTabletViewport =
    isCoarseTouch && w >= 600 && w <= 1180;

  return Boolean(
    isIpad ||
      isAndroidTablet ||
      isFlipOrFoldUA ||
      isFoldableUnfoldedViewport ||
      isPortraitTabletViewport ||
      isTouchTabletViewport
  );
}

export default function App() {
  const [isKitchenView, setIsKitchenView] = useState(() => isKitchenLocation());
  const isStaffView = isKitchenView;
  const [isTabletOrFlip, setIsTabletOrFlip] = useState(() =>
    detectTabletOrFlipDevice()
  );

  useEffect(() => {
    const syncDeviceType = () => setIsTabletOrFlip(detectTabletOrFlipDevice());
    syncDeviceType();
    window.addEventListener('resize', syncDeviceType, { passive: true });
    window.addEventListener('orientationchange', syncDeviceType, { passive: true });
    return () => {
      window.removeEventListener('resize', syncDeviceType);
      window.removeEventListener('orientationchange', syncDeviceType);
    };
  }, []);
  const [lockedTable, setLockedTable] = useState(() => getLockedTableSession());
  const activeTable = lockedTable?.tableNumber || null;
  const activeTableSig = lockedTable?.tableSig || null;
  const [deliveryPrefs, setDeliveryPrefs] = useState(() =>
    getSavedOrderPrefs(getLockedTableSession()?.tableNumber || null)
  );
  const updateDeliveryPrefs = (partial) => {
    setDeliveryPrefs((prev) => {
      const next = {
        ...prev,
        ...partial,
        // Never allow client edits to overwrite the locked Table QR number
        tableNumber: lockedTable?.tableNumber || '',
      };
      saveOrderPrefs(next);
      return next;
    });
  };
  const [activeSection, setActiveSection] = useState('home');
  const [selectedDish, setSelectedDish] = useState(null);
  const [trayItems, setTrayItems] = useState([]);
  const [isTrayOpen, setIsTrayOpen] = useState(false);
  const [toastText, setToastText] = useState('');
  const [openStatus, setOpenStatus] = useState(() => getTagaytayOpenStatus());
  const [storeControls, setStoreControls] = useState(() => DEFAULT_STORE_CONTROLS);
  const soldOutSet = useMemo(
    () => new Set(storeControls.soldOutDishIds || []),
    [storeControls.soldOutDishIds]
  );
  const [trackedOrderIds, setTrackedOrderIds] = useState(() =>
    getSavedCustomerOrderIds()
  );
  const [trackedOrders, setTrackedOrders] = useState([]);
  const [footerRef, footerRevealed] = useSectionReveal({ threshold: 0.05 });
  const lastStatusMapRef = useRef({});
  const lastReservationStatusRef = useRef({});
  const snapLockUntilRef = useRef(0);
  const glideRafRef = useRef(0);
  const pineParallaxRef = useRef(null);
  const navVeilRef = useRef(null);

  const cancelActiveGlide = () => {
    if (glideRafRef.current) {
      window.cancelAnimationFrame(glideRafRef.current);
      glideRafRef.current = 0;
    }
    if (typeof document !== 'undefined') {
      document.documentElement.style.scrollSnapType = '';
    }
  };

  const animateScrollTo = (
    targetY,
    durationMs = 640,
    onDone,
    easeMode = 'inOut',
    lockOrbit = true
  ) => {
    cancelActiveGlide();
    const maxScroll = Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight
    );
    const clamped = Math.max(0, Math.min(Math.round(targetY), maxScroll));
    const startY = window.scrollY;
    const dist = clamped - startY;

    ScrollTrigger.getAll().forEach((st) => {
      st.getTween?.()?.kill();
    });

    const prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (Math.abs(dist) <= 1 || prefersReduced || durationMs <= 0) {
      const now = Date.now();
      snapLockUntilRef.current = now + 180;
      if (lockOrbit) window.__piyoNavLockUntil = now + 220;
      window.scrollTo({ top: clamped, behavior: 'auto' });
      window.dispatchEvent(new CustomEvent('piyo:nav-settled'));
      onDone?.();
      return;
    }

    // Temporarily suspend native mobile snap during programmatic multi-page glides so intermediate sections never catch
    document.documentElement.style.scrollSnapType = 'none';
    if (lockOrbit && Math.abs(dist) > window.innerHeight * 1.15 && navVeilRef.current) {
      const veil = navVeilRef.current;
      veil.classList.remove('piyo-nav-veil-active');
      void veil.offsetWidth;
      veil.classList.add('piyo-nav-veil-active');
    }
    const now = Date.now();
    snapLockUntilRef.current = now + durationMs + 120;
    if (lockOrbit) {
      window.__piyoNavLockUntil = now + durationMs + 100;
    } else {
      window.__piyoNavLockUntil = 0;
    }

    const t0 = performance.now();
    const step = (ts) => {
      const p = Math.min(1, (ts - t0) / durationMs);
      // Silky quintic/cubic full-page easing curve — immediate lift-off, plush cushioned landing
      const eased =
        easeMode === 'out'
          ? 1 - Math.pow(1 - p, 4)
          : p < 0.5
          ? 4 * p * p * p
          : 1 - Math.pow(-2 * p + 2, 3) / 2;
      window.scrollTo({ top: Math.round(startY + dist * eased), behavior: 'auto' });
      if (p < 1) {
        glideRafRef.current = window.requestAnimationFrame(step);
      } else {
        glideRafRef.current = 0;
        window.scrollTo({ top: clamped, behavior: 'auto' });
        document.documentElement.style.scrollSnapType = '';
        window.__piyoNavLockUntil = 0;
        window.dispatchEvent(new CustomEvent('piyo:nav-settled'));
        onDone?.();
      }
    };
    glideRafRef.current = window.requestAnimationFrame(step);
  };

  // Live-subscribe to ALL active customer orders even across multiple rounds or page reloads
  useEffect(() => {
    if (!ORDERING_ENABLED || trackedOrderIds.length === 0 || isStaffView) {
      setTrackedOrders([]);
      return undefined;
    }
    let active = true;
    const syncOrders = async () => {
      try {
        const fetched = await Promise.all(
          trackedOrderIds.map((id) => getOrderById(id).catch(() => null))
        );
        if (!active) return;
        const valid = fetched.filter(Boolean);
        setTrackedOrders(valid);

        let latestAlert = null;
        let hasReadyAlert = false;
        for (const ord of valid) {
          const prevStatus = lastStatusMapRef.current[ord.id];
          if (prevStatus && prevStatus !== ord.status) {
            const meta = getOrderStatusDisplay(ord);
            const num = String(ord.orderNumber).padStart(4, '0');
            if (
              ord.status === 'accepted' ||
              ord.status === 'preparing' ||
              ord.status === 'ready' ||
              ord.status === 'completed'
            ) {
              if (ord.status === 'ready') {
                hasReadyAlert = true;
              }
              latestAlert = `Order #${num} · ${meta.customerLabel}`;
            }
          }
          lastStatusMapRef.current[ord.id] = ord.status;
        }
        if (latestAlert) {
          playCustomerReadyChime(hasReadyAlert);
          setToastText(latestAlert);
          window.setTimeout(() => setToastText(''), 4800);
        }
      } catch {
        // Keep last known order states
      }
    };

    void syncOrders();
    const unsub = subscribeToOrderUpdates(() => {
      void syncOrders();
    }, 1500);
    return () => {
      active = false;
      unsub();
    };
  }, [trackedOrderIds, isStaffView]);

  // Live-notify customer anywhere on the site if the owner confirms or seats their table reservation
  useEffect(() => {
    if (!ORDERING_ENABLED || isStaffView) return undefined;
    let active = true;
    const syncReservationAlert = async () => {
      try {
        const resId = getSavedCustomerReservationId();
        if (!resId) return;
        const latest = await getReservationById(resId);
        if (!active || !latest) return;
        const prev = lastReservationStatusRef.current[latest.id];
        if (prev && prev !== latest.status) {
          if (latest.status === 'confirmed') {
            playCustomerReadyChime(true);
            setToastText(
              `Reservation #${latest.bookingCode} Confirmed${
                latest.assignedTable ? ` · ${latest.assignedTable}` : ''
              }!`
            );
            window.setTimeout(() => setToastText(''), 5500);
          } else if (latest.status === 'seated') {
            setToastText(`Welcome to PIYO Tagaytay · #${latest.bookingCode} Seated`);
            window.setTimeout(() => setToastText(''), 4500);
          }
        }
        lastReservationStatusRef.current[latest.id] = latest.status;
      } catch {
        // Ignore transient sync error
      }
    };
    void syncReservationAlert();
    const unsub = subscribeToReservationUpdates(() => {
      void syncReservationAlert();
    }, 3500);
    return () => {
      active = false;
      unsub();
    };
  }, [isStaffView]);

  // Verify PayMongo Checkout return URL (?order=<uuid>&payment=success|cancelled)
  useEffect(() => {
    if (!ORDERING_ENABLED || isStaffView) return undefined;
    const { orderId, paymentState } = getPaymentReturnParams();
    if (!orderId || !paymentState) return undefined;
    let active = true;
    clearPaymentReturnParams();

    if (paymentState === 'cancelled') {
      setToastText('PayMongo payment cancelled — your order tray is still saved.');
      window.setTimeout(() => setToastText(''), 5200);
      setIsTrayOpen(true);
      return undefined;
    }

    const nextIds = addSavedCustomerOrderId(orderId);
    setTrackedOrderIds(nextIds);
    void getOrderById(orderId, { verifyPaymongo: true }).then((verified) => {
      if (!active) return;
      if (verified) {
        setTrackedOrders((prev) => [
          verified,
          ...prev.filter((o) => o.id !== verified.id),
        ]);
        setTrayItems([]);
        setIsTrayOpen(true);
        playCustomerReadyChime(true);
        const num = String(verified.orderNumber).padStart(4, '0');
        setToastText(
          verified.paymentStatus === 'paid'
            ? `Payment verified via PayMongo! Order #${num} sent to kitchen.`
            : `Order #${num} received — verifying PayMongo payment.`
        );
        window.setTimeout(() => setToastText(''), 6000);
      }
    });
    return () => {
      active = false;
    };
  }, [isStaffView]);

  // Verify & cryptographically lock any scanned Table QR (?table=X&sig=...) on load, scrubbing URL params immediately
  useEffect(() => {
    if (!ORDERING_ENABLED) return undefined;
    let active = true;
    void resolveLockedTableFromUrl().then(({ table, rejectedTamper }) => {
      if (!active) return;
      if (table) {
        setLockedTable(table);
        setDeliveryPrefs((prev) => {
          const next = {
            ...prev,
            orderType: 'Dine-In',
            tableNumber: table.tableNumber,
            payAtCounter: true,
          };
          saveOrderPrefs(next);
          return next;
        });
      } else if (rejectedTamper) {
        setLockedTable(null);
        setToastText(
          'Invalid or edited Table QR link. Please scan the fixed QR stand on your PIYO table (Table #1 – #12).'
        );
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Sync #kitchen / /kitchen route changes
  useEffect(() => {
    const syncRoute = () => {
      setIsKitchenView(isKitchenLocation());
    };
    window.addEventListener('hashchange', syncRoute);
    window.addEventListener('popstate', syncRoute);
    return () => {
      window.removeEventListener('hashchange', syncRoute);
      window.removeEventListener('popstate', syncRoute);
    };
  }, []);

  // Initialize privacy-first Cloudflare Web Analytics / GA4 on public customer routes only (never /kitchen/)
  useEffect(() => {
    if (!isStaffView) {
      initAnalytics();
    }
  }, [isStaffView]);

  // Mark <html> when inside Staff views (/kitchen/) so landing-page scroll-snap never interferes
  useEffect(() => {
    if (isStaffView) {
      document.documentElement.setAttribute('data-staff-view', 'true');
    } else {
      document.documentElement.removeAttribute('data-staff-view');
    }
    return () => {
      document.documentElement.removeAttribute('data-staff-view');
    };
  }, [isStaffView]);

  // Refresh open status every minute
  useEffect(() => {
    const interval = setInterval(() => {
      setOpenStatus(getTagaytayOpenStatus());
    }, 60_000);
    return () => clearInterval(interval);
  }, []);

  // Live-sync 1-tap Sold Out dishes & Rush-Hour Pause switches from /kitchen/
  useEffect(() => {
    if (!ORDERING_ENABLED) return undefined;
    let active = true;
    const syncStore = async () => {
      const next = await fetchStoreControls();
      if (active) setStoreControls(next);
    };
    void syncStore();
    const unsub = subscribeToStoreUpdates(() => {
      void syncStore();
    }, 20_000);
    return () => {
      active = false;
      unsub();
    };
  }, []);

  // Full-Page Desktop Wheel & Keyboard Page-Turn Controller + Mobile Native Mandatory Snap + Continuous GPU Depth Transitions:
  // - Desktop mouse/trackpad: 1 scroll gesture transitions directly page-to-page (zero half-cut seams between pages!)
  //   with trackpad momentum debouncing so 1 swipe = 1 clean page, stepping smoothly dish-by-dish through #spotlight.
  // - Mobile/touch: native 60/120Hz hardware `scroll-snap-type: y mandatory` (zero JS touch hijacking).
  // - Cached section metrics (zero getBoundingClientRect() during scroll!).
  useEffect(() => {
    if (isStaffView) return undefined;
    let activeRaf = 0;
    let wheelLockUntil = 0;
    let lastWheelAbs = 0;
    let lastWheelTs = 0;
    let scrollbarSettleTimer = null;

    let cachedMetrics = {
      navPages: [],
      stagePages: [],
      pageStops: [],
      stickyOffset: 69,
      stageH: 600,
      winH: 800,
      isMobile: false,
      isTouchDevice: false,
      maxScroll: 1,
    };

    const prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const rebuildMetrics = () => {
      const header = document.querySelector('header');
      const stickyOffset = header ? Math.floor(header.getBoundingClientRect().bottom) : 69;
      const bottomNav = document.querySelector(
        'nav[aria-label="Mobile bottom navigation"]'
      );
      const bottomNavH = bottomNav ? Math.ceil(bottomNav.getBoundingClientRect().height) : 0;
      const winH = window.innerHeight || 800;
      const isMobile = window.innerWidth < 768;
      const isTouchDevice =
        window.innerWidth < 1024 ||
        (typeof window.matchMedia === 'function' &&
          (window.matchMedia('(pointer: coarse)').matches ||
            window.matchMedia('(hover: none)').matches));
      const stageH = Math.max(280, winH - stickyOffset - bottomNavH);
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - winH
      );
      const y = window.scrollY;
      const navIds = ORDERING_ENABLED
        ? ['home', 'history', 'craft', 'spotlight', 'menu', 'heritage', 'reviews', 'visit', 'faq']
        : ['home', 'history', 'craft', 'spotlight', 'menu', 'heritage', 'reviews', 'faq', 'visit'];

      const navPages = [];
      const stagePages = [];
      const pageStops = [];

      for (const id of navIds) {
        const el = document.getElementById(id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        const startY = Math.max(0, Math.min(maxScroll, Math.round(rect.top + y - stickyOffset)));
        const height = Math.round(rect.height);
        navPages.push({ id, startY });

        const stageEl = el.querySelector('[data-page-stage]');
        const seamEl = el.querySelector('[data-page-seam]');
        if (stageEl || seamEl) {
          stagePages.push({
            id,
            startY,
            endY: startY + height,
            height,
            stageEl,
            seamEl,
          });
        }

        if (id === 'spotlight') {
          // Expose all 5 dishes inside #spotlight as individual smooth page stops so nothing is ever skipped
          const internalSpan = Math.max(0, height - stageH);
          const dishSteps = 4; // 5 dishes => 4 intervals
          for (let k = 0; k <= dishSteps; k += 1) {
            const stopY = Math.max(
              0,
              Math.min(maxScroll, Math.round(startY + (internalSpan * k) / dishSteps))
            );
            pageStops.push({ id: 'spotlight', sub: k, y: stopY });
          }
        } else {
          const prevStop = pageStops[pageStops.length - 1];
          if (!prevStop || startY - prevStop.y > 40) {
            pageStops.push({ id, sub: 0, y: startY });
          }
          // If a desktop section is taller than 1 viewport (e.g. shorter laptop screen or zoomed browser),
          // add its clean bottom reading frame so the bottom of the section is never skipped or cut off
          if (height > stageH + 36) {
            const endStop = Math.max(
              0,
              Math.min(maxScroll, Math.round(startY + height - stageH))
            );
            if (endStop - startY > 32) {
              pageStops.push({ id, sub: 1, y: endStop });
            }
          }
        }
      }

      const lastStop = pageStops[pageStops.length - 1];
      if (!lastStop || maxScroll - lastStop.y > 90) {
        pageStops.push({ id: 'footer', sub: 0, y: maxScroll });
      }

      cachedMetrics = {
        navPages,
        stagePages,
        pageStops,
        stickyOffset,
        stageH,
        winH,
        isMobile,
        isTouchDevice,
        maxScroll,
      };
    };

    const isOverlayOrInputActive = (target) => {
      if (selectedDish || isTrayOpen || isStaffView) return true;
      if (
        document.body.style.overflow === 'hidden' ||
        document.documentElement.style.overflow === 'hidden'
      ) {
        return true;
      }
      if (target && typeof target.closest === 'function') {
        if (target.closest('[role="dialog"]')) return true;
        // Respect any inner scrollable container (e.g. menu rails, modals, textareas)
        let cur = target;
        while (cur && cur !== document.body && cur !== document.documentElement) {
          const style = window.getComputedStyle(cur);
          const oy = style.overflowY;
          if (
            (oy === 'auto' || oy === 'scroll') &&
            cur.scrollHeight > cur.clientHeight + 4
          ) {
            return true;
          }
          cur = cur.parentElement;
        }
      }
      return false;
    };

    const findNearestStopIndex = (sy, stops) => {
      if (stops.length === 0) return 0;
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < stops.length; i += 1) {
        const d = Math.abs(stops[i].y - sy);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      return bestIdx;
    };

    const jumpByPageStep = (dir) => {
      const { pageStops } = cachedMetrics;
      if (pageStops.length < 2) return;
      const sy = window.scrollY;
      const currIdx = findNearestStopIndex(sy, pageStops);
      const nextIdx = Math.max(0, Math.min(pageStops.length - 1, currIdx + dir));
      const currStop = pageStops[currIdx];
      const targetStop = pageStops[nextIdx];
      if (!targetStop) return;

      // If already at top/bottom boundary, do nothing
      if (nextIdx === currIdx && Math.abs(sy - targetStop.y) <= 3) return;

      const isSpotlightDishStep =
        currStop.id === 'spotlight' && targetStop.id === 'spotlight';
      const duration = isSpotlightDishStep ? 520 : 660;
      wheelLockUntil = Date.now() + duration + 160;
      window.dispatchEvent(
        new CustomEvent('piyo:nav-target', { detail: { id: targetStop.id } })
      );
      animateScrollTo(targetStop.y, duration, undefined, 'inOut', !isSpotlightDishStep);
    };

    const updateActiveFromCache = () => {
      activeRaf = 0;
      const {
        navPages,
        stagePages,
        stageH,
        winH,
        isMobile,
        isTouchDevice,
        maxScroll,
      } = cachedMetrics;
      const sy = window.scrollY;

      // 1. Subtle GPU-only vertical pine canopy drift across page-by-page scrolling (zero layout reads)
      const pineEl = pineParallaxRef.current;
      if (pineEl && !prefersReduced) {
        const ratio = Math.max(0, Math.min(1, sy / maxScroll));
        const shiftPx = (ratio * 52).toFixed(1);
        pineEl.style.transform = `translate3d(0, -${shiftPx}px, 0) scale(1.08)`;
      }

      // 2. Continuous 60/120fps GPU page-to-page depth & champagne-gold horizon seam transitions on desktop (keep touch/mobile sections 100% full-bright with zero blank-fade lag)
      if (!prefersReduced && !isTouchDevice && stagePages.length > 0) {
        const enterScaleMin = isTouchDevice ? 0.965 : isMobile ? 0.96 : 0.935;
        const enterTyMax = isTouchDevice ? 20 : isMobile ? 22 : 38;
        const enterOpMin = isTouchDevice ? 0.52 : isMobile ? 0.36 : 0.2;
        const exitScaleDrop = isTouchDevice ? 0.025 : isMobile ? 0.035 : 0.05;
        const exitTyMax = isTouchDevice ? 10 : isMobile ? 12 : 22;
        const exitOpDrop = isTouchDevice ? 0.3 : isMobile ? 0.42 : 0.56;

        for (let i = 0; i < stagePages.length; i += 1) {
          const p = stagePages[i];
          const { stageEl, seamEl } = p;
          const visibleStart = p.startY - winH;
          const visibleEnd = p.endY + 120;

          if (sy < visibleStart || sy > visibleEnd) {
            if (stageEl && p.id !== 'home') {
              stageEl.style.transform = `translate3d(0, ${enterTyMax}px, 0) scale3d(${enterScaleMin}, ${enterScaleMin}, 1)`;
              stageEl.style.opacity = String(enterOpMin);
            }
            if (seamEl) {
              seamEl.style.transform = 'scaleX(0.15)';
              seamEl.style.opacity = '0';
            }
            continue;
          }

          let scale = 1;
          let ty = 0;
          let op = 1;
          let seamP = 1;

          if (p.id !== 'home' && sy < p.startY) {
            const raw = Math.max(0, Math.min(1, (sy + winH - p.startY) / (stageH * 0.72)));
            const eased = 1 - Math.pow(1 - raw, 3);
            scale = enterScaleMin + (1 - enterScaleMin) * eased;
            ty = (1 - eased) * enterTyMax;
            op = enterOpMin + (1 - enterOpMin) * eased;
            seamP = eased;
          } else if (
            p.id !== 'visit' &&
            !(
              isTouchDevice &&
              (p.id === 'craft' || p.id === 'menu' || p.id === 'heritage' || p.id === 'reviews')
            )
          ) {
            const exitStart = Math.max(p.startY, p.endY - stageH * 0.52);
            if (sy > exitStart) {
              const raw = Math.max(0, Math.min(1, (sy - exitStart) / (stageH * 0.62)));
              const eased = raw * raw * (3 - 2 * raw);
              scale = 1 - exitScaleDrop * eased;
              ty = -exitTyMax * eased;
              op = 1 - exitOpDrop * eased;
              seamP = 1 - eased;
            }
          }

          if (stageEl) {
            if (scale > 0.999 && Math.abs(ty) < 0.2 && op > 0.995) {
              stageEl.style.transform = '';
              stageEl.style.opacity = '1';
            } else {
              stageEl.style.transform = `translate3d(0, ${ty.toFixed(1)}px, 0) scale3d(${scale.toFixed(4)}, ${scale.toFixed(4)}, 1)`;
              stageEl.style.opacity = op.toFixed(3);
            }
          }

          if (seamEl) {
            const sx = 0.15 + 0.85 * seamP;
            seamEl.style.transform = `scaleX(${sx.toFixed(3)})`;
            seamEl.style.opacity = (seamP * 0.9).toFixed(3);
          }
        }
      }

      if (navPages.length === 0) return;
      const probeY = sy + Math.max(80, stageH * 0.28);
      let current = 'home';
      for (let i = 0; i < navPages.length; i += 1) {
        if (navPages[i].startY <= probeY) {
          current = navPages[i].id;
        }
      }
      if (maxScroll > 0 && sy >= maxScroll - 24) {
        current = 'visit';
      }
      setActiveSection((prev) => (prev === current ? prev : current));
    };

    // Desktop single-gesture wheel page-turner: directly glides page-to-page so users never land halfway between pages
    const handleWheel = (e) => {
      if (prefersReduced || cachedMetrics.isTouchDevice) return;
      if (e.ctrlKey || e.metaKey) return; // Keep browser pinch-zoom intact
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; // Keep horizontal swipes intact
      if (isOverlayOrInputActive(e.target)) return;

      const absY = Math.abs(e.deltaY);
      if (absY < 4) return;

      // Prevent raw stepped mouse-wheel jump so the page glides directly to the next full page
      e.preventDefault();

      const now = Date.now();
      const dt = now - lastWheelTs;
      const isDecayingInertia = dt < 140 && absY <= lastWheelAbs + 2;
      lastWheelAbs = absY;
      lastWheelTs = now;

      if (glideRafRef.current || now < wheelLockUntil || isDecayingInertia) {
        return;
      }

      jumpByPageStep(e.deltaY > 0 ? 1 : -1);
    };

    const handleKeyDown = (e) => {
      if (prefersReduced || cachedMetrics.isTouchDevice) return;
      if (isOverlayOrInputActive(e.target)) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') return;
      if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        e.preventDefault();
        if (!glideRafRef.current && Date.now() >= wheelLockUntil) jumpByPageStep(1);
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        if (!glideRafRef.current && Date.now() >= wheelLockUntil) jumpByPageStep(-1);
      }
    };

    const handleScroll = () => {
      if (!activeRaf) {
        activeRaf = window.requestAnimationFrame(updateActiveFromCache);
      }
      // Desktop-only manual scrollbar settle (never interfere with native touch/mobile scroll momentum)
      if (!cachedMetrics.isTouchDevice && !prefersReduced && !glideRafRef.current && Date.now() >= wheelLockUntil) {
        if (scrollbarSettleTimer) window.clearTimeout(scrollbarSettleTimer);
        scrollbarSettleTimer = window.setTimeout(() => {
          if (glideRafRef.current || Date.now() < wheelLockUntil || isOverlayOrInputActive(null)) return;
          const { pageStops } = cachedMetrics;
          if (pageStops.length < 2) return;
          const sy = window.scrollY;
          const idx = findNearestStopIndex(sy, pageStops);
          const nearest = pageStops[idx];
          if (nearest && Math.abs(sy - nearest.y) > 8 && Math.abs(sy - nearest.y) < cachedMetrics.stageH * 0.65) {
            animateScrollTo(nearest.y, 380, undefined, 'out', nearest.id !== 'spotlight');
          }
        }, 220);
      }
    };

    const handleTouchStart = () => {
      if (glideRafRef.current) cancelActiveGlide();
    };

    const handleMetricsRefresh = () => {
      rebuildMetrics();
      updateActiveFromCache();
    };

    rebuildMetrics();
    updateActiveFromCache();

    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(handleMetricsRefresh)
        : null;
    ro?.observe(document.body);

    window.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleMetricsRefresh, { passive: true });
    window.addEventListener('load', handleMetricsRefresh);
    window.addEventListener('piyo:nav-settled', updateActiveFromCache);
    let fontsCancelled = false;
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (!fontsCancelled) handleMetricsRefresh();
      });
    }
    return () => {
      fontsCancelled = true;
      cancelActiveGlide();
      if (scrollbarSettleTimer) window.clearTimeout(scrollbarSettleTimer);
      if (activeRaf) window.cancelAnimationFrame(activeRaf);
      ro?.disconnect();
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleMetricsRefresh);
      window.removeEventListener('load', handleMetricsRefresh);
      window.removeEventListener('piyo:nav-settled', updateActiveFromCache);
    };
  }, [selectedDish, isTrayOpen, isStaffView]);

  const scrollToSection = (id) => {
    // Close any open modal/drawer/menu portal so navigation always reveals the destination cleanly
    setSelectedDish(null);
    setIsTrayOpen(false);
    window.dispatchEvent(new CustomEvent('piyo:close-menu-portals'));

    const targetId =
      !ORDERING_ENABLED && (id === 'book-table' || id === 'visit-info')
        ? 'visit'
        : id;
    const normalizedActive =
      targetId === 'book-table' || targetId === 'visit-info' || targetId === 'faq'
        ? 'visit'
        : targetId;
    setActiveSection(normalizedActive);

    const runGlide = () => {
      const el = document.getElementById(targetId);
      if (!el) return;

      const getTargetY = () => {
        const header = document.querySelector('header');
        const offset = header
          ? Math.floor(header.getBoundingClientRect().bottom)
          : 69;
        return Math.max(
          0,
          Math.round(el.getBoundingClientRect().top + window.scrollY - offset)
        );
      };

      const targetY = getTargetY();
      const distance = Math.abs(targetY - window.scrollY);
      // Snappy yet silky cubic glide: 380ms for neighbor, up to 560ms for full-page jump
      const durationMs = Math.round(
        Math.min(560, Math.max(380, 320 + distance * 0.05))
      );

      // Prime the destination section's entrance transition slightly before arrival so it blooms as you land
      window.setTimeout(() => {
        window.dispatchEvent(new CustomEvent('piyo:nav-target', { detail: { id } }));
      }, Math.round(durationMs * 0.45));

      animateScrollTo(targetY, durationMs, () => {
        // Re-verify flush alignment after sticky chrome or images settle
        window.setTimeout(() => {
          const settledY = getTargetY();
          if (Math.abs(settledY - window.scrollY) > 2) {
            window.scrollTo({ top: settledY, behavior: 'auto' });
            window.dispatchEvent(new CustomEvent('piyo:nav-settled'));
          }
        }, 60);
      });
    };

    // Wait one frame if a locked portal/overlay was just dismissed so body overflow unlocks first
    if (
      document.body.style.overflow === 'hidden' ||
      document.documentElement.style.overflow === 'hidden'
    ) {
      window.requestAnimationFrame(() => window.requestAnimationFrame(runGlide));
    } else {
      runGlide();
    }
  };

  // Always start cleanly at Home (#home, scrollY=0) on page refresh unless an explicit deep-link hash is present
  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    if (isStaffView) return undefined;
    const rawHash = window.location.hash.replace(/^#/, '').toLowerCase();
    const validHashes = new Set([
      'home',
      'history',
      'craft',
      'spotlight',
      'menu',
      'heritage',
      'reviews',
      'visit',
      'book-table',
      'visit-info',
      'faq',
    ]);
    if (!rawHash || !validHashes.has(rawHash)) {
      if (window.location.href.endsWith('#')) {
        window.history.replaceState(
          null,
          '',
          `${window.location.pathname}${window.location.search}`
        );
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
      setActiveSection('home');
      const raf = window.requestAnimationFrame(() => {
        window.scrollTo({ top: 0, behavior: 'auto' });
      });
      return () => window.cancelAnimationFrame(raf);
    }
    const t = window.setTimeout(() => {
      scrollToSection(rawHash);
    }, 120);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isStaffView]);

  const showToast = (msg) => {
    setToastText(msg);
    setTimeout(() => setToastText(''), 2400);
  };

  const addToTray = ({ dish, variantLabel, addons, unitPrice, quantity }) => {
    if (soldOutSet.has(dish.id)) {
      showToast(`Sorry, ${dish.name} is currently sold out today.`);
      return;
    }
    const addonKey = addons.map((a) => a.id).sort().join(',');
    const key = `${dish.id}::${variantLabel}::${addonKey}`;

    setTrayItems((prev) => {
      const existing = prev.find((item) => item.key === key);
      if (existing) {
        return prev.map((item) =>
          item.key === key
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }
      return [...prev, { key, dish, variantLabel, addons, unitPrice, quantity }];
    });

    showToast(`Added ${quantity}× ${dish.name} to your tray`);
    trackEvent('add_to_cart', {
      currency: 'PHP',
      value: unitPrice * quantity,
      item_id: dish.id,
      item_name: dish.name,
      item_category: dish.category,
      quantity,
    });
  };

  const quickAddDish = (dish) => {
    if (soldOutSet.has(dish.id)) {
      showToast(`Sorry, ${dish.name} is currently sold out today.`);
      return;
    }
    const defaultVariant = dish.variants?.[0]?.label || 'Standard';
    addToTray({
      dish,
      variantLabel: defaultVariant,
      addons: [],
      unitPrice: dish.price,
      quantity: 1,
    });
  };

  const updateTrayQty = (key, nextQty) => {
    if (nextQty <= 0) {
      setTrayItems((prev) => prev.filter((i) => i.key !== key));
      return;
    }
    setTrayItems((prev) =>
      prev.map((i) => (i.key === key ? { ...i, quantity: nextQty } : i))
    );
  };

  const removeTrayItem = (key) => {
    setTrayItems((prev) => prev.filter((i) => i.key !== key));
  };

  const trayCount = trayItems.reduce((sum, item) => sum + item.quantity, 0);
  const traySubtotal = trayItems.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );

  const exitStaffView = (targetSection = 'home') => {
    cancelActiveGlide();
    const basePath = getAppBasePath();
    const section = typeof targetSection === 'string' && targetSection ? targetSection : 'home';
    const nextUrl =
      section && section !== 'home'
        ? `${basePath}${window.location.search}#${section}`
        : `${basePath}${window.location.search}`;
    window.history.pushState(null, '', nextUrl);
    setIsKitchenView(false);
    setActiveSection(section);
    window.requestAnimationFrame(() => {
      if (section && section !== 'home') {
        window.setTimeout(() => {
          ScrollTrigger.refresh();
          scrollToSection(section);
        }, 90);
      } else {
        window.scrollTo({ top: 0, behavior: 'auto' });
        window.setTimeout(() => ScrollTrigger.refresh(), 100);
      }
    });
  };

  if (isKitchenView) {
    return (
      <div className="piyo-page-fade min-h-screen bg-[#08130B]">
        <Suspense
          fallback={
            <div className="flex min-h-screen items-center justify-center bg-[#08130B] text-sm font-semibold tracking-wider text-[#DFB96F]">
              Loading PIYO Kitchen…
            </div>
          }
        >
          <KitchenDashboard onExit={exitStaffView} />
        </Suspense>
      </div>
    );
  }

  if (isTabletOrFlip) {
    return (
      <main
        role="alert"
        data-device-gate="tablet-fold"
        className="relative flex min-h-dvh w-full flex-col items-center justify-center overflow-hidden bg-[#08130B] px-6 py-10 text-center text-[#FAF6EC]"
      >
        {/* Subtle Twilight Pine Atmospheric Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 68% 54% at 50% 42%, rgba(223,185,111,0.12) 0%, rgba(13,28,17,0.45) 52%, rgba(8,19,11,0.96) 100%)',
          }}
        />

        <div className="relative z-10 mx-auto flex w-full max-w-lg flex-col items-center rounded-3xl border border-[#DFB96F]/30 bg-gradient-to-b from-[#102115]/95 to-[#09150C]/98 px-7 py-10 shadow-[0_30px_80px_-24px_rgba(0,0,0,0.85)] backdrop-blur-md sm:px-10 sm:py-12">
          {/* Official PIYO Crest & Wordmark */}
          <div className="flex items-center gap-3">
            <img
              src="./logo.svg"
              alt="PIYO Est. 2025 Crest"
              className="h-12 w-12 shrink-0 rounded-full border border-[#C8A15A] bg-[#0D1C11] p-[2px]"
            />
            <div
              className="text-left"
              style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
            >
              <span className="block text-[1.65rem] font-semibold uppercase leading-none tracking-[0.085em] text-[#FAF6EC]">
                PIYO
              </span>
              <span className="mt-1 block text-[9px] font-normal uppercase tracking-[0.2em] text-[#DFB96F]/90">
                GRILL &amp; RESTO &middot; TAGAYTAY
              </span>
            </div>
          </div>

          {/* Mobile & Laptop Icon Pair */}
          <div className="mt-7 inline-flex items-center gap-3 rounded-full border border-[#DFB96F]/30 bg-[#08130B]/70 px-5 py-2.5 text-[#DFB96F]">
            <Smartphone className="h-5 w-5" aria-hidden="true" />
            <span className="h-4 w-px bg-[#DFB96F]/30" aria-hidden="true" />
            <Laptop className="h-5 w-5" aria-hidden="true" />
          </div>

          {/* Clear Unified Fraunces Notice */}
          <h1 className="mt-6 font-serif text-[1.75rem] font-semibold leading-[1.14] tracking-[-0.025em] text-[#FAF6EC] sm:text-[2.1rem]">
            For the best website view{' '}
            <span className="italic font-medium text-[#DFB96F]">
              &amp; experience
            </span>
          </h1>

          <p className="mt-3.5 max-w-[36ch] text-sm leading-relaxed text-[#D2DFD6] sm:text-[15px]">
            Please view this website on a{' '}
            <span className="font-semibold text-[#FAF6EC]">mobile phone</span> or{' '}
            <span className="font-semibold text-[#FAF6EC]">laptop</span>.
          </p>

          <div
            aria-hidden="true"
            className="mt-7 h-px w-20 bg-gradient-to-r from-transparent via-[#DFB96F]/45 to-transparent"
          />

          <p className="mt-5 text-[11.5px] leading-relaxed text-[#9BB0A3]">
            {RESTAURANT_INFO.shortAddress}
            <br />
            <span className="font-medium tabular-nums text-[#DFB96F]">
              {RESTAURANT_INFO.mobile}
            </span>{' '}
            &middot;{' '}
            <span className="font-medium text-[#DFB96F]">
              {RESTAURANT_INFO.email}
            </span>
          </p>
        </div>
      </main>
    );
  }

  const activeTrackedOrders = trackedOrders.filter(
    (o) => o.status !== 'completed' && o.status !== 'cancelled'
  );
  const headlineTrackedOrder =
    activeTrackedOrders.find((o) => o.status === 'ready') ||
    activeTrackedOrders[0] ||
    trackedOrders[0] ||
    null;

  return (
    <div className="relative min-h-screen bg-[#08130B]">
      {/* Global Tagaytay Twilight Pine Forest Backdrop — Single GPU-Composited Layer with Subtle Scroll Parallax */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#08130B]"
      >
        <div
          ref={pineParallaxRef}
          className="h-full w-full will-change-transform"
          style={{ transform: 'translate3d(0, 0px, 0) scale(1.08)' }}
        >
          <picture>
            <source srcSet="./images/piyo-pine-forest-bg.webp" type="image/webp" />
            <img
              src="./images/piyo-pine-forest-bg.jpg"
              alt=""
              decoding="async"
              className="h-full w-full object-cover object-center opacity-[0.72] brightness-[0.95] contrast-[1.06] saturate-[0.96]"
            />
          </picture>
        </div>
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 90% 70% at 50% 24%, rgba(8,18,10,0.10) 0%, rgba(8,18,10,0.48) 70%, rgba(5,12,6,0.78) 100%)',
          }}
        />
      </div>

      {/* Brief GPU Silk Veil Transition Overlay During Multi-Page Nav Jumps */}
      <div
        ref={navVeilRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[38] opacity-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 60% at 50% 45%, rgba(223,185,111,0.16) 0%, rgba(8,19,11,0.88) 72%)',
        }}
      />

      {/* Editorial Desktop Section Compass Rail (Right Edge) */}
      <SectionScrollRail
        activeSection={activeSection}
        onNavigate={scrollToSection}
      />

      <Navbar
        activeSection={activeSection}
        onNavigate={scrollToSection}
        trayCount={trayCount}
        onOpenTray={() => setIsTrayOpen(true)}
        openStatus={openStatus}
        activeOrderStatus={headlineTrackedOrder?.status || null}
        activeOrdersCount={activeTrackedOrders.length}
      />

      {/* Active Fixed Table QR Check-In Strip (dormant while ORDERING_ENABLED is false) */}
      {ORDERING_ENABLED && activeTable && (
        <div className="relative z-10 border-b border-[#DFB96F]/30 bg-[#08130B]/85 px-4 py-2 text-center text-xs text-[#FAF6EC] backdrop-blur-xs">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-2">
            <QrCode className="h-3.5 w-3.5 text-[#DFB96F]" />
            <span>
              Dine-In QR locked to <strong className="text-[#DFB96F]">Table #{activeTable}</strong> —
              fixed table number (cannot be edited).
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#DFB96F]/35 bg-[#DFB96F]/12 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#DFB96F]">
              <Lock className="h-2.5 w-2.5" />
              <span>Locked</span>
            </span>
          </div>
        </div>
      )}

      <main className="relative z-10">
        <HeroSection
          onExploreMenu={() => scrollToSection('menu')}
          onExploreStory={() => scrollToSection('history')}
          openStatus={openStatus}
          onSelectDishById={(id) =>
            setSelectedDish(
              MENU_ITEMS.find((item) => item.id === id) ||
                MENU_ITEMS[0] ||
                null
            )
          }
        />

        <HistorySection
          onExploreCraft={() => scrollToSection('craft')}
          onVisitPlace={() => scrollToSection('visit')}
        />

        <GrillPromiseSection
          onExploreGrill={() => scrollToSection('menu')}
          onInspectDish={() =>
            setSelectedDish(
              MENU_ITEMS.find((item) => item.id === 'bacolod-cansi') || null
            )
          }
        />

        <SignatureOrbitSection
          onSelectMenuDish={setSelectedDish}
          soldOutIds={ORDERING_ENABLED ? storeControls.soldOutDishIds : []}
        />

        <MenuSection onSelectDish={setSelectedDish} />

        <HeritageAndReviews
          onSelectDishById={(id) =>
            setSelectedDish(
              MENU_ITEMS.find((item) => item.id === id) || null
            )
          }
          onExploreMenu={() => scrollToSection('menu')}
          onReserveTable={() => scrollToSection('visit')}
        />

        {ORDERING_ENABLED && (
          <Suspense fallback={null}>
            <VisitAndReserveSection
              openStatus={openStatus}
              trayItems={trayItems}
              storeControls={storeControls}
            />
          </Suspense>
        )}

        <QuickAnswersFaq />
      </main>

      {/* Heritage Forest Green Footer — Location, Operating Hours, Google Maps/Waze, Inquiries & Socials */}
      <footer
        ref={footerRef}
        id={ORDERING_ENABLED ? undefined : 'visit'}
        className={`relative z-10 border-t border-[#DFB96F]/25 bg-gradient-to-b from-[#0A190F]/96 via-[#08140C]/98 to-[#061009] pt-11 text-[#FAF6EC] ${
          ORDERING_ENABLED && trayCount > 0 && !isTrayOpen
            ? 'pb-40 md:pb-24'
            : 'pb-32 md:pb-10'
        }`}
      >
        <div
          data-revealed={footerRevealed ? 'true' : 'false'}
          className="piyo-reveal mx-auto max-w-7xl px-5 sm:px-8 xl:px-14 2xl:px-8"
        >
          <div className="grid gap-8 md:grid-cols-12 md:gap-8 lg:gap-10">
            {/* Column 1: Brand Crest, Tagline & Social Channels */}
            <div className="flex flex-col justify-between gap-5 md:col-span-4">
              <div>
                <div className="flex items-center gap-3.5">
                  <img
                    src="./logo.svg"
                    alt="PIYO Grill & Restaurant"
                    className="h-12 w-12 shrink-0 rounded-full ring-1 ring-[#DFB96F]/50"
                  />
                  <div>
                    <p
                      className="text-lg font-semibold uppercase tracking-[0.085em] text-[#FAF6EC]"
                      style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
                    >
                      PIYO <span className="text-[0.82em] font-normal tracking-[0.08em] text-[#E9DFC9]">GRILL &amp; RESTAURANT</span>
                    </p>
                    <p className="text-xs text-[#C5D5CA]">
                      {RESTAURANT_INFO.tagline} · {RESTAURANT_INFO.established}
                    </p>
                  </div>
                </div>
                <p className="mt-3.5 max-w-[36ch] text-xs leading-relaxed text-[#A7BBB0]">
                  Authentic Negros batwan-soured Bacolod Cansi with complimentary dine-in
                  soup refills &amp; live outdoor charcoal sinugba in a smoke-free indoor hall.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={RESTAURANT_INFO.facebook}
                  target="_blank"
                  rel="me noopener noreferrer"
                  className="inline-flex h-[36px] items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[#DFB96F]/22 bg-white/[0.05] px-3.5 text-[11.5px] font-semibold text-[#FAF6EC] transition hover:border-[#DFB96F]/60 hover:bg-white/10"
                >
                  <Facebook className="h-3.5 w-3.5 shrink-0 text-[#DFB96F]" />
                  <span>Facebook</span>
                </a>
                <a
                  href={RESTAURANT_INFO.instagram}
                  target="_blank"
                  rel="me noopener noreferrer"
                  className="inline-flex h-[36px] items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[#DFB96F]/22 bg-white/[0.05] px-3.5 text-[11.5px] font-semibold text-[#FAF6EC] transition hover:border-[#DFB96F]/60 hover:bg-white/10"
                >
                  <Instagram className="h-3.5 w-3.5 shrink-0 text-[#DFB96F]" />
                  <span>Instagram</span>
                </a>
                <a
                  href={RESTAURANT_INFO.tiktok}
                  target="_blank"
                  rel="me noopener noreferrer"
                  className="inline-flex h-[36px] items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[#DFB96F]/22 bg-white/[0.05] px-3.5 text-[11.5px] font-semibold text-[#FAF6EC] transition hover:border-[#DFB96F]/60 hover:bg-white/10"
                >
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#DFB96F]" />
                  <span>TikTok</span>
                </a>
              </div>
            </div>

            {/* Column 2: Location, Operating Hours & Google Maps / Waze (Open Editorial — Zero Boxes) */}
            <div className="flex flex-col justify-between gap-4 md:col-span-4 md:border-l md:border-[#DFB96F]/14 md:pl-8">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.22em] text-[#DFB96F]">
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Location &amp; Hours</span>
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] ${
                      openStatus.isOpen ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        openStatus.isOpen ? 'bg-emerald-400' : 'bg-rose-400'
                      }`}
                    />
                    {openStatus.isOpen ? 'Open Now' : 'Closed Now'}
                  </span>
                </div>

                <p className="mt-2.5 text-xs leading-relaxed text-[#D8E5DC]">
                  {RESTAURANT_INFO.address}
                </p>

                <div className="mt-3 space-y-1.5 border-t border-[#FAF6EC]/10 pt-2.5 text-[11.5px]">
                  {RESTAURANT_INFO.hours.map((slot, idx) => {
                    const isTodayBlock =
                      (idx === 1 && openStatus.isWeekendBlock) ||
                      (idx === 0 && !openStatus.isWeekendBlock);
                    return (
                      <div
                        key={slot.days}
                        className="flex items-center justify-between gap-2"
                      >
                        <span
                          className={`inline-flex items-center gap-1.5 ${
                            isTodayBlock
                              ? 'font-semibold text-[#FAF6EC]'
                              : 'text-[#9AB0A2]'
                          }`}
                        >
                          <Clock className="h-3 w-3 shrink-0 text-[#DFB96F]/75" aria-hidden="true" />
                          <span>{slot.days}</span>
                        </span>
                        <span className="font-semibold tabular-nums text-[#F2E9D6]">
                          {slot.time}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-1">
                <a
                  href={RESTAURANT_INFO.googleMapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => trackEvent('click_directions', { provider: 'google_maps', location: 'footer' })}
                  className="group inline-flex items-center gap-1.5 text-xs font-semibold text-[#DFB96F] transition hover:text-[#F3D89A]"
                >
                  <Navigation className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="border-b border-[#DFB96F]/45 pb-0.5 transition group-hover:border-[#F3D89A]">
                    Google Maps
                  </span>
                </a>
                <a
                  href={RESTAURANT_INFO.wazeUrl}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => trackEvent('click_directions', { provider: 'waze', location: 'footer' })}
                  className="group inline-flex items-center gap-1.5 text-xs font-semibold text-[#E2ECE5] transition hover:text-[#DFB96F]"
                >
                  <Compass className="h-3.5 w-3.5 shrink-0 text-[#DFB96F]" aria-hidden="true" />
                  <span className="border-b border-[#FAF6EC]/25 pb-0.5 transition group-hover:border-[#DFB96F]">
                    Waze
                  </span>
                </a>
              </div>
            </div>

            {/* Column 3: Direct Contact Numbers & Email (Open Editorial — Zero Boxes) */}
            <div className="flex flex-col justify-between gap-4 md:col-span-4 md:border-l md:border-[#DFB96F]/14 md:pl-8">
              <div>
                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.22em] text-[#DFB96F]">
                  <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Contact &amp; Inquiries</span>
                </span>

                <div className="mt-3 divide-y divide-[#FAF6EC]/10">
                  <a
                    href={`tel:${RESTAURANT_INFO.mobileTel}`}
                    onClick={() => trackEvent('click_call', { line: 'mobile', location: 'footer' })}
                    className="group flex items-center justify-between gap-3 py-2.5 transition"
                  >
                    <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#95ACA0]">
                      Phone
                    </span>
                    <span className="inline-flex items-center gap-2 text-sm font-semibold tabular-nums text-[#FAF6EC] transition-colors group-hover:text-[#DFB96F]">
                      <span>{RESTAURANT_INFO.mobile}</span>
                      <Phone className="h-3.5 w-3.5 text-[#DFB96F]/80" aria-hidden="true" />
                    </span>
                  </a>

                  <a
                    href={`mailto:${RESTAURANT_INFO.email}`}
                    className="group flex items-center justify-between gap-3 py-2.5 transition"
                  >
                    <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#95ACA0]">
                      Email
                    </span>
                    <span className="inline-flex min-w-0 items-center gap-2 text-xs font-medium text-[#D8E5DC] transition-colors group-hover:text-[#DFB96F]">
                      <span className="truncate">{RESTAURANT_INFO.email}</span>
                      <Mail className="h-3.5 w-3.5 shrink-0 text-[#DFB96F]/80" aria-hidden="true" />
                    </span>
                  </a>
                </div>
              </div>

              <p className="text-[11px] leading-relaxed text-[#8FA597]">
                Walk-ins welcome daily · Call ahead for large group tables.
              </p>
            </div>
          </div>

          <div className="mt-8 border-t border-[#FAF6EC]/10 pt-5 text-center text-[11px] text-[#90A698] sm:text-left">
            <p>
              © 2025–2026 {RESTAURANT_INFO.name} · Km. 64 Tagaytay–Nasugbu Hwy, Cavite
            </p>
          </div>
        </div>
      </footer>

      {/* Lazy-Loaded Dish Detail Sheet/Modal */}
      {selectedDish && (
        <Suspense fallback={null}>
          <DishDetailModal
            dish={selectedDish}
            onClose={() => setSelectedDish(null)}
          />
        </Suspense>
      )}

      {/* Lazy-Loaded Order & Table Tray Drawer (dormant while ORDERING_ENABLED is false) */}
      {ORDERING_ENABLED && isTrayOpen && (
        <Suspense fallback={null}>
          <OrderTrayDrawer
            isOpen={isTrayOpen}
            onClose={() => setIsTrayOpen(false)}
            onBrowseMenu={() => scrollToSection('menu')}
            items={trayItems}
            onUpdateQty={updateTrayQty}
            onRemoveItem={removeTrayItem}
            onClear={() => setTrayItems([])}
            activeTable={activeTable}
            activeTableSig={activeTableSig}
            storeControls={storeControls}
            deliveryPrefs={deliveryPrefs}
            onUpdateDeliveryPrefs={updateDeliveryPrefs}
            trackedOrders={trackedOrders}
            onDismissTrackedOrder={(orderId) => {
              const nextIds = removeSavedCustomerOrderId(orderId);
              setTrackedOrderIds(nextIds);
              setTrackedOrders((prev) => prev.filter((o) => o.id !== orderId));
            }}
            onOrderCreated={(created) => {
              trackEvent('purchase', {
                transaction_id: created.id,
                currency: 'PHP',
                value: created.total || 0,
                order_type: created.orderType,
                items_count: created.items?.length || 0,
              });
              lastStatusMapRef.current[created.id] = created.status;
              const nextIds = addSavedCustomerOrderId(created.id);
              setTrackedOrderIds(nextIds);
              setTrackedOrders((prev) => [
                created,
                ...prev.filter((o) => o.id !== created.id),
              ]);
            }}
          />
        </Suspense>
      )}

      {/* Persistent Customer Live Order Status Pill (dormant while ORDERING_ENABLED is false) */}
      {ORDERING_ENABLED && headlineTrackedOrder && !isTrayOpen && (() => {
        const primary = headlineTrackedOrder;
        const statusInfo = getOrderStatusDisplay(primary);
        const orderNo = String(primary.orderNumber).padStart(4, '0');
        const isReady = primary.status === 'ready' || primary.status === 'completed';
        const isCancelled = primary.status === 'cancelled';
        const steps = getOrderSteps(primary.orderType);
        const extraCount = trackedOrders.length - 1;
        return (
          <div
            className={`pointer-events-none fixed bottom-[78px] left-4 right-4 z-[45] justify-start md:bottom-6 md:left-6 md:right-auto ${
              trayCount > 0 ? 'hidden md:flex' : 'flex'
            }`}
          >
            <div
              className={`pointer-events-auto flex w-full max-w-[350px] items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-[#FAF6EC] shadow-[0_20px_44px_-10px_rgba(0,0,0,0.65)] backdrop-blur-md transition ${
                isReady
                  ? 'border-emerald-400/70 bg-emerald-950/95 ring-2 ring-emerald-400/35'
                  : 'border-[#DFB96F]/45 bg-[#08130B]/95'
              }`}
            >
              <button
                type="button"
                onClick={() => setIsTrayOpen(true)}
                className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
              >
                <span
                  className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${
                    isReady
                      ? 'bg-emerald-400 text-emerald-950'
                      : isCancelled
                      ? 'bg-red-500/20 text-red-300'
                      : 'bg-[#DFB96F]/15 text-[#DFB96F]'
                  }`}
                >
                  {isReady ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <Bell className="h-4 w-4 animate-pulse" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[10px] font-bold uppercase tracking-[0.16em] text-[#DFB96F]">
                      Order #{orderNo} · {primary.orderType}
                      {extraCount > 0 ? ` (+${extraCount})` : ''}
                    </span>
                  </div>
                  <p className="truncate text-xs font-bold text-[#FAF6EC]">
                    {statusInfo.customerLabel}
                  </p>
                  {!isCancelled && (
                    <div className="mt-1.5 grid grid-cols-4 gap-1">
                      {steps.map((step, idx) => (
                        <span
                          key={step.key}
                          className={`h-1 rounded-full ${
                            statusInfo.stepIndex >= idx
                              ? isReady
                                ? 'bg-emerald-400'
                                : 'bg-[#DFB96F]'
                              : 'bg-white/15'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  saveCustomerOrderId(null);
                  setTrackedOrderIds([]);
                  setTrackedOrders([]);
                }}
                className="rounded-full p-1 text-[#9BB0A1] transition hover:bg-white/10 hover:text-white"
                aria-label="Dismiss all order trackers"
                title="Dismiss all order trackers"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        );
      })()}

      {/* Floating Cart Pill (dormant while ORDERING_ENABLED is false) */}
      {ORDERING_ENABLED && trayCount > 0 && !isTrayOpen && (
        <div className="pointer-events-none fixed inset-x-0 bottom-[78px] z-[45] flex justify-center px-4 md:inset-x-auto md:bottom-6 md:right-6 md:justify-end md:px-0">
          <button
            type="button"
            onClick={() => setIsTrayOpen(true)}
            aria-label={`View your cart (${trayCount} items, ${formatPeso(traySubtotal)})`}
            className="pointer-events-auto flex w-full max-w-sm items-center justify-between gap-4 rounded-full border border-[#0D1C11]/25 bg-[#DFB96F] px-3.5 py-2.5 text-sm font-bold text-[#08130B] shadow-[0_18px_36px_-8px_rgba(8,19,11,0.55)] transition hover:bg-[#E7C88B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D1C11] active:scale-[0.99] md:w-auto md:min-w-[258px]"
          >
            <span className="inline-flex items-center gap-2.5">
              <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-[#08130B] px-2 text-xs font-bold text-[#DFB96F]">
                {trayCount}
              </span>
              <span>View Cart</span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-serif text-lg font-bold">
              {formatPeso(traySubtotal)}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </button>
        </div>
      )}

      {/* Floating Add-to-Tray Toast */}
      {toastText && (
        <div className="pointer-events-none fixed inset-x-0 bottom-[138px] z-[52] flex justify-center px-4 md:bottom-[84px]">
          <div className="piyo-toast-in rounded-full bg-[#0D1C11] px-4 py-2 text-xs font-semibold text-[#FAF6EC] shadow-lg ring-1 ring-[#D8B36A]/50">
            {toastText}
          </div>
        </div>
      )}
    </div>
  );
}
