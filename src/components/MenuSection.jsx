import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Search,
  X,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  Flame,
  MapPin,
  ChefHat,
  UtensilsCrossed,
  Leaf,
  Star,
  Clock,
  CupSoda,
  Coffee,
  Soup,
  Pizza,
  CakeSlice,
  Sparkles,
} from 'lucide-react';
import {
  MENU_CATEGORIES,
  MENU_ITEMS,
  QUICK_FILTERS,
} from '../data/menuData';
import { getDishStory } from '../data/dishStories';
import { RestaurantMenuBoard } from './RestaurantMenuModal';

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

function cleanDisplayOption(label) {
  return String(label || '')
    .replace(/\s*·\s*₱[\d,]+/g, '')
    .replace(/\s*\(₱[\d,]+\)/g, '')
    .trim();
}

function cleanPairingName(name) {
  return String(name || '')
    .replace(/\s*\(16 oz\)/gi, '')
    .replace(/\s*\(10"\)/g, '')
    .trim();
}

function getStageCutoutSrc(imagePath) {
  const match = String(imagePath || '').match(
    /\/images\/([^/]+)\.(?:jpg|jpeg|png|webp)$/i
  );
  if (!match) return imagePath;
  return `./images/cutouts/${match[1]}.webp?v=6`;
}

function getViewDishPhotoSrc(imagePath) {
  const match = String(imagePath || '').match(
    /\/images\/([^/]+)\.(?:jpg|jpeg|png|webp)$/i
  );
  if (!match) return null;
  return `./images/view-dish/${match[1]}.webp?v=1`;
}

const COMPACT_SQUARE_IDS = new Set([
  'batchoy-overload',
  'chicken-pesto-pasta',
  'truffle-mushroom-pizza',
  'hawaiian-pizza',
  'crispy-eggplant-sticks',
  'ube-cheesecake',
  'mashed-potato',
]);

const TALL_GLASS_IDS = new Set([
  'mango-dragon-swirl',
  'avocado-chill',
  'berry-burst',
  'melon-breeze',
  'mango-dream',
  'guyabano-glow',
  'cucumber-lemonade',
  'lemon-iced-tea',
  'coffee-spanish-latte',
]);

const COMPACT_BOTTLE_IDS = new Set(['canned-soda', 'bottled-water']);

const HOT_COFFEE_MUG_IDS = new Set([
  'coffee-americano',
  'coffee-latte',
  'coffee-cappuccino',
]);

function getDishStageGeometry(dish) {
  if (!dish) {
    return {
      isTall: false,
      dishStyle: { bottom: '28.5%', width: '88%', maxHeight: '54%' },
      shadowStyle: { bottom: '24.5%', width: '72%', height: '18%' },
      steam: false,
    };
  }

  const { id, category } = dish;

  if (TALL_GLASS_IDS.has(id)) {
    return {
      isTall: true,
      dishStyle: { bottom: '30.5%', height: '54%', width: 'auto', maxWidth: '46%' },
      shadowStyle: { bottom: '28%', width: '36%', height: '11%' },
      steam: false,
    };
  }

  if (COMPACT_BOTTLE_IDS.has(id)) {
    return {
      isTall: true,
      dishStyle: { bottom: '31%', height: '45%', width: 'auto', maxWidth: '46%' },
      shadowStyle: { bottom: '28.5%', width: '38%', height: '11%' },
      steam: false,
    };
  }

  if (HOT_COFFEE_MUG_IDS.has(id)) {
    return {
      isTall: false,
      dishStyle: { bottom: '31%', width: '64%', maxHeight: '44%' },
      shadowStyle: { bottom: '28%', width: '48%', height: '13%' },
      steam: true,
      steamTop: '17%',
    };
  }

  if (COMPACT_SQUARE_IDS.has(id)) {
    return {
      isTall: false,
      dishStyle: { bottom: '28.5%', width: '77%', maxHeight: '52%' },
      shadowStyle: { bottom: '24.5%', width: '66%', height: '17%' },
      steam: category === 'soups' || category === 'pasta-pizza',
      steamTop: '12%',
    };
  }

  if (category === 'soups') {
    return {
      isTall: false,
      dishStyle: { bottom: '28.5%', width: '89%', maxHeight: '54%' },
      shadowStyle: { bottom: '24.5%', width: '73%', height: '18%' },
      steam: true,
      steamTop: '11%',
    };
  }

  return {
    isTall: false,
    dishStyle: { bottom: '28.5%', width: '84%', maxHeight: '52%' },
    shadowStyle: { bottom: '24.5%', width: '70%', height: '17%' },
    steam:
      category === 'grill' ||
      category === 'pasta-pizza' ||
      id === 'garlic-rice-side' ||
      id === 'plain-rice-side',
    steamTop: '13%',
  };
}

function getRecommendedPairings(dish) {
  const byCategory = {
    soups: ['plain-rice-side', 'laswa-soup', 'cucumber-lemonade', 'bacolod-chicken-inasal'],
    grill: ['garlic-rice-side', 'atchara-side', 'mango-dragon-swirl', 'bacolod-cansi'],
    'pasta-pizza': ['piyo-savory-wings', 'crispy-eggplant-sticks', 'avocado-chill', 'coffee-spanish-latte'],
    appetizers: ['bacolod-chicken-inasal', 'bacolod-cansi', 'cucumber-lemonade', 'garlic-rice-side'],
    desserts: ['coffee-spanish-latte', 'coffee-americano', 'mango-dragon-swirl', 'coffee-latte'],
    drinks: ['bacolod-cansi', 'bacolod-chicken-inasal', 'cheesy-beef-lumpia', 'pork-adobo-pizza'],
    coffee: ['biscoff-cheesecake', 'triple-chocolate-cheesecake', 'daing-na-bangus-silog', 'ube-cheesecake'],
    sides: ['bacolod-cansi', 'bacolod-chicken-inasal', 'crispy-pata', 'sizzling-pork-sisig'],
  };

  const preferredIds = byCategory[dish?.category] || [
    'plain-rice-side',
    'laswa-soup',
    'cucumber-lemonade',
  ];
  const picks = preferredIds
    .map((id) => MENU_ITEMS.find((m) => m.id === id))
    .filter((m) => m && m.id !== dish?.id);

  for (const candidate of MENU_ITEMS) {
    if (picks.length >= 3) break;
    if (
      candidate.id !== dish?.id &&
      !picks.some((p) => p.id === candidate.id)
    ) {
      picks.push(candidate);
    }
  }
  return picks.slice(0, 3);
}

function getPairingIcon(dish) {
  if (!dish) return Sparkles;
  if (dish.id === 'laswa-soup' || dish.id === 'atchara-side' || dish.id === 'vegetable-lumpia') {
    return Leaf;
  }
  switch (dish.category) {
    case 'soups':
    case 'sides':
      return Soup;
    case 'grill':
      return Flame;
    case 'pasta-pizza':
      return Pizza;
    case 'desserts':
      return CakeSlice;
    case 'drinks':
      return CupSoda;
    case 'coffee':
      return Coffee;
    default:
      return Sparkles;
  }
}

function ScrollableEditorialRail({
  children,
  fadeFrom = '#0B2116',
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
    <div className={`relative flex min-w-0 flex-1 items-center gap-1.5 ${className}`}>
      {canLeft && (
        <button
          type="button"
          onClick={() => nudge(-1)}
          aria-label="Scroll left"
          className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#BEA55F]/35 bg-[#071B12]/95 text-[#D6B65F] transition hover:border-[#D6B65F] hover:text-[#F3F0E5]"
        >
          <ChevronLeft className="h-3 w-3" aria-hidden="true" />
        </button>
      )}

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
        className="min-w-0 flex-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </div>

      {canRight && (
        <button
          type="button"
          onClick={() => nudge(1)}
          aria-label="Scroll right"
          className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#BEA55F]/35 bg-[#071B12]/95 text-[#D6B65F] transition hover:border-[#D6B65F] hover:text-[#F3F0E5]"
        >
          <ChevronRight className="h-3 w-3" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export function MenuSection({ onSelectDish }) {
  const [activeCategory, setActiveCategory] = useState('soups');
  const [activeFilter, setActiveFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchInput, setShowSearchInput] = useState(false);
  const [showFilterRow, setShowFilterRow] = useState(false);
  const [menuView, setMenuView] = useState('board'); // 'board' = Menu landing view, 'customize' = Full-screen Dish Details Page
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

  // Lock background page scrolling while browsing a full-screen portal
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
  const [studioFallbackIds, setStudioFallbackIds] = useState(() => new Set());
  const rightPanelRef = useRef(null);
  const portalRootRef = useRef(null);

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
    if (rightPanelRef.current) {
      rightPanelRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
    if (portalRootRef.current) {
      portalRootRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [featuredDish?.id]);

  const featuredIndex = Math.max(
    0,
    filteredItems.findIndex((item) => item.id === featuredDish?.id)
  );

  const stepFeaturedDish = useCallback(
    (delta) => {
      if (filteredItems.length <= 1) return;
      const nextIdx =
        (featuredIndex + delta + filteredItems.length) % filteredItems.length;
      setFeaturedDishId(filteredItems[nextIdx].id);
    },
    [featuredIndex, filteredItems]
  );

  // Keyboard support inside Dish Details page: Escape to exit, Left/Right arrows to browse dishes
  useEffect(() => {
    if (menuView !== 'customize') return undefined;
    const onKey = (e) => {
      if (document.querySelector('[role="dialog"][aria-label$=" details"]')) {
        return;
      }
      const tag = e.target?.tagName;
      if (e.key === 'Escape') {
        setMenuView('board');
        return;
      }
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepFeaturedDish(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepFeaturedDish(-1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuView, stepFeaturedDish]);

  const variants = featuredDish?.variants?.length
    ? featuredDish.variants
    : [{ label: featuredDish?.serving || 'Standard' }];
  const activeVariant = variants[selectedVariantIdx] || variants[0];
  const dishStory = useMemo(() => getDishStory(featuredDish), [featuredDish]);
  const recommendedPairings = useMemo(
    () => getRecommendedPairings(featuredDish),
    [featuredDish]
  );
  const stageGeometry = useMemo(
    () => getDishStageGeometry(featuredDish),
    [featuredDish]
  );
  const studioPhotoSrc = useMemo(
    () => (featuredDish ? getViewDishPhotoSrc(featuredDish.image) : null),
    [featuredDish]
  );
  const useWholeStudioPhoto = Boolean(
    featuredDish && studioPhotoSrc && !studioFallbackIds.has(featuredDish.id)
  );

  const handleInspectDish = (dish) => {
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
        onSelectDish={onSelectDish}
        onCustomizeDish={handleInspectDish}
      />

      {menuView === 'customize' &&
        createPortal(
          <div
            ref={portalRootRef}
            className="piyo-portal-in fixed inset-0 z-[46] flex flex-col overflow-y-auto bg-[#071B12] text-[#F3F0E5] md:flex-row md:overflow-hidden"
            onWheel={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={featuredDish ? `${featuredDish.name} — PIYO Dish Details` : 'PIYO Dish Details'}
          >
            {/* LEFT PANEL (44% Desktop / 40% Tablet / 45vh Mobile): Seamless 3:4 Editorial Marble & Walnut Trivet Studio Photograph */}
            <div
              className="relative h-[45vh] min-h-[360px] w-full shrink-0 overflow-hidden bg-[#06140D] md:h-full md:w-[40%] lg:w-[44%]"
              style={{ containerType: 'size' }}
            >
              {useWholeStudioPhoto ? (
                <img
                  key={`studio-${featuredDish.id}`}
                  src={studioPhotoSrc}
                  alt={`${featuredDish.name} — PIYO Grill & Restaurant Tagaytay`}
                  onError={() => {
                    setStudioFallbackIds((prev) => {
                      if (prev.has(featuredDish.id)) return prev;
                      const next = new Set(prev);
                      next.add(featuredDish.id);
                      return next;
                    });
                  }}
                  className="piyo-page-fade h-full w-full select-none object-cover object-center"
                  draggable={false}
                />
              ) : (
                <>
                  {/* Seamless ambient fill behind locked 3:4 stage (fallback only if a studio shot is unavailable) */}
                  <img
                    src="./images/view-dish-marble-stage.webp"
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-full w-full scale-110 select-none object-cover object-center opacity-70 blur-[10px]"
                    draggable={false}
                  />

                  {/* Locked 3:4 Coordinate Stage Fallback */}
                  <div
                    className="pointer-events-none absolute left-1/2 top-[48%] -translate-x-1/2 -translate-y-1/2 select-none md:top-1/2 md:max-lg:[mask-image:linear-gradient(to_bottom,transparent_0%,black_12%,black_88%,transparent_100%)]"
                    style={{
                      width: 'min(max(100cqw, calc(100cqh * 0.75)), 108cqw)',
                      aspectRatio: '3 / 4',
                    }}
                  >
                    <picture>
                      <source srcSet="./images/view-dish-marble-stage.webp" type="image/webp" />
                      <img
                        src="./images/view-dish-marble-stage.jpg"
                        alt=""
                        aria-hidden="true"
                        className="h-full w-full object-cover"
                        draggable={false}
                      />
                    </picture>

                    {featuredDish && (
                      <>
                        <div
                          aria-hidden="true"
                          className="absolute left-1/2 -translate-x-1/2 rounded-[50%]"
                          style={{
                            bottom: stageGeometry.shadowStyle.bottom,
                            width: stageGeometry.shadowStyle.width,
                            height: stageGeometry.shadowStyle.height,
                            background:
                              'radial-gradient(ellipse at 50% 52%, rgba(3, 10, 6, 0.92) 0%, rgba(4, 12, 7, 0.72) 48%, rgba(4, 12, 7, 0.24) 76%, transparent 100%)',
                            filter: 'blur(4px)',
                          }}
                        />
                        <div
                          aria-hidden="true"
                          className="absolute left-1/2 -translate-x-1/2 rounded-[50%]"
                          style={{
                            bottom: `calc(${stageGeometry.shadowStyle.bottom} + 1.8%)`,
                            width: `calc(${stageGeometry.shadowStyle.width} * 0.76)`,
                            height: `calc(${stageGeometry.shadowStyle.height} * 0.56)`,
                            background:
                              'radial-gradient(ellipse at 50% 50%, rgba(2, 7, 4, 0.96) 0%, rgba(3, 9, 5, 0.65) 60%, transparent 100%)',
                            filter: 'blur(3px)',
                          }}
                        />
                        <img
                          key={featuredDish.id}
                          src={getStageCutoutSrc(featuredDish.image)}
                          alt={`${featuredDish.name} — PIYO Grill & Restaurant Tagaytay`}
                          onError={(e) => {
                            const img = e.currentTarget;
                            if (img.dataset.fallbackApplied) return;
                            img.dataset.fallbackApplied = '1';
                            img.src = featuredDish.image;
                          }}
                          className="piyo-page-fade absolute left-1/2 -translate-x-1/2 object-contain"
                          style={{
                            ...stageGeometry.dishStyle,
                            filter:
                              'drop-shadow(0 16px 18px rgba(3, 10, 6, 0.78)) contrast(1.03) saturate(1.04)',
                          }}
                          draggable={false}
                        />
                      </>
                    )}
                  </div>
                </>
              )}

              {/* Subtle Editorial Edge Blending Vignettes (keeps marble, leaves & dish vibrant) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(6,20,13,0.52) 0%, rgba(6,20,13,0.06) 18%, transparent 42%, transparent 76%, rgba(6,20,13,0.62) 100%)',
                }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-0 hidden w-12 md:block"
                style={{
                  background:
                    'linear-gradient(to right, transparent 0%, rgba(7,27,18,0.44) 100%)',
                }}
              />

              {/* Top Overlay Bar: Outlined "< Menu" | PIYO. wordmark (Left) + Subtle Gold Slide Counter (Right) */}
              <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-3 px-4 pt-[max(0.9rem,env(safe-area-inset-top))] sm:px-5 lg:px-7 lg:pt-6">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleBackToMenuBoard}
                    className="group inline-flex h-9 items-center gap-1.5 rounded-full border border-[#BEA55F]/45 bg-[#071B12]/52 px-3.5 text-xs font-medium tracking-wide text-[#F3F0E5] backdrop-blur-md transition hover:border-[#D6B65F] hover:bg-[#0B2116]/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D6B65F] lg:px-4"
                  >
                    <ChevronLeft
                      className="h-3.5 w-3.5 text-[#D6B65F] transition-transform duration-200 group-hover:-translate-x-0.5"
                      aria-hidden="true"
                    />
                    <span>Menu</span>
                  </button>
                  <span aria-hidden="true" className="h-4.5 w-px bg-[#BEA55F]/40" />
                  <span className="font-serif text-[1.25rem] font-semibold tracking-[0.04em] text-[#F3F0E5] drop-shadow-sm sm:text-[1.4rem] [font-variation-settings:'SOFT'_15,'WONK'_0]">
                    PIYO<span className="text-[#D6B65F]">.</span>
                  </span>
                </div>

                <span className="font-serif text-xs italic tracking-[0.16em] tabular-nums text-[#D6B65F]/95 drop-shadow-[0_1px_6px_rgba(0,0,0,0.75)]">
                  {String(featuredIndex + 1).padStart(2, '0')} /{' '}
                  {String(Math.max(1, filteredItems.length)).padStart(2, '0')}
                </span>
              </div>

              {/* Left / Right Circular Navigation Arrows */}
              {filteredItems.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => stepFeaturedDish(-1)}
                    aria-label="Previous dish"
                    className="absolute left-3.5 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-[#BEA55F]/55 bg-[#071B12]/48 text-[#F3F0E5] backdrop-blur-md transition hover:border-[#D6B65F] hover:bg-[#0B2116]/88 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D6B65F] sm:left-4.5 sm:h-11 sm:w-11"
                  >
                    <ChevronLeft className="h-4.5 w-4.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepFeaturedDish(1)}
                    aria-label="Next dish"
                    className="absolute right-3.5 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-[#BEA55F]/55 bg-[#071B12]/48 text-[#F3F0E5] backdrop-blur-md transition hover:border-[#D6B65F] hover:bg-[#0B2116]/88 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D6B65F] sm:right-4.5 sm:h-11 sm:w-11"
                  >
                    <ChevronRight className="h-4.5 w-4.5" aria-hidden="true" />
                  </button>
                </>
              )}

              {/* Bottom Overlay Pills: Dish Card & Prep Time (Left) + Category Pill (Right) */}
              {featuredDish && (
                <div className="absolute inset-x-0 bottom-0 z-20 flex items-center justify-between gap-2 px-3.5 pb-3.5 sm:px-5 sm:pb-4.5 lg:gap-3 lg:px-7 lg:pb-6">
                  <button
                    type="button"
                    onClick={() => onSelectDish && onSelectDish(featuredDish)}
                    className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-[#BEA55F]/42 bg-[#071B12]/66 px-3 py-1.5 text-[10.5px] font-medium text-[#F3F0E5] backdrop-blur-md transition hover:border-[#D6B65F] hover:bg-[#0B2116]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D6B65F] lg:gap-2 lg:px-3.5 lg:text-[11.5px]"
                  >
                    <Clock className="h-3.5 w-3.5 shrink-0 text-[#D6B65F]" aria-hidden="true" />
                    <span className="truncate">
                      Dish card &amp; details{featuredDish.prepTime ? ` · ${featuredDish.prepTime}` : ''}
                    </span>
                  </button>

                  <span className="shrink-0 rounded-full border border-[#BEA55F]/45 bg-[#071B12]/66 px-3 py-1.5 text-[9.5px] font-semibold uppercase tracking-[0.16em] text-[#D6B65F] backdrop-blur-md lg:px-4 lg:text-[10.5px] lg:tracking-[0.18em]">
                    {activeCategoryMeta.label}
                  </span>
                </div>
              )}
            </div>

            {/* RIGHT PANEL (56% Desktop / 60% Tablet / Full-Width Mobile): Deep Forest Editorial Dish Dossier */}
            <div
              ref={rightPanelRef}
              className="flex min-h-0 flex-1 flex-col text-[#F3F0E5] md:h-full md:overflow-y-auto md:border-l md:border-[#BEA55F]/25"
              style={{
                background:
                  'radial-gradient(ellipse 88% 62% at 52% 24%, #132C1D 0%, #0B2015 54%, #071910 100%)',
              }}
            >
              {/* Two-Level Sticky Navigation Header */}
              <div className="sticky top-0 z-20 shrink-0 bg-[#0B2015]/96 backdrop-blur-md">
                {/* Level 1: Primary Category Navigation + Circular Search Button */}
                <div className="flex items-center justify-between gap-2.5 border-b border-[#BEA55F]/18 px-4 py-2 sm:px-6 lg:px-7">
                  <ScrollableEditorialRail fadeFrom="#0B2015" activeKey={activeCategory}>
                    <div
                      className="flex w-max items-center gap-3.5 xl:gap-4.5"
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
                            }}
                            className={`relative shrink-0 whitespace-nowrap py-1.5 text-[12px] xl:text-[12.5px] transition-colors focus-visible:outline-none ${
                              isActive
                                ? 'font-semibold text-[#F3F0E5]'
                                : 'font-medium text-[#8E9F90] hover:text-[#F3F0E5]'
                            }`}
                          >
                            <span>{tab.label}</span>
                            <span
                              aria-hidden="true"
                              className={`absolute inset-x-0 -bottom-[9px] h-[2px] rounded-full bg-[#D6B65F] transition-all duration-300 ${
                                isActive ? 'scale-x-100 opacity-100' : 'scale-x-0 opacity-0'
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </ScrollableEditorialRail>

                  <div className="flex shrink-0 items-center">
                    {showSearchInput ? (
                      <div className="relative flex items-center">
                        <Search
                          className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#D6B65F]"
                          aria-hidden="true"
                        />
                        <input
                          type="search"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Search dishes…"
                          aria-label="Search menu dishes"
                          autoFocus
                          className="h-8 w-36 rounded-full border border-[#BEA55F]/35 bg-[#071B12] pl-8 pr-7 text-xs text-[#F3F0E5] placeholder-[#89998B] focus:border-[#D6B65F] focus:outline-none sm:w-44"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setSearchQuery('');
                            setShowSearchInput(false);
                          }}
                          aria-label="Close menu search"
                          className="absolute right-2 rounded-full p-0.5 text-[#89998B] hover:text-[#F3F0E5]"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setShowSearchInput(true)}
                        aria-label="Search dishes"
                        className="flex h-8 w-8 items-center justify-center rounded-full border border-[#BEA55F]/32 bg-[#071B12]/70 text-[#D6B65F] transition hover:border-[#D6B65F] hover:bg-[#10291C] hover:text-[#F3F0E5]"
                      >
                        <Search className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Level 2: Secondary Dish Navigation + Filter Control */}
                <div className="flex items-center justify-between gap-2.5 border-b border-[#BEA55F]/15 bg-[#081A10]/96 px-4 py-1.5 sm:px-6 lg:px-7">
                  <ScrollableEditorialRail fadeFrom="#081A10" activeKey={featuredDish?.id}>
                    <div className="flex w-max items-center gap-3 xl:gap-3.5">
                      {filteredItems.length > 0 ? (
                        filteredItems.map((item) => {
                          const isSelected = featuredDish?.id === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              data-active={isSelected ? 'true' : undefined}
                              onClick={() => setFeaturedDishId(item.id)}
                              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap py-0.5 text-[11.5px] xl:text-[12px] transition-colors ${
                                isSelected
                                  ? 'font-semibold text-[#F3F0E5]'
                                  : 'font-normal text-[#89998B] hover:text-[#F3F0E5]'
                              }`}
                            >
                              {isSelected && (
                                <span
                                  aria-hidden="true"
                                  className="h-1.5 w-1.5 rounded-full bg-[#D6B65F]"
                                />
                              )}
                              <span>{item.name}</span>
                            </button>
                          );
                        })
                      ) : (
                        <div className="flex w-full items-center gap-3 py-0.5 text-xs text-[#B7C1B5]">
                          <span>No dishes match &ldquo;{searchQuery}&rdquo;.</span>
                          <button
                            type="button"
                            onClick={() => {
                              setSearchQuery('');
                              setActiveCategory('all');
                              setActiveFilter('all');
                            }}
                            className="font-semibold text-[#D6B65F] underline underline-offset-4"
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
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1 text-[11.5px] font-medium transition ${
                      showFilterRow || activeFilter !== 'all'
                        ? 'bg-[#D6B65F]/15 text-[#D6B65F] ring-1 ring-[#BEA55F]/35'
                        : 'text-[#B7C1B5] hover:bg-[#10291C] hover:text-[#F3F0E5]'
                    }`}
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5 text-[#D6B65F]" aria-hidden="true" />
                    <span className="hidden sm:inline">Filter</span>
                  </button>
                </div>

                {showFilterRow && (
                  <div className="flex items-center gap-5 overflow-x-auto border-b border-[#BEA55F]/15 bg-[#0D2318] px-4 py-2 no-scrollbar sm:px-6 lg:px-7">
                    {QUICK_FILTERS.map((tag) => {
                      const active = activeFilter === tag.id;
                      return (
                        <button
                          key={tag.id}
                          type="button"
                          onClick={() => setActiveFilter(tag.id)}
                          className={`shrink-0 border-b pb-0.5 text-xs transition ${
                            active
                              ? 'border-[#D6B65F] font-semibold text-[#F3F0E5]'
                              : 'border-transparent font-medium text-[#89998B] hover:text-[#F3F0E5]'
                          }`}
                        >
                          {tag.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Centered Editorial Content Container (~750px max-width, 6–7% horizontal padding) */}
              <div className="mx-auto flex w-full max-w-[750px] flex-1 flex-col justify-between px-5 py-4 sm:px-7 md:px-[6%] lg:px-[6.5%] lg:py-5">
                {featuredDish && dishStory && (
                  <div
                    key={featuredDish.id}
                    className="piyo-page-fade flex flex-1 flex-col justify-between gap-3.5"
                  >
                    <div className="space-y-3.5">
                      {/* 5. Dish Title & Right-Stacked Metadata Badges */}
                      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
                        <div className="min-w-0">
                          <p className="flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.2em] text-[#D6B65F]">
                            <span aria-hidden="true" className="h-px w-4 bg-[#A88D4C]" />
                            <span>
                              {featuredDish.badge || activeCategoryMeta.label}
                              {featuredDish.prepTime ? ` · ${featuredDish.prepTime}` : ''}
                            </span>
                          </p>
                          <h2 className="mt-1 font-serif text-[2.2rem] font-normal leading-[1.03] tracking-[-0.015em] text-[#F3F0E5] sm:text-[2.65rem] xl:text-[3.05rem] [font-variation-settings:'SOFT'_15,'WONK'_0]">
                            {featuredDish.name}
                          </h2>
                        </div>

                        {/* Right-Stacked Outlined Badges (Spice + Origin) */}
                        <div className="flex flex-wrap items-start gap-1.5 sm:flex-col sm:items-end sm:gap-1.5">
                          {featuredDish.spiceLevel && featuredDish.spiceLevel !== 'None' && (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#BEA55F]/50 bg-[#0F2418]/90 px-3.5 py-1 text-[11px] font-medium text-[#F3F0E5]">
                              <Flame className="h-3.5 w-3.5 shrink-0 text-[#D6B65F]" aria-hidden="true" />
                              <span>{featuredDish.spiceLevel}</span>
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#BEA55F]/60 bg-[#23321F]/80 px-3.5 py-1 text-[11px] font-medium text-[#F3F0E5]">
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#D6B65F]" aria-hidden="true" />
                            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#D6B65F]">
                              Originated:
                            </span>
                            <span>{dishStory.origin}</span>
                          </span>
                        </div>
                      </div>

                      {/* 6. Dish Story Card with Delicate Top Gold Glint */}
                      <div className="relative overflow-hidden rounded-[16px] border border-[#BEA55F]/28 bg-gradient-to-b from-[#173021]/90 to-[#11261A]/84 px-5 py-4 sm:px-5.5 sm:py-4.5">
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-[#D6B65F]/75 to-transparent"
                        />

                        {/* Section A: What It Is & Where It Originated */}
                        <div>
                          <h3 className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#D6B65F]">
                            <ChefHat className="h-3.5 w-3.5 shrink-0 text-[#D6B65F]" aria-hidden="true" />
                            <span>What It Is &amp; Where It Originated</span>
                          </h3>
                          <p className="mt-1.5 text-[13.5px] leading-[1.56] text-[#ECECE4] sm:text-[14px]">
                            {dishStory.whatItIs}
                          </p>
                        </div>

                        <div
                          aria-hidden="true"
                          className="my-3 h-px w-full bg-[#BEA55F]/16"
                        />

                        {/* Section B: From the PIYO Kitchen */}
                        <div>
                          <h3 className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#D6B65F]">
                            <UtensilsCrossed className="h-3.5 w-3.5 shrink-0 text-[#D6B65F]" aria-hidden="true" />
                            <span>From the PIYO Kitchen · Km. 64 Tagaytay</span>
                          </h3>
                          <p className="mt-1.5 text-[13.5px] leading-[1.56] text-[#DCE3DA] sm:text-[14px]">
                            {dishStory.piyoWay}
                          </p>
                        </div>
                      </div>

                      {/* 7 & 8. Serving Style + Crafted With Ingredient Tags */}
                      <div className="space-y-2.5 pt-0.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D6B65F]">
                            <Soup className="h-3.5 w-3.5 shrink-0 text-[#D6B65F]" aria-hidden="true" />
                            <span>Serving &amp; Styles</span>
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
                                    className={`rounded-full px-3.5 py-1 text-[11.5px] transition ${
                                      active
                                        ? 'border border-[#D6B65F] bg-[#142E20] font-semibold text-[#F3F0E5]'
                                        : 'border border-[#BEA55F]/32 bg-[#0B2015]/80 font-medium text-[#B7C1B5] hover:border-[#D6B65F]/65 hover:text-[#F3F0E5]'
                                    }`}
                                  >
                                    {cleanDisplayOption(variant.label)}
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <span className="rounded-full border border-[#BEA55F]/38 bg-[#0B2015]/85 px-4 py-1 text-[11.5px] font-medium text-[#F3F0E5]">
                              {cleanDisplayOption(activeVariant.label)}
                            </span>
                          )}
                        </div>

                        {featuredDish.ingredients?.length > 0 && (
                          <div>
                            <h3 className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D6B65F]">
                              <Leaf className="h-3.5 w-3.5 shrink-0 text-[#D6B65F]" aria-hidden="true" />
                              <span>Crafted With</span>
                            </h3>
                            <div className="mt-2 flex flex-wrap gap-2">
                              {featuredDish.ingredients.map((ingredient) => (
                                <span
                                  key={ingredient}
                                  className="rounded-full border border-[#BEA55F]/32 bg-[#0A1E13]/80 px-3.5 py-1 text-[12px] font-normal text-[#E6E8E0] transition hover:border-[#D6B65F]/65 hover:bg-[#10291C] hover:text-[#F3F0E5]"
                                >
                                  {ingredient}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* 9. PIYO Diner Notes — Equal-Height 3-Column Testimonial Grid */}
                      {dishStory.reviews?.length > 0 && (
                        <div className="pt-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D6B65F]">
                              <Star className="h-3.5 w-3.5 shrink-0 text-[#D6B65F]" aria-hidden="true" />
                              <span>PIYO Diner Notes</span>
                            </h3>
                            <div
                              className="flex items-center gap-0.5"
                              aria-label="5 out of 5 stars"
                            >
                              {[...Array(5)].map((_, i) => (
                                <Star
                                  key={i}
                                  className="h-3 w-3 fill-[#D6B65F] text-[#D6B65F]"
                                  aria-hidden="true"
                                />
                              ))}
                            </div>
                          </div>

                          <div
                            className={`mt-2 grid gap-2.5 ${
                              dishStory.reviews.length === 1
                                ? 'grid-cols-1'
                                : dishStory.reviews.length === 2
                                ? 'grid-cols-1 sm:grid-cols-2'
                                : 'grid-cols-1 sm:grid-cols-3'
                            }`}
                          >
                            {dishStory.reviews.slice(0, 3).map((rev, idx) => (
                              <blockquote
                                key={`${featuredDish.id}-rev-${idx}`}
                                className="flex h-full flex-col justify-between rounded-[14px] border border-[#BEA55F]/24 bg-[#0B1E14]/82 px-3.5 py-3"
                              >
                                <p className="text-[12px] italic leading-[1.46] text-[#E6E8E0]">
                                  &ldquo;{rev.quote}&rdquo;
                                </p>
                                <footer className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5">
                                  <span className="text-[10.5px] font-medium text-[#A8B4A7]">
                                    &mdash; {rev.author}
                                  </span>
                                  <span className="rounded-full border border-[#BEA55F]/55 bg-[#1B2A1B]/70 px-2 py-[2px] text-[8.5px] font-semibold uppercase tracking-[0.09em] text-[#D6B65F]">
                                    {rev.tag}
                                  </span>
                                </footer>
                              </blockquote>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 10. Also Pairs Beautifully — 3 Sleek Clickable Pairing Pills */}
                    <div className="border-t border-[#BEA55F]/18 pt-3">
                      <h3 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D6B65F]">
                        Also Pairs Beautifully
                      </h3>
                      <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                        {recommendedPairings.map((pairing) => {
                          const PairIcon = getPairingIcon(pairing);
                          return (
                            <button
                              key={pairing.id}
                              type="button"
                              onClick={() => handleInspectDish(pairing)}
                              className="group flex items-center gap-2.5 rounded-full border border-[#BEA55F]/30 bg-[#0B1F15]/88 px-3.5 py-1.5 text-left text-[12px] font-medium text-[#F3F0E5] transition hover:border-[#D6B65F] hover:bg-[#142E20] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D6B65F]"
                            >
                              <PairIcon
                                className="h-4 w-4 shrink-0 text-[#D6B65F] transition-transform duration-200 group-hover:scale-105"
                                aria-hidden="true"
                              />
                              <span className="min-w-0 flex-1 truncate">
                                {cleanPairingName(pairing.name)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </section>
  );
}
