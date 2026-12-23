import React, { useEffect, useRef } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  Home,
  BookOpen,
  UtensilsCrossed,
  MapPin,
  Phone,
} from 'lucide-react';
import { RESTAURANT_INFO } from '../data/menuData';

const NAV_LINKS = [
  { id: 'home', label: 'Home' },
  { id: 'history', label: 'Our Story' },
  { id: 'menu', label: 'Menu' },
  { id: 'heritage', label: 'Heritage' },
  { id: 'reviews', label: 'Reviews' },
  { id: 'visit', label: 'Visit' },
];

export function Navbar({
  activeSection,
  onNavigate,
  trayCount,
  onOpenTray,
  openStatus,
  activeOrderStatus = null,
  activeOrdersCount = 0,
}) {
  const headerRef = useRef(null);
  const bottomNavRef = useRef(null);
  const progressBarRef = useRef(null);

  // Zero-layout-reflow GPU scroll progress hairline across the bottom edge of the header
  useEffect(() => {
    let rafId = 0;
    let cachedMaxScroll = Math.max(
      1,
      document.documentElement.scrollHeight - window.innerHeight
    );

    const syncMaxScroll = () => {
      cachedMaxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      schedule();
    };

    const paintProgress = () => {
      rafId = 0;
      const bar = progressBarRef.current;
      if (!bar) return;
      const ratio = Math.max(0, Math.min(1, window.scrollY / cachedMaxScroll));
      bar.style.transform = `scaleX(${ratio.toFixed(4)})`;
    };
    const schedule = () => {
      if (!rafId) rafId = window.requestAnimationFrame(paintProgress);
    };

    syncMaxScroll();
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(syncMaxScroll)
        : null;
    ro?.observe(document.body);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', syncMaxScroll, { passive: true });
    window.addEventListener('load', syncMaxScroll);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', syncMaxScroll);
      window.removeEventListener('load', syncMaxScroll);
    };
  }, []);

  useEffect(() => {
    const headerEl = headerRef.current;
    const bottomEl = bottomNavRef.current;
    if (!headerEl) return;
    let refreshTimer = null;

    let lastNavH = 0;
    let lastBottomH = -1;
    let lastWidth = window.innerWidth;

    const syncChromeMetrics = () => {
      const navH = Math.floor(headerEl.getBoundingClientRect().height);
      const bottomH = bottomEl
        ? Math.ceil(bottomEl.getBoundingClientRect().height)
        : 0;
      const width = window.innerWidth;
      const root = document.documentElement;
      const hasSvh =
        typeof CSS !== 'undefined' &&
        typeof CSS.supports === 'function' &&
        CSS.supports('height', '100svh');
      const hasDvh =
        typeof CSS !== 'undefined' &&
        typeof CSS.supports === 'function' &&
        CSS.supports('height', '100dvh');
      const fullH = hasSvh ? '100svh' : `${window.innerHeight}px`;
      const dynamicH = hasDvh ? '100dvh' : fullH;
      const safeNav = navH > 0 ? navH : 69;

      if (navH > 0) {
        root.style.setProperty('--nav-h', `${navH}px`);
      }
      root.style.setProperty('--bottom-nav-h', `${bottomH}px`);
      root.style.setProperty(
        '--stage-h',
        `calc(${fullH} - ${safeNav}px - ${bottomH}px)`
      );
      root.style.setProperty(
        '--page-stage-h',
        `calc(${dynamicH} - ${safeNav}px - ${bottomH}px)`
      );

      // Only refresh ScrollTrigger when layout width or chrome bar heights actually change
      // (avoids iOS Safari toolbar collapse/expand triggering mid-scroll jumps!)
      if (navH !== lastNavH || bottomH !== lastBottomH || Math.abs(width - lastWidth) > 2) {
        lastNavH = navH;
        lastBottomH = bottomH;
        lastWidth = width;
        if (refreshTimer) window.clearTimeout(refreshTimer);
        refreshTimer = window.setTimeout(() => {
          ScrollTrigger.refresh();
        }, 80);
      }
    };

    const schedulePostLoadRefresh = () => {
      if (refreshTimer) window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => {
        syncChromeMetrics();
        ScrollTrigger.refresh();
      }, 140);
    };

    syncChromeMetrics();
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(syncChromeMetrics)
        : null;
    if (ro) {
      ro.observe(headerEl);
      if (bottomEl) ro.observe(bottomEl);
    }
    window.addEventListener('resize', syncChromeMetrics);
    window.addEventListener('orientationchange', schedulePostLoadRefresh);
    window.addEventListener('load', schedulePostLoadRefresh);
    let fontsCancelled = false;
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (!fontsCancelled) schedulePostLoadRefresh();
      });
    }
    return () => {
      fontsCancelled = true;
      if (refreshTimer) window.clearTimeout(refreshTimer);
      ro?.disconnect();
      window.removeEventListener('resize', syncChromeMetrics);
      window.removeEventListener('orientationchange', schedulePostLoadRefresh);
      window.removeEventListener('load', schedulePostLoadRefresh);
    };
  }, []);

  return (
    <>
      {/* Top Header (Seamless Editorial Desktop Nav + Mobile App Header) */}
      <header
        ref={headerRef}
        className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#08130B]/92 pt-[env(safe-area-inset-top)] text-[#FAF6EC] backdrop-blur-md"
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3 sm:px-8 md:py-3.5">
          {/* Editorial Serif Brand Crest & Wordmark */}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            aria-label="PIYO Grill & Restaurant Home"
            className="group flex shrink-0 items-center gap-2.5 rounded-md px-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB96F]"
          >
            <img
              src="./logo.svg"
              alt="PIYO Est. 2025 Crest"
              className="h-10 w-10 shrink-0 rounded-full border border-[#C8A15A] bg-[#0D1C11] p-[1.5px] transition-transform duration-300 group-hover:scale-105"
            />
            <div style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>
              <span className="block whitespace-nowrap text-[1.45rem] font-semibold uppercase leading-none tracking-[0.085em] text-[#FAF6EC] sm:text-[1.6rem]">
                PIYO
              </span>
              <span className="mt-1 block whitespace-nowrap text-[8.5px] font-normal uppercase tracking-[0.18em] text-[#DFB96F]/90 sm:text-[9.5px] sm:tracking-[0.2em]">
                GRILL &amp; RESTO
              </span>
            </div>
          </button>

          {/* Desktop Centered Navigation Links with Smoothly Animated Active Gold Underline */}
          <nav
            className="hidden items-center gap-7 md:flex lg:gap-8"
            aria-label="Main navigation"
          >
            {NAV_LINKS.map((link) => {
              const isActive =
                activeSection === link.id ||
                (link.id === 'history' && activeSection === 'craft') ||
                (link.id === 'menu' && activeSection === 'spotlight') ||
                (link.id === 'visit' &&
                  (activeSection === 'book-table' || activeSection === 'visit-info'));
              return (
                <button
                  key={link.id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => onNavigate(link.id)}
                  className={`relative shrink-0 whitespace-nowrap rounded py-1.5 text-[13px] font-medium tracking-wide transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB96F] ${
                    isActive
                      ? 'text-[#DFB96F]'
                      : 'text-[#D0DCD4] hover:text-[#FAF6EC]'
                  }`}
                >
                  {link.label}
                  <span
                    aria-hidden="true"
                    className={`absolute inset-x-0 -bottom-0.5 h-[1.5px] origin-center rounded-full bg-[#DFB96F] transition-[transform,opacity] duration-300 ease-out ${
                      isActive ? 'scale-x-100 opacity-100' : 'scale-x-0 opacity-0'
                    }`}
                  />
                </button>
              );
            })}
          </nav>

          {/* Right Action Cluster — Clean Call Icon on Mobile, Visit CTA on Desktop */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            {/* Quick Call Icon on Mobile */}
            <a
              href={`tel:${RESTAURANT_INFO.mobileTel}`}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/[0.05] text-[#FAF6EC] transition hover:border-[#DFB96F]/50 hover:bg-white/10 md:hidden"
              aria-label="Call PIYO Grill"
              title="Call PIYO Grill"
            >
              <Phone className="h-4 w-4 text-[#DFB96F]" />
            </a>

            {/* PIYO Warm Gold Visit Us CTA (Desktop & Tablet) */}
            <button
              type="button"
              onClick={() => onNavigate('visit')}
              className="hidden min-h-[38px] shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-[#DFB96F] px-4 py-2 text-xs font-bold tracking-wide text-[#08130B] shadow-sm transition hover:bg-[#E8C988] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAF6EC] md:inline-flex"
            >
              <span>Visit Us</span>
              <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Slim Live Status Sub-bar on Mobile */}
        <div className="flex items-center justify-between border-t border-white/[0.06] bg-[#050E08]/85 px-5 py-1 text-[11px] text-[#B8C7BD] md:hidden">
          <span className="inline-flex items-center gap-1.5 truncate">
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                openStatus.isOpen ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
            />
            {openStatus.statusText}
          </span>
          <span className="shrink-0 font-medium text-[#DFB96F]">
            Km. 64 · Tagaytay
          </span>
        </div>

        {/* Hairline Champagne-Gold Page Scroll Progress Indicator (GPU scaleX, works on both mobile & web) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] overflow-hidden bg-transparent"
        >
          <div
            ref={progressBarRef}
            className="h-full w-full origin-left bg-gradient-to-r from-[#C29645] via-[#DFB96F] to-[#F5E1B0]"
            style={{ transform: 'scaleX(0)', willChange: 'transform' }}
          />
        </div>
      </header>

      {/* Native-Style Mobile Bottom Navigation Bar */}
      <nav
        ref={bottomNavRef}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#0D1C11]/15 bg-[#FAF6EC]/95 backdrop-blur-lg shadow-[0_-4px_20px_rgba(13,28,17,0.1)] md:hidden pb-safe"
        aria-label="Mobile bottom navigation"
      >
        <div className="mx-auto grid max-w-md grid-cols-4 px-2 pt-1.5">
          {[
            { id: 'home', label: 'Home', icon: Home },
            { id: 'history', label: 'Story', icon: BookOpen },
            { id: 'menu', label: 'Menu', icon: UtensilsCrossed },
            { id: 'visit', label: 'Visit', icon: MapPin },
          ].map((item) => {
            const Icon = item.icon;
            const isActive =
              activeSection === item.id ||
              (item.id === 'history' &&
                (activeSection === 'craft' ||
                  activeSection === 'heritage' ||
                  activeSection === 'reviews')) ||
              (item.id === 'menu' && activeSection === 'spotlight') ||
              (item.id === 'visit' &&
                (activeSection === 'book-table' ||
                  activeSection === 'visit-info' ||
                  activeSection === 'faq'));

            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                aria-label={item.label}
                onClick={() => onNavigate(item.id)}
                className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[11px] font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D1C11] ${
                  isActive
                    ? 'text-[#0D1C11]'
                    : 'text-[#4B584E] hover:text-[#0D1C11]'
                }`}
              >
                <span
                  className={`relative flex h-7 w-11 items-center justify-center rounded-full transition-colors ${
                    isActive ? 'bg-[#0D1C11] text-[#FAF6EC]' : 'bg-transparent'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
