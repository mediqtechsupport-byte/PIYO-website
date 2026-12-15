import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Search,
  X,
  Plus,
  Minus,
  UtensilsCrossed,
  Soup,
  Flame,
  Pizza,
  Sparkles,
  CakeSlice,
  CupSoda,
  Coffee,
  CircleDot,
  ShoppingBag,
  SlidersHorizontal,
  Check,
  Tag,
  Info,
  ArrowLeft,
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

const CATEGORY_ICONS = {
  UtensilsCrossed,
  Soup,
  Flame,
  Pizza,
  Sparkles,
  CakeSlice,
  CupSoda,
  Coffee,
  Bowl: CircleDot,
};

const TOP_CATEGORY_TABS = [
  { id: 'soups', label: 'Soups', icon: 'Soup' },
  { id: 'grill', label: 'Sinugba & Specials', icon: 'Flame' },
  { id: 'pasta-pizza', label: 'Pasta & Pizza', icon: 'Pizza' },
  { id: 'appetizers', label: 'Appetizers', icon: 'Sparkles' },
  { id: 'desserts', label: 'Desserts', icon: 'CakeSlice' },
  { id: 'drinks', label: 'Drinks', icon: 'CupSoda' },
  { id: 'coffee', label: 'Coffee', icon: 'Coffee' },
  { id: 'sides', label: 'Sides', icon: 'Bowl' },
  { id: 'all', label: `All (${MENU_ITEMS.length})`, icon: 'UtensilsCrossed' },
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

function getRecommendedPairings(dish) {
  const byCategory = {
    soups: ['garlic-rice-side', 'atchara-side', 'mango-dragon-swirl'],
    grill: ['bacolod-cansi', 'garlic-rice-side', 'guyabano-breeze'],
    'pasta-pizza': ['piyo-savory-wings', 'cheesy-beef-lumpia', 'avocado-chill'],
    appetizers: ['bacolod-chicken-inasal', 'garlic-rice-side', 'cucumber-lemonade'],
    desserts: ['coffee-spanish-latte', 'coffee-americano', 'mango-dragon-swirl'],
    drinks: ['bacolod-cansi', 'bacolod-chicken-inasal', 'cheesy-beef-lumpia'],
    coffee: ['biscoff-cheesecake', 'triple-chocolate-cheesecake', 'truffle-mushroom-pasta'],
    sides: ['bacolod-cansi', 'bacolod-chicken-inasal', 'mango-dragon-swirl'],
  };
  const preferredIds = byCategory[dish?.category] || [
    'garlic-rice-side',
    'mango-dragon-swirl',
    'cheesy-beef-lumpia',
  ];
  const picks = preferredIds
    .map((id) => MENU_ITEMS.find((m) => m.id === id))
    .filter((m) => m && m.id !== dish?.id);

  for (const candidate of MENU_ITEMS) {
    if (picks.length >= 3) break;
    if (candidate.id !== dish?.id && !picks.some((p) => p.id === candidate.id)) {
      picks.push(candidate);
    }
  }
  return picks.slice(0, 3);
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
    () => getRecommendedPairings(featuredDish),
    [featuredDish]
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
    setMenuView('customize');
  };

  const handleBackToMenuBoard = () => {
    setMenuView('board');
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
            className="piyo-portal-in fixed inset-0 z-[46] flex flex-col overflow-y-auto bg-[#08120A] py-3 text-[#FAF6EC] sm:py-4 lg:py-5"
            onWheel={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Customize your PIYO order"
          >
            {/* Tagaytay Pine Forest Silhouette Atmosphere Inside Customizer */}
            <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
              <picture>
                <source srcSet="./images/piyo-pine-forest-bg.webp" type="image/webp" />
                <img
                  src="./images/piyo-pine-forest-bg.jpg"
                  alt=""
                  decoding="async"
                  className="h-full w-full object-cover object-center opacity-[0.45]"
                />
              </picture>
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_18%,rgba(10,24,12,0.42),rgba(8,18,10,0.82)_72%),radial-gradient(circle_at_85%_82%,rgba(223,185,111,0.08),transparent_48%)]" />
            </div>

            {/* Full-Screen Whole-Layout Customizer Container */}
            <div className="relative z-10 mx-auto flex min-h-full w-full max-w-[1640px] flex-col px-4 sm:px-6 lg:px-8">
        {/* Top Full-Width Category & Cart Navigation Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-[22px] border border-[#DFB96F]/20 bg-[#0D1C11]/95 px-4 py-2 shadow-[0_14px_36px_-18px_rgba(0,0,0,0.65)] backdrop-blur-md sm:px-5 lg:flex-nowrap lg:gap-3">
          {/* Left Brand Mark */}
          <div className="flex shrink-0 items-center gap-2">
            <span className="font-serif text-xl font-bold tracking-tight text-[#FAF6EC] sm:text-2xl">
              PIYO<span className="text-[#DFB96F]">.</span>
            </span>
            <span className="hidden rounded-full border border-[#DFB96F]/25 bg-[#08130B]/75 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#DFB96F] 2xl:inline-block">
              {MENU_ITEMS.length} Dishes
            </span>
          </div>

          {/* Center Icon Category Tabs — Full-Width Scroll-Safe Rail with Zero Overlap */}
          <div
            onWheel={(e) => {
              const el = e.currentTarget;
              if (el.scrollWidth <= el.clientWidth) return;
              if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                el.scrollLeft += e.deltaY;
              }
            }}
            className="order-3 w-full min-w-0 pb-0.5 pt-1 lg:order-2 lg:flex-1 lg:overflow-x-auto lg:py-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <div
              className="mx-auto flex w-full flex-wrap items-center justify-center gap-1 lg:w-max lg:flex-nowrap lg:gap-0.5 xl:gap-1"
              role="tablist"
              aria-label="Menu categories"
            >
              {TOP_CATEGORY_TABS.map((tab) => {
                const Icon = CATEGORY_ICONS[tab.icon] || UtensilsCrossed;
                const isActive = activeCategory === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      setActiveCategory(tab.id);
                      setActiveFilter('all');
                    }}
                    className={`inline-flex min-h-[34px] shrink-0 whitespace-nowrap items-center gap-1.5 rounded-full px-2 py-1 text-[11px] font-semibold transition-all xl:px-2.5 xl:text-[11.5px] 2xl:px-3 2xl:text-xs ${
                      isActive
                        ? 'bg-[#182A1B] text-[#DFB96F] shadow-sm ring-1 ring-[#DFB96F]/45'
                        : 'text-[#C6D5CB] hover:bg-white/[0.06] hover:text-[#FAF6EC]'
                    }`}
                  >
                    <Icon
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isActive ? 'text-[#DFB96F]' : 'text-[#9BB0A1]'
                      }`}
                      aria-hidden="true"
                    />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Back-to-Menu + Search + Cart Pill */}
          <div className="order-2 flex shrink-0 items-center gap-2 lg:order-3">
            <button
              type="button"
              onClick={handleBackToMenuBoard}
              className="inline-flex min-h-[36px] shrink-0 whitespace-nowrap items-center gap-1.5 rounded-full border border-[#F5EFE2]/45 bg-[#F5EFE2] px-3.5 py-1.5 text-xs font-bold text-[#0D1C11] shadow-sm transition hover:bg-[#EAE0CA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5EFE2]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Filipino Menu</span>
            </button>

            {showSearchInput ? (
              <div className="relative flex items-center">
                <Search
                  className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#DFB96F]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search dish..."
                  aria-label="Search menu dishes"
                  autoFocus
                  className="w-40 rounded-full border border-[#DFB96F]/35 bg-[#08130B] py-1.5 pl-8 pr-7 text-xs text-[#FAF6EC] placeholder-[#89A091] focus:border-[#DFB96F] focus:outline-none sm:w-48"
                />
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setShowSearchInput(false);
                  }}
                  aria-label="Close menu search"
                  className="absolute right-2 rounded-full p-0.5 text-[#9EB2A6] hover:bg-white/10"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowSearchInput(true)}
                aria-label="Search dishes"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#08130B]/80 text-[#FAF6EC] transition hover:border-[#DFB96F]/50 hover:text-[#DFB96F]"
              >
                <Search className="h-4 w-4" aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              onClick={onOpenTray}
              className="inline-flex min-h-[36px] items-center gap-2 rounded-full bg-[#DFB96F] px-4 py-1.5 text-xs font-bold text-[#08130B] shadow-sm transition hover:bg-[#E7C88B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB96F] lg:hidden"
            >
              <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Cart</span>
              {trayCount > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#08130B] px-1.5 text-[10px] font-extrabold text-[#DFB96F]">
                  {trayCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Main Full-Page 2-Column Dark Forest Green Ordering Workbench */}
        <div className="mt-3 grid flex-1 grid-cols-1 items-stretch gap-4 lg:grid-cols-12">
          {/* LEFT 8-COL: Meal Category + Featured Dish Builder + Recommended Pairings */}
          <div className="flex flex-col justify-between rounded-[26px] border border-[#DFB96F]/20 bg-[#0D1C11]/95 p-4 shadow-[0_24px_54px_-22px_rgba(0,0,0,0.72)] sm:p-5 lg:col-span-8">
            <div>
              {/* Meal Category Header + Filter Toggle */}
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold tracking-tight text-[#FAF6EC] sm:text-lg">
                    Meal Category
                  </h2>
                  <p className="text-xs text-[#A3B6A9]">
                    {activeCategoryMeta.label} · {filteredItems.length}{' '}
                    {filteredItems.length === 1 ? 'dish' : 'dishes'} available
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowFilterRow((prev) => !prev)}
                    aria-label="Toggle quick tag filters"
                    aria-expanded={showFilterRow}
                    className={`flex h-9 w-9 items-center justify-center rounded-full border transition ${
                      showFilterRow || activeFilter !== 'all'
                        ? 'border-[#DFB96F]/60 bg-[#DFB96F]/18 text-[#DFB96F]'
                        : 'border-white/15 bg-[#08130B]/75 text-[#DFB96F] hover:border-[#DFB96F]/50'
                    }`}
                  >
                    <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Optional Quick Filter Tag Row */}
              {showFilterRow && (
                <div className="mt-3 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                  {QUICK_FILTERS.map((tag) => {
                    const active = activeFilter === tag.id;
                    return (
                      <button
                        key={tag.id}
                        type="button"
                        onClick={() => setActiveFilter(tag.id)}
                        className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                          active
                            ? 'bg-[#DFB96F] text-[#08130B]'
                            : 'bg-[#08130B]/70 text-[#C8D6CD] hover:bg-[#162719]'
                        }`}
                      >
                        {tag.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Horizontal Pill Strip to Switch Featured Dish */}
              <div className="relative mt-3">
                <div
                  onWheel={(e) => {
                    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                      e.currentTarget.scrollLeft += e.deltaY;
                    }
                  }}
                  className="flex items-center gap-2 overflow-x-auto pb-0.5 pr-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                >
                  {filteredItems.length > 0 ? (
                    filteredItems.map((item) => {
                      const isSelected = featuredDish?.id === item.id;
                      const itemSoldOut = soldOutSet.has(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setFeaturedDishId(item.id)}
                          className={`min-h-[32px] shrink-0 whitespace-nowrap rounded-full px-3.5 py-1 text-xs font-semibold transition-all ${
                            isSelected
                              ? 'bg-[#DFB96F] text-[#08130B] shadow-sm'
                              : itemSoldOut
                              ? 'border border-rose-400/30 bg-[#08130B]/60 text-[#9EB2A6] line-through opacity-75 hover:border-rose-400/55'
                              : 'border border-white/10 bg-[#08130B]/75 text-[#D2DFD6] hover:border-[#DFB96F]/40 hover:text-[#FAF6EC]'
                          }`}
                        >
                          {item.name}
                          {itemSoldOut ? ' · Sold Out' : ''}
                        </button>
                      );
                    })
                  ) : (
                    <div className="flex w-full items-center justify-between rounded-2xl border border-white/10 bg-[#08130B]/65 px-4 py-3 text-xs text-[#C6D5CB]">
                      <span>No dishes match &ldquo;{searchQuery}&rdquo;.</span>
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setActiveCategory('all');
                          setActiveFilter('all');
                        }}
                        className="font-bold text-[#DFB96F] underline"
                      >
                        Reset filters
                      </button>
                    </div>
                  )}
                </div>
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[#0D1C11] to-transparent"
                />
              </div>

              {/* Center Featured Dish Spotlight & Customizer */}
              {featuredDish && (
                <div className="mt-4 grid grid-cols-1 items-center gap-5 md:grid-cols-12">
                  {/* Sleek Minimal Luxury Circular Dish Showcase with Ambient Gold Halo */}
                  <div className="relative flex flex-col items-center justify-center md:col-span-5">
                    <div className="piyo-float-dish relative flex h-60 w-60 items-center justify-center sm:h-68 sm:w-68 xl:h-[300px] xl:w-[300px]">
                      {/* Soft Warm Ambient Champagne Spotlight */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -inset-5 rounded-full"
                        style={{
                          background:
                            'radial-gradient(circle, rgba(223,185,111,0.16) 0%, rgba(223,185,111,0.04) 54%, transparent 72%)',
                        }}
                      />

                      {/* Whisper-Fine Architectural Outer Halo Ring with Minimal Gold Cardinal Accents */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 rounded-full border border-[#DFB96F]/18"
                      >
                        <span className="absolute left-1/2 top-0 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#DFB96F]/65" />
                        <span className="absolute left-0 top-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#DFB96F]/40" />
                        <span className="absolute right-0 top-1/2 h-1 w-1 translate-x-1/2 -translate-y-1/2 rounded-full bg-[#DFB96F]/40" />
                      </div>

                      {/* Sleek Brushed-Gold Rim Dish Medallion */}
                      <div className="relative h-54 w-54 overflow-hidden rounded-full bg-[#08120A] ring-[1.5px] ring-[#DFB96F]/55 shadow-[0_28px_60px_-14px_rgba(0,0,0,0.85),0_0_44px_-14px_rgba(223,185,111,0.22)] sm:h-[252px] sm:w-[252px] xl:h-[276px] xl:w-[276px]">
                        <img
                          key={featuredDish.id}
                          src={featuredDish.image}
                          alt={featuredDish.name}
                          className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
                        />
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-inset ring-white/10"
                        />
                      </div>

                      {featuredDish.badge && (
                        <span className="absolute bottom-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#DFB96F]/40 bg-[#08120A]/90 px-3.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#E8CA88] shadow-[0_10px_24px_-6px_rgba(0,0,0,0.85)] backdrop-blur-md">
                          {featuredDish.badge}
                        </span>
                      )}
                    </div>

                    {/* Soft Levitation Ground Shadow synced with float */}
                    <div
                      aria-hidden="true"
                      className="piyo-float-shadow mt-3 h-3 w-44 rounded-full bg-black/60 blur-md sm:w-52"
                    />

                    <button
                      type="button"
                      onClick={() => onSelectDish && onSelectDish(featuredDish)}
                      className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-[#DFB96F]/18 bg-white/[0.03] px-3.5 py-1.5 text-[11px] font-medium text-[#B8CABD] transition hover:border-[#DFB96F]/45 hover:bg-[#DFB96F]/10 hover:text-[#FAF6EC]"
                    >
                      <Info className="h-3.5 w-3.5 text-[#DFB96F]/85" aria-hidden="true" />
                      <span>Ingredients &amp; prep · {featuredDish.prepTime}</span>
                    </button>
                  </div>

                  {/* Right Builder Controls: Title, Description, SIZE, BUILD YOUR MEAL, Qty + Split Add CTA */}
                  <div className="md:col-span-7">
                    <h3 className="font-serif text-3xl font-semibold leading-tight tracking-tight text-[#FAF6EC] sm:text-[2.25rem]">
                      {featuredDish.name}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#C9D7CE] sm:text-[13px] sm:leading-6">
                      {featuredDish.fullDesc || featuredDish.shortDesc}
                    </p>

                    {/* SIZE / Portion Pills */}
                    <div className="mt-3.5">
                      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#9EB2A6]">
                        Size / Serving
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-2">
                        {variants.map((variant, idx) => {
                          const active = idx === selectedVariantIdx;
                          return (
                            <button
                              key={variant.label}
                              type="button"
                              onClick={() => setSelectedVariantIdx(idx)}
                              className={`min-h-[34px] rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                                active
                                  ? 'bg-[#DFB96F] text-[#08130B] shadow-xs'
                                  : 'border border-dashed border-[#DFB96F]/30 bg-[#08130B]/60 text-[#D7E3DB] hover:border-[#DFB96F]/60'
                              }`}
                            >
                              {variant.label}
                              {variant.priceDelta > 0
                                ? ` (+${formatPeso(variant.priceDelta)})`
                                : ''}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* BUILD YOUR MEAL — 3 Square Dashed 3D Add-on Tiles */}
                    <div className="mt-3.5 max-w-[390px]">
                      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#9EB2A6]">
                        Build Your Meal
                      </p>
                      <div className="mt-2 grid grid-cols-3 gap-2.5 sm:gap-3">
                        {buildAddons.map((addon) => {
                          const checked = selectedAddonIds.includes(addon.id);
                          const addonImgSrc = getAddonImage(addon.id);
                          const is3dCutout = addonImgSrc.includes('-3d.');
                          return (
                            <button
                              key={addon.id}
                              type="button"
                              onClick={() => toggleAddon(addon.id)}
                              aria-pressed={checked}
                              className={`group relative flex flex-col items-center rounded-2xl border border-dashed px-2 pb-4 pt-2.5 text-center transition-all ${
                                checked
                                  ? 'border-[#DFB96F]/70 bg-[#152517] shadow-sm'
                                  : 'border-white/18 bg-[#08130B]/65 hover:border-[#DFB96F]/40'
                              }`}
                            >
                              <div
                                className={`flex h-12 w-12 items-center justify-center overflow-hidden rounded-full shadow-xs ${
                                  is3dCutout
                                    ? 'bg-[#FAF6EC] p-1'
                                    : 'border border-[#DFB96F]/45 bg-[#08120A]'
                                }`}
                              >
                                <img
                                  src={addonImgSrc}
                                  alt={addon.shortLabel}
                                  className={
                                    is3dCutout
                                      ? 'h-10 w-10 object-contain brightness-[1.03] contrast-[1.04] mix-blend-multiply transition-transform duration-300 group-hover:scale-105'
                                      : 'h-full w-full object-cover transition-transform duration-300 group-hover:scale-105'
                                  }
                                />
                              </div>
                              <span className="mt-1.5 line-clamp-1 text-[11px] font-semibold text-[#FAF6EC]">
                                {addon.shortLabel}
                              </span>
                              <span className="text-[10px] font-bold text-[#DFB96F]">
                                {addon.price > 0
                                  ? `+${formatPeso(addon.price)}`
                                  : 'Free'}
                              </span>

                              {/* Overlapping Bottom Circular Checkmark Badge */}
                              <span
                                aria-hidden="true"
                                className={`absolute -bottom-2.5 left-1/2 flex h-5 w-5 -translate-x-1/2 items-center justify-center rounded-full border transition-all ${
                                  checked
                                    ? 'border-[#DFB96F] bg-[#DFB96F] text-[#08130B]'
                                    : 'border-white/25 bg-[#08130B] text-[#9EB2A6]'
                                }`}
                              >
                                {checked ? (
                                  <Check className="h-3 w-3 stroke-[3]" />
                                ) : (
                                  <Plus className="h-3 w-3 stroke-[2.5]" />
                                )}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Stepper + Compact Split "₱Price | Add to order" Gold Pill CTA */}
                    <div className="mt-6 flex max-w-[390px] flex-wrap items-center gap-2.5">
                      {soldOutSet.has(featuredDish.id) ? (
                        <div className="inline-flex min-h-[40px] w-full items-center justify-center rounded-full border border-rose-400/40 bg-rose-500/15 px-5 py-2 text-xs font-bold uppercase tracking-wider text-rose-200">
                          Currently Sold Out Today at Km. 64 Kitchen
                        </div>
                      ) : (
                        <>
                          <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#08130B]/80 px-1.5 py-1">
                            <button
                              type="button"
                              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                              aria-label="Decrease quantity"
                              className="flex h-7 w-7 items-center justify-center rounded-full bg-[#162719] text-[#FAF6EC] transition hover:bg-[#DFB96F] hover:text-[#08130B]"
                            >
                              <Minus className="h-3 w-3" aria-hidden="true" />
                            </button>
                            <span className="min-w-[18px] text-center text-xs font-bold text-[#FAF6EC]">
                              {quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => setQuantity((q) => q + 1)}
                              aria-label="Increase quantity"
                              className="flex h-7 w-7 items-center justify-center rounded-full bg-[#162719] text-[#FAF6EC] transition hover:bg-[#DFB96F] hover:text-[#08130B]"
                            >
                              <Plus className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={handleAddFeaturedToOrder}
                            className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-3.5 rounded-full bg-[#DFB96F] px-5 py-2 text-xs font-bold text-[#08130B] shadow-lg transition hover:bg-[#E7C88B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB96F] active:scale-[0.99] sm:max-w-[260px] sm:text-[13px]"
                          >
                            <span className="tabular-nums">
                              {formatPeso(builderLineTotal)}
                            </span>
                            <span
                              className="h-3.5 w-px bg-[#08130B]/25"
                              aria-hidden="true"
                            />
                            <span>Add to order</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* RECOMMENDED PAIRINGS Strip (Bottom of Left Card) */}
            <div className="mt-5 border-t border-dashed border-[#DFB96F]/20 pt-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#9EB2A6]">
                Recommended Pairings
              </p>
              <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {recommendedPairings.map((pairing) => (
                  <div
                    key={pairing.id}
                    className="relative flex items-center gap-3 rounded-2xl border border-dashed border-[#DFB96F]/25 bg-[#08130B]/65 p-2.5 transition hover:border-[#DFB96F]/55"
                  >
                    <button
                      type="button"
                      onClick={() => handleCustomizeDish(pairing)}
                      className="h-12 w-12 shrink-0 overflow-hidden rounded-full border-2 border-[#DFB96F]/40 shadow-sm"
                      aria-label={`Inspect ${pairing.name}`}
                    >
                      <img
                        src={pairing.image}
                        alt={pairing.name}
                        className="h-full w-full object-cover"
                      />
                    </button>
                    <div className="min-w-0 flex-1 pr-6">
                      <button
                        type="button"
                        onClick={() => handleCustomizeDish(pairing)}
                        className="block truncate text-left text-xs font-bold text-[#FAF6EC] hover:text-[#DFB96F]"
                      >
                        {pairing.name}
                      </button>
                      <p className="truncate text-[10px] text-[#9BB0A1]">
                        {pairing.serving}
                      </p>
                      <p className="mt-0.5 text-xs font-extrabold text-[#DFB96F]">
                        {formatPeso(pairing.price)}
                      </p>
                    </div>
                    {soldOutSet.has(pairing.id) ? (
                      <span className="absolute bottom-2.5 right-2.5 rounded-full border border-rose-400/35 bg-rose-500/15 px-2 py-0.5 text-[9px] font-bold uppercase text-rose-200">
                        Sold Out
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onQuickAdd && onQuickAdd(pairing)}
                        aria-label={`Quick add ${pairing.name} to order`}
                        className="absolute bottom-2.5 right-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-[#DFB96F] text-[#08130B] shadow-xs transition hover:bg-[#E7C88B] active:scale-95"
                      >
                        <Plus className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* RIGHT 4-COL: Dark Forest Green "My Order" Panel */}
          <aside
            aria-label="My Order summary"
            className="flex flex-col justify-between rounded-[26px] border border-[#DFB96F]/20 bg-[#0D1C11]/95 p-5 shadow-[0_24px_54px_-22px_rgba(0,0,0,0.72)] sm:p-6 lg:col-span-4"
          >
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-lg font-bold tracking-tight text-[#FAF6EC]">
                  My Order
                </h3>
                <span className="text-xs font-medium text-[#9EB2A6]">
                  {trayItems.length}{' '}
                  {trayItems.length === 1 ? 'position' : 'positions'}
                </span>
              </div>

              {/* Order Items List */}
              {trayItems.length > 0 ? (
                <div className="mt-4 max-h-[300px] space-y-2.5 overflow-y-auto pr-1">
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
                        className="flex items-center gap-3 rounded-2xl border border-dashed border-[#DFB96F]/25 bg-[#08130B]/65 p-3"
                      >
                        <img
                          src={entry.dish.image}
                          alt={entry.dish.name}
                          className="h-13 w-13 shrink-0 rounded-full border-2 border-[#DFB96F]/40 object-cover shadow-xs"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-bold text-[#FAF6EC] sm:text-sm">
                            {entry.dish.name}
                          </p>
                          <p className="truncate text-[10px] text-[#9BB0A1]">
                            {entry.variantLabel}
                            {addonsNote}
                          </p>
                          <div className="mt-1.5 flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-[#DFB96F] sm:text-sm">
                              {formatPeso(entry.unitPrice * entry.quantity)}
                            </span>

                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateTrayQty &&
                                  onUpdateTrayQty(entry.key, entry.quantity + 1)
                                }
                                aria-label={`Add one more ${entry.dish.name}`}
                                className="flex h-6 w-6 items-center justify-center rounded-full bg-[#162719] text-[#FAF6EC] transition hover:bg-[#DFB96F] hover:text-[#08130B]"
                              >
                                <Plus className="h-3 w-3" aria-hidden="true" />
                              </button>
                              <span className="min-w-[14px] text-center text-xs font-bold text-[#FAF6EC]">
                                {entry.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateTrayQty &&
                                  onUpdateTrayQty(entry.key, entry.quantity - 1)
                                }
                                aria-label={`Remove one ${entry.dish.name}`}
                                className="flex h-6 w-6 items-center justify-center rounded-full bg-[#162719] text-[#FAF6EC] transition hover:bg-[#DFB96F] hover:text-[#08130B]"
                              >
                                <Minus className="h-3 w-3" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="mt-4 rounded-2xl border border-dashed border-[#DFB96F]/25 bg-[#08130B]/55 px-4 py-7 text-center">
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#162719] text-[#DFB96F]">
                    <ShoppingBag className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <p className="mt-3 text-sm font-bold text-[#FAF6EC]">
                    Your order tray is empty
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#A3B6A9]">
                    Customize any dish on the left and tap{' '}
                    <strong className="text-[#DFB96F]">Add to order</strong>, or
                    start with our Tagaytay favorites:
                  </p>
                  <button
                    type="button"
                    onClick={handleLoadPopularCombo}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#182A1B] px-4 py-2 text-xs font-bold text-[#DFB96F] ring-1 ring-[#DFB96F]/40 transition hover:bg-[#DFB96F] hover:text-[#08130B]"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Load PIYO Bestseller Set</span>
                  </button>
                </div>
              )}
            </div>

            <div>
              {/* PROMOCODE Row */}
              <div className="mt-5 border-y border-dashed border-[#DFB96F]/20 py-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#A9BEB0]">
                    Promocode
                  </span>

                  {promoObj ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DFB96F]/35 bg-[#162719] px-2.5 py-1 text-xs font-bold text-[#DFB96F]">
                      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#DFB96F] text-[9px] text-[#08130B]">
                        <Tag className="h-2.5 w-2.5" aria-hidden="true" />
                      </span>
                      <span>{promoObj.code}</span>
                      <button
                        type="button"
                        onClick={() => setAppliedPromoCode('')}
                        aria-label={`Remove promo code ${promoObj.code}`}
                        className="ml-0.5 rounded-full p-0.5 text-[#FAF6EC]/70 hover:bg-white/10 hover:text-[#FAF6EC]"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ) : (
                    <form
                      onSubmit={handleApplyPromo}
                      className="flex items-center gap-1.5"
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
                        className="w-24 rounded-full border border-[#DFB96F]/30 bg-[#08130B] px-2.5 py-1 text-xs font-semibold uppercase text-[#FAF6EC] placeholder-[#7C9384] focus:border-[#DFB96F] focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="rounded-full bg-[#DFB96F] px-2.5 py-1 text-[11px] font-bold text-[#08130B] hover:bg-[#E7C88B]"
                      >
                        Apply
                      </button>
                    </form>
                  )}
                </div>
                {promoError && (
                  <p className="mt-1.5 text-[11px] font-medium text-[#DFB96F]">
                    {promoError}
                  </p>
                )}
              </div>

              {/* Totals Breakdown */}
              <div className="mt-4 space-y-2 text-xs">
                <div className="flex items-center justify-between text-[#B7C7BD]">
                  <span className="font-semibold uppercase tracking-wide">
                    Discount
                  </span>
                  <span className="font-bold text-[#DFB96F]">
                    {promoObj && orderSubtotal > 0
                      ? `${promoObj.label} (-${formatPeso(discountAmount)})`
                      : promoObj
                      ? promoObj.label
                      : '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#B7C7BD]">
                  <span className="font-semibold uppercase tracking-wide">
                    {activeOrderType === 'Dine-In'
                      ? 'Dine-In Table Service'
                      : 'Store Pick-up (Km. 64)'}
                  </span>
                  <span className="font-bold text-[#FAF6EC]">
                    {orderSubtotal === 0 ? '—' : '₱0'}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-white/10 pt-3 text-sm">
                  <span className="font-extrabold uppercase tracking-wide text-[#FAF6EC]">
                    Total
                  </span>
                  <span className="text-lg font-extrabold tabular-nums text-[#DFB96F]">
                    {formatPeso(orderFinalTotal)}
                  </span>
                </div>
              </div>

              {/* Prominent Gold-on-Forest Checkout CTA */}
              <button
                type="button"
                onClick={onOpenTray}
                disabled={trayItems.length === 0}
                className="mt-5 min-h-[46px] w-full rounded-full bg-[#DFB96F] px-6 py-3 text-sm font-bold text-[#08130B] shadow-[0_14px_30px_-10px_rgba(223,185,111,0.45)] transition hover:bg-[#E7C88B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB96F] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
              >
                Proceed to Checkout
              </button>

              <a
                href={RESTAURANT_INFO.foodpandaUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-[#E21B70]/35 bg-[#E21B70]/12 px-4 py-2 text-[11px] font-bold text-[#FFD5E6] transition hover:border-[#E21B70]/65 hover:bg-[#E21B70]/22"
              >
                <span>Need Delivery? Order on Foodpanda</span>
                <ExternalLink className="h-3 w-3 shrink-0 text-[#FF6DA8]" />
              </a>
            </div>
          </aside>
        </div>
            </div>
          </div>,
          document.body
        )}
    </section>
  );
}
