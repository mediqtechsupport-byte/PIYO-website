import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Search,
  X,
  Plus,
  Minus,
  Sparkles,
  ShoppingBag,
  SlidersHorizontal,
  Check,
  Tag,
  Info,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
} from 'lucide-react';
import {
  MENU_CATEGORIES,
  MENU_ITEMS,
  QUICK_FILTERS,
  RESTAURANT_INFO,
} from '../data/menuData';
import { formatPeso } from '../utils/hours';
import { RestaurantMenuBoard } from './RestaurantMenuModal';
import {
  ONLINE_PROMOS,
  calculateOrderTotals,
} from '@/services/orderService';

const TOP_CATEGORY_TABS = [
  { id: 'soups', label: 'Soups' },
  { id: 'grill', label: 'Sinugba & Specials' },
  { id: 'pasta-pizza', label: 'Pasta & Pizza' },
  { id: 'appetizers', label: 'Appetizers' },
  { id: 'desserts', label: 'Desserts' },
  { id: 'drinks', label: 'Drinks' },
  { id: 'coffee', label: 'Coffee' },
  { id: 'sides', label: 'Sides' },
  { id: 'all', label: `All (${MENU_ITEMS.length})` },
];

const ADDON_IMAGES = {
  'garlic-rice': './images/dish-garlic-rice.jpg',
  'plain-rice': './images/dish-plain-rice.jpg',
  'extra-marrow': './images/ing-marrow-3d.jpg',
  atchara: './images/dish-atchara.jpg',
  'calamansi-patis': './images/ing-calamansi-3d.jpg',
  'calamansi-chili': './images/ing-calamansi-3d.jpg',
  'chili-oil': './images/ing-chili-3d.jpg',
  'garlic-bread': './images/ing-garlic-3d.jpg',
  'mashed-potato': './images/dish-mashed-atchara.jpg',
  'extra-egg': './images/dish-bangus-silog.jpg',
};

const UNIVERSAL_ADDONS = [
  { id: 'garlic-rice', label: 'Garlic Rice', price: 86 },
  { id: 'plain-rice', label: 'Plain Rice', price: 63 },
  { id: 'atchara', label: 'Atchara', price: 33 },
];

const SIDE_SELF_ADDON_MAP = {
  'garlic-rice-side': 'garlic-rice',
  'plain-rice-side': 'plain-rice',
  'atchara-side': 'atchara',
};

function getAddonImage(addonId) {
  return ADDON_IMAGES[addonId] || './images/ing-calamansi-3d.jpg';
}

function getCustomizeCutoutSrc(imagePath) {
  if (!imagePath) return '';
  const match = imagePath.match(/^\.\/images\/([^/]+)\.(?:jpg|jpeg|png|webp)$/i);
  if (!match) return imagePath;
  return `./images/cutouts/${match[1]}.webp?v=6`;
}

function getShortAddonLabel(label) {
  return label
    .replace(/^Add\s+/i, '')
    .replace(/^Extra\s+/i, 'Extra ')
    .replace(/^Side\s+/i, '')
    .replace(/^Platter of\s+/i, '')
    .replace(/\s*\([^)]*\)/g, '')
    .trim();
}

function getDishBuildOptions(dish) {
  const existing = (dish?.addons || []).map((a) => ({
    ...a,
    shortLabel: getShortAddonLabel(a.label),
  }));
  const seen = new Set(existing.map((a) => a.id));
  const selfAddonId = SIDE_SELF_ADDON_MAP[dish?.id];
  if (selfAddonId) seen.add(selfAddonId);
  const merged = [...existing];
  for (const fallback of UNIVERSAL_ADDONS) {
    if (merged.length >= 3) break;
    if (!seen.has(fallback.id)) {
      merged.push({ ...fallback, shortLabel: fallback.label });
      seen.add(fallback.id);
    }
  }
  return merged.slice(0, 3);
}

function getRecommendedPairings(dish, buildAddons = []) {
  const byCategory = {
    soups: ['bacolod-chicken-inasal', 'mango-dragon-swirl', 'cheesy-beef-lumpia'],
    grill: ['bacolod-cansi', 'guyabano-breeze', 'cheesy-beef-lumpia'],
    'pasta-pizza': ['piyo-savory-wings', 'avocado-chill', 'cheesy-beef-lumpia'],
    appetizers: ['bacolod-chicken-inasal', 'cucumber-lemonade', 'bacolod-cansi'],
    desserts: ['coffee-spanish-latte', 'coffee-americano', 'mango-dragon-swirl'],
    drinks: ['bacolod-cansi', 'bacolod-chicken-inasal', 'cheesy-beef-lumpia'],
    coffee: ['biscoff-cheesecake', 'triple-chocolate-cheesecake', 'truffle-mushroom-pasta'],
    sides: ['bacolod-cansi', 'bacolod-chicken-inasal', 'mango-dragon-swirl'],
  };

  // Never duplicate items already offered in "Pair With Your Dish"
  const excludedAddonIds = new Set(buildAddons.map((a) => a.id));
  const excludedNames = new Set(
    buildAddons.map((a) => (a.shortLabel || a.label || '').trim().toLowerCase())
  );
  const isAlreadyInAddons = (item) => {
    if (!item) return true;
    const mappedAddon = SIDE_SELF_ADDON_MAP[item.id];
    if (mappedAddon && excludedAddonIds.has(mappedAddon)) return true;
    if (excludedAddonIds.has(item.id)) return true;
    if (excludedNames.has(item.name.trim().toLowerCase())) return true;
    return false;
  };

  const preferredIds = byCategory[dish?.category] || [
    'bacolod-chicken-inasal',
    'mango-dragon-swirl',
    'cheesy-beef-lumpia',
  ];
  const picks = preferredIds
    .map((id) => MENU_ITEMS.find((m) => m.id === id))
    .filter((m) => m && m.id !== dish?.id && !isAlreadyInAddons(m));

  for (const candidate of MENU_ITEMS) {
    if (picks.length >= 2) break;
    if (
      candidate.id !== dish?.id &&
      !isAlreadyInAddons(candidate) &&
      !picks.some((p) => p.id === candidate.id)
    ) {
      picks.push(candidate);
    }
  }
  return picks.slice(0, 2);
}

function ScrollableEditorialRail({
  children,
  fadeFrom = '#FAF5EA',
  activeKey,
  className = '',
}) {
  const scrollerRef = useRef(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const syncScrollState = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return undefined;
    syncScrollState();
    const ro = new ResizeObserver(syncScrollState);
    ro.observe(el);
    return () => ro.disconnect();
  }, [syncScrollState, activeKey, children]);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const activeEl = el.querySelector('[data-active="true"]');
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({
        behavior: 'smooth',
        inline: 'nearest',
        block: 'nearest',
      });
    }
    const timer = window.setTimeout(syncScrollState, 260);
    return () => window.clearTimeout(timer);
  }, [activeKey, syncScrollState]);

  const nudge = (dir) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 180, behavior: 'smooth' });
  };

  return (
    <div className={`relative min-w-0 flex-1 ${className}`}>
      <div
        ref={scrollerRef}
        onScroll={syncScrollState}
        onWheel={(e) => {
          const el = e.currentTarget;
          if (el.scrollWidth <= el.clientWidth) return;
          if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
            el.scrollLeft += e.deltaY;
          }
        }}
        className={`overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
          canLeft ? 'pl-7' : ''
        } ${canRight ? 'pr-7' : ''}`}
      >
        {children}
      </div>

      {canLeft && (
        <div
          className="pointer-events-none absolute inset-y-0 left-0 flex items-center pr-3"
          style={{
            background: `linear-gradient(to right, ${fadeFrom} 58%, transparent 100%)`,
          }}
        >
          <button
            type="button"
            onClick={() => nudge(-1)}
            aria-label="Scroll left"
            className="pointer-events-auto flex h-5 w-5 items-center justify-center rounded-full border border-[#0D1C11]/15 bg-[#FFFDF8]/90 text-[#3F5246] shadow-xs transition hover:border-[#9D752E] hover:text-[#0D1C11]"
          >
            <ChevronLeft className="h-3 w-3" aria-hidden="true" />
          </button>
        </div>
      )}

      {canRight && (
        <div
          className="pointer-events-none absolute inset-y-0 right-0 flex items-center pl-3"
          style={{
            background: `linear-gradient(to left, ${fadeFrom} 58%, transparent 100%)`,
          }}
        >
          <button
            type="button"
            onClick={() => nudge(1)}
            aria-label="Scroll right"
            className="pointer-events-auto flex h-5 w-5 items-center justify-center rounded-full border border-[#0D1C11]/15 bg-[#FFFDF8]/90 text-[#3F5246] shadow-xs transition hover:border-[#9D752E] hover:text-[#0D1C11]"
          >
            <ChevronRight className="h-3 w-3" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

export function MenuSection({
  onSelectDish,
  onQuickAdd,
  onAddToTray,
  onOpenTray,
  trayItems = [],
  onUpdateTrayQty,
  deliveryPrefs,
  onUpdateDeliveryPrefs,
  soldOutIds = [],
}) {
  const soldOutSet = useMemo(() => new Set(soldOutIds), [soldOutIds]);
  const [activeCategory, setActiveCategory] = useState('soups');
  const [activeFilter, setActiveFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchInput, setShowSearchInput] = useState(false);
  const [showFilterRow, setShowFilterRow] = useState(false);
  const [menuView, setMenuView] = useState('board'); // 'board' = Filipino Menu landing view, 'customize' = locked full-screen Dish Customizer
  const [boardCategory, setBoardCategory] = useState('bestsellers');

  const isScrollLocked = menuView === 'customize' || boardCategory !== 'bestsellers';

  // Close full-screen menu portals whenever top-level site navigation is triggered
  useEffect(() => {
    const closePortals = () => {
      setMenuView('board');
      setBoardCategory('bestsellers');
    };
    window.addEventListener('piyo:close-menu-portals', closePortals);
    return () => window.removeEventListener('piyo:close-menu-portals', closePortals);
  }, []);

  // Allow Escape key to exit the full-screen Dish Customizer cleanly (only when no drawer/modal sits above it)
  useEffect(() => {
    if (menuView !== 'customize') return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      if (
        document.querySelector(
          '[role="dialog"][aria-label="Order and table tray"], [role="dialog"][aria-label="Order receipt printer"], [role="dialog"][aria-label$=" details"]'
        )
      ) {
        return;
      }
      setMenuView('board');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuView]);

  // Lock background page scrolling & navigation while customizing an order OR browsing a specific menu category
  useEffect(() => {
    if (!isScrollLocked) return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, [isScrollLocked]);

  const [featuredDishId, setFeaturedDishId] = useState('bacolod-cansi');
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [selectedAddonIds, setSelectedAddonIds] = useState(['garlic-rice']);
  const [quantity, setQuantity] = useState(1);
  const [showOrderLedger, setShowOrderLedger] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const [quickAddedId, setQuickAddedId] = useState('');

  const [localPromoCode, setLocalPromoCode] = useState('');
  const [promoInput, setPromoInput] = useState('');
  const [promoError, setPromoError] = useState('');
  const appliedPromoCode = deliveryPrefs?.promoCode ?? localPromoCode;
  const setAppliedPromoCode = (code) => {
    setLocalPromoCode(code);
    onUpdateDeliveryPrefs?.({ promoCode: code });
  };

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return MENU_ITEMS.filter((item) => {
      const matchesCat =
        activeCategory === 'all' || item.category === activeCategory;
      const matchesTag =
        activeFilter === 'all' || item.tags.includes(activeFilter);
      const matchesSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.shortDesc.toLowerCase().includes(q) ||
        item.fullDesc.toLowerCase().includes(q) ||
        (item.ingredients &&
          item.ingredients.some((ing) => ing.toLowerCase().includes(q))) ||
        (item.badge && item.badge.toLowerCase().includes(q));
      return matchesCat && matchesTag && matchesSearch;
    });
  }, [activeCategory, activeFilter, searchQuery]);

  useEffect(() => {
    if (filteredItems.length === 0) return;
    if (!filteredItems.some((item) => item.id === featuredDishId)) {
      setFeaturedDishId(filteredItems[0].id);
    }
  }, [filteredItems, featuredDishId]);

  const featuredDish = useMemo(
    () =>
      filteredItems.find((item) => item.id === featuredDishId) ||
      filteredItems[0] ||
      MENU_ITEMS[0],
    [filteredItems, featuredDishId]
  );

  useEffect(() => {
    setSelectedVariantIdx(0);
    const shouldAutoSelectAddon =
      featuredDish?.addons && featuredDish.addons.length > 0;
    const defaultAddons = getDishBuildOptions(featuredDish);
    setSelectedAddonIds(
      shouldAutoSelectAddon && defaultAddons[0] ? [defaultAddons[0].id] : []
    );
    setQuantity(1);
  }, [featuredDish?.id]);

  const variants = featuredDish?.variants?.length
    ? featuredDish.variants
    : [{ label: featuredDish?.serving || 'Standard', priceDelta: 0 }];
  const activeVariant = variants[selectedVariantIdx] || variants[0];
  const buildAddons = useMemo(
    () => getDishBuildOptions(featuredDish),
    [featuredDish]
  );
  const recommendedPairings = useMemo(
    () => getRecommendedPairings(featuredDish, buildAddons),
    [featuredDish, buildAddons]
  );

  const selectedAddonsTotal = buildAddons
    .filter((a) => selectedAddonIds.includes(a.id))
    .reduce((sum, a) => sum + a.price, 0);

  const unitPrice = Math.max(
    0,
    (featuredDish?.price || 0) +
      (activeVariant?.priceDelta || 0) +
      selectedAddonsTotal
  );
  const builderLineTotal = unitPrice * quantity;

  const trayCount = trayItems.reduce((sum, entry) => sum + entry.quantity, 0);
  const orderSubtotal = trayItems.reduce(
    (sum, entry) => sum + entry.unitPrice * entry.quantity,
    0
  );

  const activeOrderType =
    deliveryPrefs?.orderType === 'Dine-In' ? 'Dine-In' : 'Pickup';
  const orderPricing = useMemo(
    () =>
      calculateOrderTotals({
        subtotal: orderSubtotal,
        orderType: activeOrderType,
        promoCode: appliedPromoCode,
      }),
    [orderSubtotal, activeOrderType, appliedPromoCode]
  );
  const promoObj = orderPricing.appliedPromo;
  const discountAmount = orderPricing.discountAmount;
  const orderFinalTotal = orderPricing.total;

  const toggleAddon = (id) => {
    setSelectedAddonIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleAddFeaturedToOrder = () => {
    if (!featuredDish || soldOutSet.has(featuredDish.id)) return;
    const chosenAddons = buildAddons.filter((a) =>
      selectedAddonIds.includes(a.id)
    );
    if (onAddToTray) {
      onAddToTray({
        dish: featuredDish,
        variantLabel: activeVariant.label,
        addons: chosenAddons,
        unitPrice,
        quantity,
      });
    } else if (onQuickAdd) {
      onQuickAdd(featuredDish);
    }
    setQuantity(1);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1800);
  };

  const handleLoadPopularCombo = () => {
    const starterIds = [
      'bacolod-cansi',
      'bacolod-chicken-inasal',
      'mango-dragon-swirl',
    ];
    starterIds.forEach((id) => {
      const dish = MENU_ITEMS.find((item) => item.id === id);
      if (dish && onQuickAdd) onQuickAdd(dish);
    });
    setShowOrderLedger(true);
  };

  const handleApplyPromo = (e) => {
    e.preventDefault();
    const cleaned = promoInput.trim().toUpperCase();
    if (!cleaned) return;
    const promo = ONLINE_PROMOS[cleaned];
    if (!promo) {
      setPromoError('Try PIYO10 or TAGAYTAY');
      return;
    }
    if (orderSubtotal < promo.minSubtotal) {
      setPromoError(
        `${promo.code} requires at least ${formatPeso(promo.minSubtotal)} subtotal.`
      );
      return;
    }
    setAppliedPromoCode(promo.code);
    setPromoInput('');
    setPromoError('');
  };

  const handleCustomizeDish = (dish) => {
    if (dish) {
      setFeaturedDishId(dish.id);
      setActiveCategory(dish.category);
      setActiveFilter('all');
      setSearchQuery('');
    }
    setShowOrderLedger(false);
    setMenuView('customize');
  };

  const handleBackToMenuBoard = () => {
    setShowOrderLedger(false);
    setMenuView('board');
  };

  const featuredIndex = Math.max(
    0,
    filteredItems.findIndex((item) => item.id === featuredDish?.id)
  );
  const stepFeaturedDish = (delta) => {
    if (filteredItems.length <= 1) return;
    const nextIdx =
      (featuredIndex + delta + filteredItems.length) % filteredItems.length;
    setFeaturedDishId(filteredItems[nextIdx].id);
    setShowOrderLedger(false);
  };

  const activeCategoryMeta =
    MENU_CATEGORIES.find((c) => c.id === activeCategory) || MENU_CATEGORIES[0];

  return (
    <section
      id="menu"
      className="relative flex min-h-[var(--page-stage-h,var(--stage-h))] flex-col overflow-x-clip border-t border-[#DFB96F]/15 bg-transparent p-0 text-[#FAF6EC]"
    >
      <div aria-hidden="true" data-page-seam className="piyo-page-seam" />
      <RestaurantMenuBoard
        selectedCat={boardCategory}
        onSelectCat={setBoardCategory}
        trayItems={trayItems}
        onQuickAdd={onQuickAdd}
        onUpdateTrayQty={onUpdateTrayQty}
        onSelectDish={onSelectDish}
        onCustomizeDish={handleCustomizeDish}
        onOpenTray={onOpenTray}
        soldOutIds={soldOutIds}
      />

      {menuView === 'customize' &&
        createPortal(
          <div
            className="piyo-portal-in fixed inset-0 z-[46] flex flex-col overflow-y-auto bg-[#F6F0E4] text-[#0D1C11] lg:flex-row lg:overflow-hidden"
            onWheel={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Customize your PIYO order"
          >
            {/* LEFT STAGE: Full-Bleed Deep Tagaytay Pine Culinary Showcase */}
            <div className="relative flex shrink-0 flex-col justify-between overflow-hidden bg-[#07120A] text-[#FAF6EC] lg:h-full lg:w-[46%] xl:w-[47%]">
              {/* Misty Tagaytay Pine Atmosphere + Warm Golden Hearth Spotlight */}
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                <picture>
                  <source srcSet="./images/piyo-pine-forest-bg.webp" type="image/webp" />
                  <img
                    src="./images/piyo-pine-forest-bg.jpg"
                    alt=""
                    decoding="async"
                    className="h-full w-full object-cover object-center opacity-[0.38]"
                  />
                </picture>
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_48%,rgba(223,185,111,0.18)_0%,rgba(8,19,11,0.74)_56%,rgba(5,12,7,0.95)_100%)]" />
              </div>

              {/* Top Dark Stage Header: Back to Menu · PIYO · Folio Numeral */}
              <div className="relative z-10 flex items-center justify-between gap-4 px-5 pt-4 sm:px-8 sm:pt-5 lg:px-9 lg:pt-7">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleBackToMenuBoard}
                    className="group inline-flex h-8 items-center gap-1.5 rounded-full border border-[#DFB96F]/30 bg-[#0A160E]/55 px-3.5 text-xs font-medium text-[#EAE0C8] backdrop-blur-md transition hover:border-[#DFB96F]/80 hover:bg-[#DFB96F]/16 hover:text-[#FAF6EC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB96F]"
                  >
                    <ArrowLeft
                      className="h-3.5 w-3.5 text-[#DFB96F] transition-transform duration-200 group-hover:-translate-x-0.5"
                      aria-hidden="true"
                    />
                    <span>Menu</span>
                  </button>
                  <span aria-hidden="true" className="h-3.5 w-px bg-[#DFB96F]/25" />
                  <span className="font-serif text-lg font-medium tracking-tight text-[#FAF6EC]">
                    PIYO<span className="text-[#DFB96F]">.</span>
                  </span>
                </div>

                <span className="font-serif text-xs italic tracking-[0.14em] tabular-nums text-[#DFB96F]/85">
                  {String(featuredIndex + 1).padStart(2, '0')} /{' '}
                  {String(Math.max(1, filteredItems.length)).padStart(2, '0')}
                </span>
              </div>

              {/* Center Hero Culinary Plate Presentation */}
              {featuredDish && (
                <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 py-6 lg:px-10 lg:py-4">
                  {/* Giant Whisper Editorial Watermark Numeral */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-[58%] select-none font-serif text-[10rem] italic leading-none text-[#DFB96F]/[0.055] sm:text-[12.5rem] xl:text-[15rem]"
                  >
                    {String(featuredIndex + 1).padStart(2, '0')}
                  </span>

                  <div className="relative flex w-full items-center justify-center">
                    {/* Prev Dish Glide Button */}
                    {filteredItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() => stepFeaturedDish(-1)}
                        aria-label="Previous dish"
                        className="absolute left-0 z-20 flex h-9 w-9 items-center justify-center rounded-full border border-[#DFB96F]/25 bg-[#08130B]/60 text-[#EAE0C8] backdrop-blur-md transition hover:border-[#DFB96F]/80 hover:bg-[#DFB96F]/16 hover:text-[#FAF6EC] sm:h-10 sm:w-10"
                      >
                        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}

                    {/* Dramatic Full-Scale Floating Dish Cutout (Customize Page Only — Zero Circle Frame) */}
                    <div className="flex flex-col items-center">
                      <div className="piyo-float-dish relative flex h-[250px] w-[250px] items-center justify-center sm:h-[320px] sm:w-[320px] lg:h-[350px] lg:w-[350px] xl:h-[410px] xl:w-[410px]">
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute -inset-6 rounded-full"
                          style={{
                            background:
                              'radial-gradient(circle, rgba(223,185,111,0.22) 0%, rgba(223,185,111,0.05) 48%, transparent 72%)',
                          }}
                        />
                        <img
                          key={featuredDish.id}
                          src={getCustomizeCutoutSrc(featuredDish.image)}
                          alt={featuredDish.name}
                          onError={(e) => {
                            if (e.currentTarget.dataset.fallbackApplied) return;
                            e.currentTarget.dataset.fallbackApplied = '1';
                            e.currentTarget.src = featuredDish.image;
                          }}
                          className="relative z-10 h-full w-full select-none object-contain drop-shadow-[0_28px_36px_rgba(0,0,0,0.82)] transition-transform duration-700 hover:scale-[1.03]"
                        />
                      </div>

                      <div
                        aria-hidden="true"
                        className="piyo-float-shadow mt-1 h-3.5 w-44 rounded-full bg-black/75 blur-md sm:w-56"
                      />
                    </div>

                    {/* Next Dish Glide Button */}
                    {filteredItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() => stepFeaturedDish(1)}
                        aria-label="Next dish"
                        className="absolute right-0 z-20 flex h-9 w-9 items-center justify-center rounded-full border border-[#DFB96F]/25 bg-[#08130B]/60 text-[#EAE0C8] backdrop-blur-md transition hover:border-[#DFB96F]/80 hover:bg-[#DFB96F]/16 hover:text-[#FAF6EC] sm:h-10 sm:w-10"
                      >
                        <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Bottom Dark Stage Editorial Anchor */}
              {featuredDish && (
                <div className="relative z-10 flex items-center justify-between gap-4 border-t border-[#DFB96F]/14 px-5 py-3.5 sm:px-8 lg:px-9 lg:py-5">
                  <button
                    type="button"
                    onClick={() => onSelectDish && onSelectDish(featuredDish)}
                    className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#D5CEBC] transition hover:text-[#DFB96F]"
                  >
                    <Info className="h-3.5 w-3.5 text-[#DFB96F]/80" aria-hidden="true" />
                    <span className="border-b border-[#DFB96F]/30 pb-0.5 transition hover:border-[#DFB96F]">
                      Ingredients &amp; story &middot; {featuredDish.prepTime}
                    </span>
                  </button>

                  <span className="text-[10px] font-medium uppercase tracking-[0.22em] text-[#DFB96F]/70">
                    {activeCategoryMeta.label}
                  </span>
                </div>
              )}
            </div>

            {/* RIGHT FOLIO: Sunlit Warm Linen Parchment Ordering Atelier */}
            <div className="flex min-h-0 flex-1 flex-col bg-gradient-to-b from-[#FAF5EA] via-[#F6F0E4] to-[#EFE6D4] text-[#0D1C11] lg:h-full lg:overflow-y-auto">
              {/* Sticky Minimal Parchment Header: Categories · Search · Order Ledger Toggle */}
              <div className="sticky top-0 z-20 shrink-0 border-b border-[#0D1C11]/10 bg-[#FAF5EA]/94 backdrop-blur-md">
                {/* Row 1: Categories + Search + Order Folio Toggle */}
                <div className="flex items-center justify-between gap-3 px-5 py-2 sm:px-7 lg:px-9">
                  <ScrollableEditorialRail fadeFrom="#FAF5EA" activeKey={activeCategory}>
                    <div
                      className="flex w-max items-center gap-4 sm:gap-5"
                      role="tablist"
                      aria-label="Menu categories"
                    >
                      {TOP_CATEGORY_TABS.map((tab) => {
                        const isActive = activeCategory === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={isActive}
                            data-active={isActive ? 'true' : undefined}
                            onClick={() => {
                              setActiveCategory(tab.id);
                              setActiveFilter('all');
                              setShowOrderLedger(false);
                            }}
                            className={`relative shrink-0 whitespace-nowrap py-2 text-[11.5px] tracking-[0.025em] transition-colors focus-visible:outline-none sm:text-[12px] ${
                              isActive
                                ? 'font-semibold text-[#0D1C11]'
                                : 'font-medium text-[#5D6F63] hover:text-[#0D1C11]'
                            }`}
                          >
                            <span>{tab.label}</span>
                            <span
                              aria-hidden="true"
                              className={`absolute inset-x-0 bottom-0 h-[1.5px] rounded-full bg-[#9D752E] transition-all duration-300 ${
                                isActive ? 'scale-x-100 opacity-100' : 'scale-x-0 opacity-0'
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </ScrollableEditorialRail>

                  {/* Right Actions: Search + Order Ledger Toggle */}
                  <div className="flex shrink-0 items-center gap-2">
                    {showSearchInput ? (
                      <div className="relative flex items-center">
                        <Search
                          className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#9D752E]"
                          aria-hidden="true"
                        />
                        <input
                          type="search"
                          value={searchQuery}
                          onChange={(e) => {
                            setSearchQuery(e.target.value);
                            setShowOrderLedger(false);
                          }}
                          placeholder="Search…"
                          aria-label="Search menu dishes"
                          autoFocus
                          className="h-8 w-32 rounded-full border border-[#0D1C11]/16 bg-[#FFFDF8] pl-8 pr-7 text-xs text-[#0D1C11] placeholder-[#738478] focus:border-[#9D752E] focus:outline-none sm:w-40"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setSearchQuery('');
                            setShowSearchInput(false);
                          }}
                          aria-label="Close menu search"
                          className="absolute right-2 rounded-full p-0.5 text-[#5D6F63] hover:text-[#0D1C11]"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setShowSearchInput(true)}
                        aria-label="Search dishes"
                        className="flex h-8 w-8 items-center justify-center rounded-full border border-[#0D1C11]/14 text-[#3F5246] transition hover:border-[#0D1C11]/40 hover:text-[#0D1C11]"
                      >
                        <Search className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setShowOrderLedger((prev) => !prev)}
                      className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition ${
                        showOrderLedger || trayCount > 0
                          ? 'bg-[#0D1C11] text-[#FAF6EC] hover:bg-[#172B1C]'
                          : 'border border-[#0D1C11]/18 bg-transparent text-[#0D1C11] hover:border-[#0D1C11] hover:bg-[#0D1C11] hover:text-[#FAF6EC]'
                      }`}
                    >
                      <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="whitespace-nowrap">
                        {showOrderLedger
                          ? 'Dish View'
                          : trayCount > 0
                          ? `Order (${trayCount}) · ${formatPeso(orderFinalTotal)}`
                          : 'My Order'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Row 2: Clean Dish Name Index Rail (Hidden while reading Order Ledger) */}
                {!showOrderLedger && (
                  <div className="flex items-center justify-between gap-3 border-t border-[#0D1C11]/7 bg-[#F5EFE2]/80 px-5 py-1.5 sm:px-7 lg:px-9">
                    <ScrollableEditorialRail fadeFrom="#F5EFE2" activeKey={featuredDish?.id}>
                      <div className="flex w-max items-center gap-4">
                        {filteredItems.length > 0 ? (
                          filteredItems.map((item) => {
                            const isSelected = featuredDish?.id === item.id;
                            const itemSoldOut = soldOutSet.has(item.id);
                            return (
                              <button
                                key={item.id}
                                type="button"
                                data-active={isSelected ? 'true' : undefined}
                                onClick={() => setFeaturedDishId(item.id)}
                                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap py-1 text-[11.5px] transition-colors ${
                                  isSelected
                                    ? 'font-semibold text-[#0D1C11]'
                                    : itemSoldOut
                                    ? 'font-normal text-[#87948B] line-through opacity-75'
                                    : 'font-normal text-[#607166] hover:text-[#0D1C11]'
                                }`}
                              >
                                {isSelected && (
                                  <span
                                    aria-hidden="true"
                                    className="h-1.5 w-1.5 rounded-full bg-[#9D752E]"
                                  />
                                )}
                                <span>{item.name}</span>
                              </button>
                            );
                          })
                        ) : (
                          <div className="flex w-full items-center gap-3 py-1 text-xs text-[#4C5E52]">
                            <span>No dishes match &ldquo;{searchQuery}&rdquo;.</span>
                            <button
                              type="button"
                              onClick={() => {
                                setSearchQuery('');
                                setActiveCategory('all');
                                setActiveFilter('all');
                              }}
                              className="font-semibold text-[#9D752E] underline underline-offset-4"
                            >
                              Reset
                            </button>
                          </div>
                        )}
                      </div>
                    </ScrollableEditorialRail>

                    <button
                      type="button"
                      onClick={() => setShowFilterRow((prev) => !prev)}
                      aria-label="Toggle quick tag filters"
                      aria-expanded={showFilterRow}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                        showFilterRow || activeFilter !== 'all'
                          ? 'bg-[#9D752E]/12 text-[#8C6520]'
                          : 'text-[#607166] hover:bg-[#0D1C11]/5 hover:text-[#0D1C11]'
                      }`}
                    >
                      <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
                      <span className="hidden sm:inline">Filter</span>
                    </button>
                  </div>
                )}

                {showFilterRow && !showOrderLedger && (
                  <div className="flex items-center gap-4 overflow-x-auto border-t border-[#0D1C11]/7 bg-[#FAF5EA] px-5 py-2 no-scrollbar sm:px-8 lg:px-10">
                    {QUICK_FILTERS.map((tag) => {
                      const active = activeFilter === tag.id;
                      return (
                        <button
                          key={tag.id}
                          type="button"
                          onClick={() => setActiveFilter(tag.id)}
                          className={`shrink-0 border-b pb-0.5 text-[11px] transition ${
                            active
                              ? 'border-[#9D752E] font-semibold text-[#0D1C11]'
                              : 'border-transparent font-medium text-[#607166] hover:text-[#0D1C11]'
                          }`}
                        >
                          {tag.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Main Sunlit Parchment Editorial Content */}
              <div className="mx-auto flex w-full max-w-[640px] flex-1 flex-col justify-between px-5 py-5 sm:px-7 sm:py-6 lg:px-9">
                {showOrderLedger ? (
                  /* PRINTED FINE-DINING ORDER FOLIO VIEW (On Demand — Zero Wasted Empty Cart Space) */
                  <div className="piyo-page-fade flex flex-1 flex-col justify-between">
                    <div>
                      <div className="flex items-baseline justify-between gap-3 border-b border-[#0D1C11]/12 pb-4">
                        <div>
                          <button
                            type="button"
                            onClick={() => setShowOrderLedger(false)}
                            className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#9D752E] transition hover:text-[#0D1C11]"
                          >
                            <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                            <span>Back to {featuredDish?.name || 'Dish'}</span>
                          </button>
                          <h3 className="mt-1.5 font-serif text-3xl font-normal tracking-[-0.02em] text-[#0D1C11]">
                            Your Table Order
                          </h3>
                        </div>
                        <span className="font-serif text-sm italic tabular-nums text-[#7A5E29]">
                          {trayItems.length}{' '}
                          {trayItems.length === 1 ? 'item' : 'items'}
                        </span>
                      </div>

                      {trayItems.length > 0 ? (
                        <div className="mt-2 divide-y divide-[#0D1C11]/10">
                          {trayItems.map((entry) => {
                            const addonsNote =
                              entry.addons?.length > 0
                                ? ` · +${entry.addons.length} side${
                                    entry.addons.length > 1 ? 's' : ''
                                  }`
                                : '';
                            return (
                              <div
                                key={entry.key}
                                className="flex items-center gap-3.5 py-4"
                              >
                                <img
                                  src={entry.dish.image}
                                  alt={entry.dish.name}
                                  className="h-12 w-12 shrink-0 rounded-full object-cover ring-1 ring-[#0D1C11]/15"
                                />
                                <div className="min-w-0 flex-1">
                                  <p className="truncate font-serif text-base font-medium text-[#0D1C11]">
                                    {entry.dish.name}
                                  </p>
                                  <p className="truncate text-xs text-[#55675B]">
                                    {entry.variantLabel}
                                    {addonsNote}
                                  </p>
                                </div>
                                <div className="flex shrink-0 items-center gap-3">
                                  <div className="inline-flex items-center gap-1.5 rounded-full border border-[#0D1C11]/16 px-1.5 py-0.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onUpdateTrayQty &&
                                        onUpdateTrayQty(entry.key, entry.quantity - 1)
                                      }
                                      aria-label={`Remove one ${entry.dish.name}`}
                                      className="flex h-5 w-5 items-center justify-center rounded-full text-[#0D1C11] transition hover:bg-[#0D1C11] hover:text-[#FAF6EC]"
                                    >
                                      <Minus className="h-2.5 w-2.5" aria-hidden="true" />
                                    </button>
                                    <span className="min-w-[14px] text-center text-xs font-semibold tabular-nums text-[#0D1C11]">
                                      {entry.quantity}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onUpdateTrayQty &&
                                        onUpdateTrayQty(entry.key, entry.quantity + 1)
                                      }
                                      aria-label={`Add one more ${entry.dish.name}`}
                                      className="flex h-5 w-5 items-center justify-center rounded-full text-[#0D1C11] transition hover:bg-[#0D1C11] hover:text-[#FAF6EC]"
                                    >
                                      <Plus className="h-2.5 w-2.5" aria-hidden="true" />
                                    </button>
                                  </div>
                                  <span className="min-w-[58px] text-right font-serif text-sm font-medium tabular-nums text-[#0D1C11]">
                                    {formatPeso(entry.unitPrice * entry.quantity)}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="py-14 text-center">
                          <ShoppingBag
                            className="mx-auto h-6 w-6 stroke-[1.4] text-[#9D752E]"
                            aria-hidden="true"
                          />
                          <p className="mt-3.5 font-serif text-xl font-normal text-[#0D1C11]">
                            Your tray is empty
                          </p>
                          <p className="mx-auto mt-1.5 max-w-xs text-xs leading-relaxed text-[#55675B]">
                            Select any dish from the menu to customize, or begin with our
                            signature Tagaytay bestseller set.
                          </p>
                          <button
                            type="button"
                            onClick={handleLoadPopularCombo}
                            className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#0D1C11] px-5 py-2.5 text-xs font-semibold text-[#FAF6EC] transition hover:bg-[#182E1E]"
                          >
                            <Sparkles className="h-3.5 w-3.5 text-[#DFB96F]" aria-hidden="true" />
                            <span>Load PIYO Bestseller Set</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Printed Check Totals & Checkout */}
                    <div className="mt-6">
                      <div className="border-y border-[#0D1C11]/12 py-3.5">
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-[#5D6F63]">
                            Promo Code
                          </span>
                          {promoObj ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9D752E]">
                              <Tag className="h-3 w-3" aria-hidden="true" />
                              <span>{promoObj.code}</span>
                              <button
                                type="button"
                                onClick={() => setAppliedPromoCode('')}
                                aria-label={`Remove promo code ${promoObj.code}`}
                                className="ml-0.5 rounded-full p-0.5 text-[#5D6F63] hover:text-[#0D1C11]"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </span>
                          ) : (
                            <form
                              onSubmit={handleApplyPromo}
                              className="flex items-center gap-3"
                            >
                              <input
                                type="text"
                                value={promoInput}
                                onChange={(e) => {
                                  setPromoInput(e.target.value);
                                  setPromoError('');
                                }}
                                placeholder="PIYO10"
                                aria-label="Enter promo code"
                                className="w-24 border-b border-[#0D1C11]/25 bg-transparent pb-0.5 text-right text-xs font-medium uppercase tracking-wider text-[#0D1C11] placeholder-[#8A998E] focus:border-[#9D752E] focus:outline-none"
                              />
                              <button
                                type="submit"
                                className="border-b border-[#9D752E] pb-0.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9D752E] transition hover:text-[#0D1C11]"
                              >
                                Apply
                              </button>
                            </form>
                          )}
                        </div>
                        {promoError && (
                          <p className="mt-1.5 text-[11px] font-medium text-[#9D752E]">
                            {promoError}
                          </p>
                        )}
                      </div>

                      <div className="mt-4 space-y-2 text-xs">
                        <div className="flex items-center justify-between text-[#55675B]">
                          <span className="text-[10.5px] uppercase tracking-[0.16em]">
                            Discount
                          </span>
                          <span className="font-semibold tabular-nums text-[#9D752E]">
                            {promoObj && orderSubtotal > 0
                              ? `${promoObj.label} (-${formatPeso(discountAmount)})`
                              : promoObj
                              ? promoObj.label
                              : '—'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[#55675B]">
                          <span className="text-[10.5px] uppercase tracking-[0.16em]">
                            {activeOrderType === 'Dine-In'
                              ? 'Dine-In Table Service'
                              : 'Store Pick-up (Km. 64)'}
                          </span>
                          <span className="font-semibold tabular-nums text-[#0D1C11]">
                            {orderSubtotal === 0 ? '—' : '₱0'}
                          </span>
                        </div>
                        <div className="flex items-baseline justify-between border-t border-[#0D1C11]/14 pt-3.5">
                          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#0D1C11]">
                            Total
                          </span>
                          <span className="font-serif text-3xl font-normal italic tabular-nums text-[#0D1C11]">
                            {formatPeso(orderFinalTotal)}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={onOpenTray}
                        disabled={trayItems.length === 0}
                        className="mt-5 h-[46px] w-full rounded-full bg-[#0D1C11] px-6 text-xs font-semibold tracking-[0.06em] uppercase text-[#FAF6EC] shadow-[0_14px_30px_-12px_rgba(13,28,17,0.55)] transition hover:-translate-y-px hover:bg-[#172B1C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D1C11] disabled:cursor-not-allowed disabled:bg-[#0D1C11]/12 disabled:text-[#738478] disabled:shadow-none disabled:hover:translate-y-0"
                      >
                        Proceed to Checkout
                      </button>

                      <a
                        href={RESTAURANT_INFO.foodpandaUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-3 inline-flex w-full items-center justify-center gap-1.5 py-1 text-[11px] font-medium text-[#5A6C60] transition hover:text-[#0D1C11]"
                      >
                        <span>Need delivery? Order via Foodpanda</span>
                        <ExternalLink className="h-3 w-3 shrink-0 opacity-75" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                ) : (
                  /* SUNLIT PARCHMENT EDITORIAL DISH FOLIO (Default — The Dish is the Star) */
                  featuredDish && (
                    <div
                      key={featuredDish.id}
                      className="piyo-page-fade flex flex-1 flex-col justify-between"
                    >
                      <div>
                        {/* Editorial Eyebrow */}
                        <div className="flex items-center gap-2.5 text-[10px] font-semibold uppercase tracking-[0.26em] text-[#9D752E]">
                          <span aria-hidden="true" className="h-px w-6 bg-[#9D752E]/60" />
                          <span>
                            {featuredDish.badge || activeCategoryMeta.label}
                            {featuredDish.prepTime ? ` · ${featuredDish.prepTime}` : ''}
                          </span>
                        </div>

                        {/* Hero Serif Title + Italic Gold Price */}
                        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                          <h3 className="font-serif text-[2rem] font-normal leading-[1.06] tracking-[-0.025em] text-[#0D1C11] sm:text-[2.4rem] xl:text-[2.65rem]">
                            {featuredDish.name}
                          </h3>
                          <span className="font-serif text-2xl font-normal italic tabular-nums text-[#9D752E] sm:text-[1.75rem]">
                            {formatPeso(featuredDish.price)}
                          </span>
                        </div>

                        {/* Tasting Note */}
                        <p className="mt-2 text-[13px] leading-[1.6] text-[#425548] sm:text-[13.5px]">
                          {featuredDish.fullDesc || featuredDish.shortDesc}
                        </p>

                        {/* Delicate Architectural Gold Hairline */}
                        <div
                          aria-hidden="true"
                          className="my-4 h-px w-full bg-gradient-to-r from-[#9D752E]/35 via-[#0D1C11]/10 to-transparent"
                        />

                        {/* Serving — Inline Editorial Detail or Refined Selector */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#7D6642]">
                            Serving
                          </span>
                          {variants.length > 1 ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {variants.map((variant, idx) => {
                                const active = idx === selectedVariantIdx;
                                return (
                                  <button
                                    key={variant.label}
                                    type="button"
                                    onClick={() => setSelectedVariantIdx(idx)}
                                    className={`rounded-full px-3 py-1 text-[11.5px] transition ${
                                      active
                                        ? 'bg-[#0D1C11] font-semibold text-[#FAF6EC] shadow-xs'
                                        : 'border border-[#0D1C11]/15 bg-[#FFFDF8]/70 font-medium text-[#47594D] hover:border-[#0D1C11]/40 hover:text-[#0D1C11]'
                                    }`}
                                  >
                                    {variant.label}
                                    {variant.priceDelta > 0
                                      ? ` +${formatPeso(variant.priceDelta)}`
                                      : ''}
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <span className="rounded-full border border-[#0D1C11]/10 bg-[#FFFDF8]/65 px-3 py-0.5 text-[11.5px] font-medium text-[#2A3D31]">
                              {activeVariant.label}
                            </span>
                          )}
                        </div>

                        {/* Accompaniments — Fine-Dining Editorial Checklist */}
                        <div className="mt-4">
                          <div className="flex items-baseline justify-between">
                            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#7D6642]">
                              Pair With Your Dish
                            </p>
                            {selectedAddonIds.length > 0 && (
                              <span className="text-[10.5px] font-medium text-[#8F6A27]">
                                {selectedAddonIds.length} selected
                              </span>
                            )}
                          </div>
                          <div className="mt-2 divide-y divide-[#0D1C11]/8 overflow-hidden rounded-2xl border border-[#0D1C11]/10 bg-[#FFFDF8]/55">
                            {buildAddons.map((addon) => {
                              const checked = selectedAddonIds.includes(addon.id);
                              const addonImgSrc = getAddonImage(addon.id);
                              const is3dCutout = addonImgSrc.includes('-3d.');
                              const thumbSrc = is3dCutout
                                ? addonImgSrc
                                : getCustomizeCutoutSrc(addonImgSrc);
                              return (
                                <button
                                  key={addon.id}
                                  type="button"
                                  onClick={() => toggleAddon(addon.id)}
                                  aria-pressed={checked}
                                  className={`group flex w-full items-center justify-between gap-3 px-3.5 py-2 text-left transition-colors ${
                                    checked
                                      ? 'bg-[#9D752E]/[0.07]'
                                      : 'hover:bg-[#0D1C11]/[0.025]'
                                  }`}
                                >
                                  <div className="flex min-w-0 items-center gap-3">
                                    <div
                                      className={`flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full ring-1 transition-all ${
                                        checked
                                          ? 'bg-[#EFE6D4] ring-[#9D752E]/45'
                                          : 'bg-[#F2EADD] ring-[#0D1C11]/10'
                                      } p-1`}
                                    >
                                      <img
                                        src={thumbSrc}
                                        alt={addon.shortLabel}
                                        onError={(e) => {
                                          if (e.currentTarget.dataset.fallbackApplied) return;
                                          e.currentTarget.dataset.fallbackApplied = '1';
                                          e.currentTarget.src = addonImgSrc;
                                        }}
                                        className={
                                          is3dCutout
                                            ? 'h-full w-full object-contain mix-blend-multiply'
                                            : 'h-full w-full object-contain drop-shadow-[0_2px_4px_rgba(13,28,17,0.22)]'
                                        }
                                      />
                                    </div>
                                    <span
                                      className={`truncate text-[13px] transition-colors ${
                                        checked
                                          ? 'font-semibold text-[#0D1C11]'
                                          : 'font-medium text-[#3F5246] group-hover:text-[#0D1C11]'
                                      }`}
                                    >
                                      {addon.shortLabel}
                                    </span>
                                  </div>

                                  <div className="flex shrink-0 items-center gap-3">
                                    <span className="text-xs font-semibold tabular-nums text-[#8F6A27]">
                                      {addon.price > 0
                                        ? `+${formatPeso(addon.price)}`
                                        : 'Included'}
                                    </span>
                                    <span
                                      aria-hidden="true"
                                      className={`flex h-5 w-5 items-center justify-center rounded-full border transition-all ${
                                        checked
                                          ? 'border-[#0D1C11] bg-[#0D1C11] text-[#FAF6EC]'
                                          : 'border-[#0D1C11]/22 bg-[#FFFDF8] text-[#55675B] group-hover:border-[#0D1C11] group-hover:text-[#0D1C11]'
                                      }`}
                                    >
                                      {checked ? (
                                        <Check className="h-3 w-3 stroke-[3]" />
                                      ) : (
                                        <Plus className="h-3 w-3 stroke-[2]" />
                                      )}
                                    </span>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Quantity + Deep Pine Primary CTA */}
                        <div className="mt-4 flex flex-wrap items-center gap-2.5">
                          {soldOutSet.has(featuredDish.id) ? (
                            <div className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full border border-rose-700/25 bg-rose-100/70 px-5 py-2 text-xs font-semibold uppercase tracking-wider text-rose-900">
                              Currently Sold Out Today at Km. 64 Kitchen
                            </div>
                          ) : (
                            <>
                              <div className="inline-flex h-[44px] items-center gap-2 rounded-full border border-[#0D1C11]/16 bg-[#FFFDF8]/85 px-2">
                                <button
                                  type="button"
                                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                                  aria-label="Decrease quantity"
                                  className="flex h-7 w-7 items-center justify-center rounded-full text-[#0D1C11] transition hover:bg-[#0D1C11]/10"
                                >
                                  <Minus className="h-3 w-3" aria-hidden="true" />
                                </button>
                                <span className="min-w-[20px] text-center text-xs font-bold tabular-nums text-[#0D1C11]">
                                  {quantity}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setQuantity((q) => q + 1)}
                                  aria-label="Increase quantity"
                                  className="flex h-7 w-7 items-center justify-center rounded-full text-[#0D1C11] transition hover:bg-[#0D1C11]/10"
                                >
                                  <Plus className="h-3 w-3" aria-hidden="true" />
                                </button>
                              </div>

                              <button
                                type="button"
                                onClick={handleAddFeaturedToOrder}
                                className="inline-flex h-[44px] flex-1 items-center justify-center gap-3 rounded-full bg-[#0D1C11] px-6 text-xs font-semibold tracking-[0.04em] text-[#FAF6EC] shadow-[0_14px_30px_-12px_rgba(13,28,17,0.55)] transition hover:-translate-y-px hover:bg-[#172C1D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D1C11] active:scale-[0.99] sm:text-[13px]"
                              >
                                {justAdded ? (
                                  <>
                                    <Check className="h-4 w-4 text-[#DFB96F]" aria-hidden="true" />
                                    <span>Added to Order</span>
                                  </>
                                ) : (
                                  <>
                                    <span>Add to Order</span>
                                    <span
                                      className="h-3.5 w-px bg-[#FAF6EC]/25"
                                      aria-hidden="true"
                                    />
                                    <span className="tabular-nums text-[#E8CA88]">
                                      {formatPeso(builderLineTotal)}
                                    </span>
                                  </>
                                )}
                              </button>

                              {trayCount > 0 && (
                                <button
                                  type="button"
                                  onClick={() => setShowOrderLedger(true)}
                                  className="inline-flex h-[44px] items-center gap-1.5 rounded-full border border-[#0D1C11]/20 px-4 text-xs font-semibold text-[#0D1C11] transition hover:border-[#0D1C11] hover:bg-[#0D1C11]/5"
                                >
                                  <span>Checkout</span>
                                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>

                      {/* Bottom Editorial "Also Pairs Beautifully" Strip (Zero Duplicates, Zero Truncation) */}
                      <div className="mt-5 border-t border-[#0D1C11]/10 pt-3.5">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#7D6642]">
                          Also Pairs Beautifully
                        </p>
                        <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                          {recommendedPairings.map((pairing) => {
                            const pairingSoldOut = soldOutSet.has(pairing.id);
                            const wasQuickAdded = quickAddedId === pairing.id;
                            return (
                              <div
                                key={pairing.id}
                                className="group flex items-center gap-3 rounded-2xl border border-[#0D1C11]/10 bg-[#FFFDF8]/65 px-3 py-2 transition hover:border-[#9D752E]/40 hover:bg-[#FFFDF8]"
                              >
                                <button
                                  type="button"
                                  onClick={() => handleCustomizeDish(pairing)}
                                  className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#EFE6D4]/85 p-1 ring-1 ring-[#0D1C11]/10"
                                  aria-label={`Inspect ${pairing.name}`}
                                >
                                  <img
                                    src={getCustomizeCutoutSrc(pairing.image)}
                                    alt={pairing.name}
                                    onError={(e) => {
                                      if (e.currentTarget.dataset.fallbackApplied) return;
                                      e.currentTarget.dataset.fallbackApplied = '1';
                                      e.currentTarget.src = pairing.image;
                                    }}
                                    className="h-full w-full object-contain drop-shadow-[0_2px_4px_rgba(13,28,17,0.22)] transition-transform duration-300 group-hover:scale-105"
                                  />
                                </button>
                                <div className="min-w-0 flex-1">
                                  <button
                                    type="button"
                                    onClick={() => handleCustomizeDish(pairing)}
                                    className="block w-full truncate text-left text-[12px] font-semibold leading-snug text-[#0D1C11] transition hover:text-[#9D752E]"
                                  >
                                    {pairing.name}
                                  </button>
                                  <p className="text-[11px] font-semibold tabular-nums text-[#8F6A27]">
                                    {formatPeso(pairing.price)}
                                  </p>
                                </div>
                                {!pairingSoldOut && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (onQuickAdd) onQuickAdd(pairing);
                                      setQuickAddedId(pairing.id);
                                      window.setTimeout(
                                        () =>
                                          setQuickAddedId((curr) =>
                                            curr === pairing.id ? '' : curr
                                          ),
                                        1400
                                      );
                                    }}
                                    aria-label={`Quick add ${pairing.name} to order`}
                                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition ${
                                      wasQuickAdded
                                        ? 'border-[#0D1C11] bg-[#0D1C11] text-[#DFB96F]'
                                        : 'border-[#0D1C11]/18 bg-[#FFFDF8] text-[#0D1C11] hover:border-[#0D1C11] hover:bg-[#0D1C11] hover:text-[#FAF6EC]'
                                    }`}
                                  >
                                    {wasQuickAdded ? (
                                      <Check className="h-3.5 w-3.5 stroke-[2.8]" aria-hidden="true" />
                                    ) : (
                                      <Plus className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
                                    )}
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#0D1C11]/8 pt-2.5 text-[11px] text-[#5B6D61]">
                          <a
                            href={RESTAURANT_INFO.foodpandaUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 transition hover:text-[#0D1C11]"
                          >
                            <span>Need delivery? Order via Foodpanda</span>
                            <ExternalLink className="h-3 w-3 opacity-70" aria-hidden="true" />
                          </a>
                          {trayCount === 0 && (
                            <button
                              type="button"
                              onClick={handleLoadPopularCombo}
                              className="inline-flex items-center gap-1 font-medium text-[#8F6A27] transition hover:text-[#0D1C11]"
                            >
                              <Sparkles className="h-3 w-3" aria-hidden="true" />
                              <span>Load PIYO Bestseller Set</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </section>
  );
}
