// Privacy-first analytics loader for PIYO Grill & Restaurant Tagaytay.
// Supports both Cloudflare Web Analytics (cookieless, Core Web Vitals) and
// Google Analytics 4 (non-personalized, anonymized IP, ad signals disabled).
// Automatically disabled inside internal staff routes (/kitchen/) and on localhost.

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

const CF_TOKEN_PATTERN = /^[a-f0-9]{16,64}$/i;
const GA4_ID_PATTERN = /^G-[A-Z0-9]{6,16}$/i;

let initialized = false;
let gaActive = false;

function isLocalHostname(): boolean {
  if (typeof window === 'undefined') return true;
  const host = window.location.hostname.toLowerCase();
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host.startsWith('192.168.') ||
    host.startsWith('10.') ||
    host.endsWith('.local')
  );
}

function isStaffRoute(): boolean {
  if (typeof window === 'undefined') return true;
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  return (
    path.endsWith('/kitchen') ||
    path.endsWith('/kitchen/') ||
    hash === '#kitchen' ||
    hash.startsWith('#kitchen/')
  );
}

function injectCloudflareAnalytics(token: string): void {
  if (typeof document === 'undefined') return;
  if (document.querySelector('script[data-piyo-cf-analytics]')) return;
  const script = document.createElement('script');
  script.defer = true;
  script.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  script.setAttribute(
    'data-cf-beacon',
    JSON.stringify({ token, spa: true })
  );
  script.setAttribute('data-piyo-cf-analytics', 'true');
  document.head.appendChild(script);
}

function injectGoogleAnalytics(measurementId: string): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  if (document.querySelector('script[data-piyo-ga4]')) return;

  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag(...args: unknown[]) {
    window.dataLayer?.push(args);
  };

  window.gtag('js', new Date());
  window.gtag('config', measurementId, {
    anonymize_ip: true,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    send_page_view: true,
  });

  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
  script.setAttribute('data-piyo-ga4', 'true');
  document.head.appendChild(script);
  gaActive = true;
}

export function initAnalytics(): {
  cloudflare: boolean;
  ga4: boolean;
} {
  if (initialized || typeof window === 'undefined') {
    return { cloudflare: false, ga4: gaActive };
  }
  if (isStaffRoute()) {
    return { cloudflare: false, ga4: false };
  }

  // Never pollute production analytics dashboards from localhost/LAN previews
  // unless VITE_ANALYTICS_DEBUG=true is explicitly set during testing.
  const allowLocal = import.meta.env.VITE_ANALYTICS_DEBUG === 'true';
  if (isLocalHostname() && !allowLocal) {
    initialized = true;
    return { cloudflare: false, ga4: false };
  }

  const cfToken = String(import.meta.env.VITE_CF_ANALYTICS_TOKEN || '').trim();
  const gaId = String(import.meta.env.VITE_GA_MEASUREMENT_ID || '').trim();

  let cloudflare = false;
  let ga4 = false;

  if (CF_TOKEN_PATTERN.test(cfToken)) {
    injectCloudflareAnalytics(cfToken);
    cloudflare = true;
  }

  if (GA4_ID_PATTERN.test(gaId)) {
    injectGoogleAnalytics(gaId);
    ga4 = true;
  }

  initialized = true;
  return { cloudflare, ga4 };
}

export function trackEvent(
  eventName: string,
  params?: Record<string, string | number | boolean | undefined>
): void {
  if (!gaActive || typeof window === 'undefined' || typeof window.gtag !== 'function') {
    return;
  }
  if (isStaffRoute()) return;
  try {
    const cleanParams: Record<string, string | number | boolean> = {};
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined) cleanParams[k] = v;
      }
    }
    window.gtag('event', eventName, cleanParams);
  } catch {
    // Analytics must never interrupt guest ordering or booking flows
  }
}
