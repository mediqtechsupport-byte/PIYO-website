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

const RAIL_SHORT_NAMES = {
  'sinigang-na-corned-beef': 'Sinigang',
};

function getRailDishName(item) {
  return RAIL_SHORT_NAMES[item?.id] || item?.name || '';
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
  return `./images/view-dish/${match[1]}.webp?v=3`;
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
  const reviewsRailRef = useRef(null);
  const reviewDragRef = useRef({ active: false, startX: 0, startScroll: 0, moved: false });
  const [activeReviewIdx, setActiveReviewIdx] = useState(0);

  const scrollReviewTo = useCallback((idx) => {
    const rail = reviewsRailRef.current;
    if (!rail) return;
    const cards = rail.querySelectorAll('[data-review-card]');
    if (!cards.length) return;
    const clamped = ((idx % cards.length) + cards.length) % cards.length;
    const target = cards[clamped];
    if (target) {
      rail.scrollTo({ left: target.offsetLeft - rail.offsetLeft, behavior: 'smooth' });
      setActiveReviewIdx(clamped);
    }
  }, []);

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
    setActiveReviewIdx(0);
    if (reviewsRailRef.current) {
      reviewsRailRef.current.scrollTo({ left: 0, behavior: 'auto' });
    }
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
            className="piyo-portal-in fixed inset-0 z-[46] flex flex-col overflow-y-auto no-scrollbar bg-[#071B12] text-[#F3F0E5] md:flex-row md:overflow-hidden"
            onWheel={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={featuredDish ? `${featuredDish.name} — PIYO Dish Details` : 'PIYO Dish Details'}
          >
            {/* LEFT PANEL (44% Desktop / 40% Tablet / 40vh Mobile): Seamless 3:4 Editorial Marble & Walnut Trivet Studio Photograph */}
            <div
              className="relative h-[40vh] min-h-[300px] max-h-[370px] w-full shrink-0 overflow-hidden bg-[#06140D] md:h-full md:max-h-none md:w-[40%] lg:w-[44%]"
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
                  <span
                    className="text-[1.18rem] font-semibold uppercase tracking-[0.085em] text-[#F3F0E5] drop-shadow-sm sm:text-[1.32rem]"
                    style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
                  >
                    PIYO
                  </span>
                </div>

                <span className="font-serif text-xs italic tracking-[0.16em] tabular-nums text-[#D6B65F]/95 drop-shadow-[0_1px_6px_rgba(0,0,0,0.75)]">
                  {String(featuredIndex + 1).padStart(2, '0')} /{' '}
                  {String(Math.max(1, filteredItems.length)).padStart(2, '0')}
                </span>
              </div>

              {/* Minimal Edge-Tucked Previous / Next Dish Arrows */}
              {filteredItems.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => stepFeaturedDish(-1)}
                    aria-label="Previous dish"
                    className="absolute left-2.5 top-1/2 z-20 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-[#BEA55F]/32 bg-[#071B12]/32 text-[#F3F0E5]/85 backdrop-blur-sm transition hover:border-[#D6B65F]/80 hover:bg-[#0B2116]/75 hover:text-[#F3F0E5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D6B65F] sm:left-3.5 sm:h-8 sm:w-8"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepFeaturedDish(1)}
                    aria-label="Next dish"
                    className="absolute right-2.5 top-1/2 z-20 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-[#BEA55F]/32 bg-[#071B12]/32 text-[#F3F0E5]/85 backdrop-blur-sm transition hover:border-[#D6B65F]/80 hover:bg-[#0B2116]/75 hover:text-[#F3F0E5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D6B65F] sm:right-3.5 sm:h-8 sm:w-8"
                  >
                    <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </>
              )}
            </div>

              {/* RIGHT PANEL (56% Desktop / 60% Tablet / Full-Width Mobile): Deep Forest Editorial Dish Dossier */}
            <div
              ref={rightPanelRef}
              className="piyo-view-dish-right flex flex-none flex-col text-[#F3F0E5] md:h-full md:min-h-0 md:flex-1 md:overflow-y-auto md:border-l md:border-[#BEA55F]/25"
              style={{
                background:
                  'radial-gradient(ellipse 92% 68% at 58% 28%, #1C3824 0%, #112719 48%, #091B11 100%)',
              }}
            >
              {/* Two-Level Sticky Navigation Header (Hidden on Mobile Phones — Visible on Tablet, Laptop & Desktop) */}
              <div className="sticky top-0 z-20 hidden shrink-0 bg-[#102618]/95 backdrop-blur-md md:block">
                {/* Level 1: Primary Category Navigation + Circular Search Button */}
                <div className="flex items-center justify-between gap-2.5 border-b border-[#BEA55F]/20 px-4 sm:px-6 lg:px-7">
                  <ScrollableEditorialRail fadeFrom="#102618" activeKey={activeCategory}>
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
                            className={`relative shrink-0 whitespace-nowrap py-3 text-[12px] xl:text-[12.5px] transition-colors focus-visible:outline-none ${
                              isActive
                                ? 'font-semibold text-[#F5F2E8]'
                                : 'font-medium text-[#92A395] hover:text-[#F5F2E8]'
                            }`}
                          >
                            <span>{tab.label}</span>
                            <span
                              aria-hidden="true"
                              className={`absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#DFBC62] transition-all duration-300 ${
                                isActive ? 'scale-x-100 opacity-100' : 'scale-x-0 opacity-0'
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </ScrollableEditorialRail>

                  <div className="flex shrink-0 items-center py-1.5">
                    {showSearchInput ? (
                      <div className="relative flex items-center">
                        <Search
                          className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#DFBC62]"
                          aria-hidden="true"
                        />
                        <input
                          type="search"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Search dishes…"
                          aria-label="Search menu dishes"
                          autoFocus
                          className="h-8 w-36 rounded-full border border-[#BEA55F]/40 bg-[#091B11] pl-8 pr-7 text-xs text-[#F3F0E5] placeholder-[#89998B] focus:border-[#DFBC62] focus:outline-none sm:w-44"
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
                        className="flex h-8 w-8 items-center justify-center rounded-full border border-[#C6A85C]/36 bg-[#0B1F14]/75 text-[#DFBC62] transition hover:border-[#DFBC62] hover:bg-[#173221] hover:text-[#F5F2E8]"
                      >
                        <Search className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Level 2: Secondary Dish Navigation + Vertical Divider + Filter Control */}
                <div className="flex items-center justify-between gap-2.5 border-b border-[#BEA55F]/16 bg-[#0B1E13]/95 px-4 py-1.5 sm:px-6 lg:px-7">
                  <ScrollableEditorialRail fadeFrom="#0B1E13" activeKey={featuredDish?.id}>
                    <div className="flex w-max items-center gap-2.5 xl:gap-3">
                      {filteredItems.length > 0 ? (
                        filteredItems.map((item) => {
                          const isSelected = featuredDish?.id === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              data-active={isSelected ? 'true' : undefined}
                              aria-label={item.name}
                              title={item.name}
                              onClick={() => setFeaturedDishId(item.id)}
                              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap py-0.5 text-[11px] xl:text-[11.5px] transition-colors ${
                                isSelected
                                  ? 'font-semibold text-[#F5F2E8]'
                                  : 'font-normal text-[#8E9F90] hover:text-[#F5F2E8]'
                              }`}
                            >
                              {isSelected && (
                                <span
                                  aria-hidden="true"
                                  className="h-1.5 w-1.5 rounded-full bg-[#DFBC62]"
                                />
                              )}
                              <span>{getRailDishName(item)}</span>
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
                            className="font-semibold text-[#DFBC62] underline underline-offset-4"
                          >
                            Reset
                          </button>
                        </div>
                      )}
                    </div>
                  </ScrollableEditorialRail>

                  <div className="flex shrink-0 items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className="hidden h-4 w-px bg-[#BEA55F]/22 sm:block"
                    />
                    <button
                      type="button"
                      onClick={() => setShowFilterRow((prev) => !prev)}
                      aria-label="Toggle quick tag filters"
                      aria-expanded={showFilterRow}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1 text-[11.5px] font-medium transition ${
                        showFilterRow || activeFilter !== 'all'
                          ? 'bg-[#DFBC62]/15 text-[#DFBC62] ring-1 ring-[#C6A85C]/40'
                          : 'text-[#C2CCC0] hover:bg-[#173221] hover:text-[#F5F2E8]'
                      }`}
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5 text-[#DFBC62]" aria-hidden="true" />
                      <span className="hidden sm:inline">Filter</span>
                    </button>
                  </div>
                </div>

                {showFilterRow && (
                  <div className="flex items-center gap-5 overflow-x-auto border-b border-[#BEA55F]/15 bg-[#102618] px-4 py-2 no-scrollbar sm:px-6 lg:px-7">
                    {QUICK_FILTERS.map((tag) => {
                      const active = activeFilter === tag.id;
                      return (
                        <button
                          key={tag.id}
                          type="button"
                          onClick={() => setActiveFilter(tag.id)}
                          className={`shrink-0 border-b pb-0.5 text-xs transition ${
                            active
                              ? 'border-[#DFBC62] font-semibold text-[#F5F2E8]'
                              : 'border-transparent font-medium text-[#8E9F90] hover:text-[#F5F2E8]'
                          }`}
                        >
                          {tag.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Centered Editorial Content Container (Matches Reference Image 2 Exactly & Fits Above Fold on Laptop & Desktop) */}
              <div className="piyo-view-dish-body mx-auto flex w-full max-w-[820px] flex-1 flex-col justify-between px-4 pt-4 pb-[max(2.25rem,env(safe-area-inset-bottom))] sm:px-7 sm:py-3.5 lg:px-8 xl:px-10 xl:py-4.5">
                {featuredDish && dishStory && (
                  <div
                    key={featuredDish.id}
                    className="piyo-page-fade piyo-vd-stack flex flex-1 flex-col justify-between gap-4 sm:gap-3"
                  >
                    <div className="piyo-vd-main space-y-4 sm:space-y-3">
                      {/* 5. Dish Title & Right-Stacked Warm Gold-Olive Metadata Badges */}
                      <div className="flex flex-col gap-2.5 border-b border-[#C6A85C]/16 pb-3.5 sm:flex-row sm:items-end sm:justify-between sm:gap-4 sm:border-b-0 sm:pb-0">
                        <div className="min-w-0">
                          <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#DFBC62] sm:text-[10.5px]">
                            <span aria-hidden="true" className="h-px w-4 bg-[#B6994C]" />
                            <span>
                              {featuredDish.badge || activeCategoryMeta.label}
                              {featuredDish.prepTime ? ` · ${featuredDish.prepTime}` : ''}
                            </span>
                          </p>
                          <h2 className="piyo-vd-title mt-1 font-serif text-[2rem] font-semibold leading-[1.05] tracking-[-0.025em] text-[#F5F2E8] sm:text-[2.6rem] xl:text-[2.95rem]">
                            {featuredDish.name}
                          </h2>
                        </div>

                        {/* Right-Stacked Outlined Badges (Spice + Luminous Olive-Gold Origin) */}
                        <div className="flex flex-wrap items-center gap-1.5 sm:flex-col sm:items-end sm:gap-1.5">
                          {featuredDish.spiceLevel && featuredDish.spiceLevel !== 'None' && (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D6B65F]/55 bg-[#122719]/92 px-3 py-1 text-[11px] font-medium text-[#F5F2E8] sm:px-3.5">
                              <Flame className="h-3.5 w-3.5 shrink-0 text-[#E2C26B]" aria-hidden="true" />
                              <span>{featuredDish.spiceLevel}</span>
                            </span>
                          )}
                          <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[#D6B65F]/72 bg-gradient-to-r from-[#283921]/92 to-[#324326]/88 px-3 py-1 text-[11px] font-medium leading-snug text-[#F5F2E8] shadow-[inset_0_1px_0_rgba(226,194,107,0.18)] sm:px-3.5">
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#E2C26B]" aria-hidden="true" />
                            <span className="shrink-0 text-[9.5px] font-semibold uppercase tracking-[0.11em] text-[#E2C26B] sm:text-[10px] sm:tracking-[0.12em]">
                              Originated:
                            </span>
                            <span className="truncate sm:overflow-visible sm:whitespace-normal">{dishStory.origin}</span>
                          </span>
                        </div>
                      </div>

                      {/* 6. Luminous Olive-Emerald Dish Story Card with Warm Gold Top Glint */}
                      <div className="piyo-vd-story relative overflow-hidden rounded-[16px] border border-[#C6A85C]/34 bg-gradient-to-b from-[#1D3826]/88 via-[#193221]/84 to-[#142A1C]/82 px-4 py-4 shadow-[inset_0_1px_0_rgba(226,194,107,0.12)] sm:px-6 sm:py-4">
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-x-6 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#E5C670]/85 to-transparent"
                        />

                        {/* Section A: What It Is & Where It Originated */}
                        <div>
                          <h3 className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[#E2C26B] sm:gap-2 sm:text-[11px] sm:tracking-[0.16em]">
                            <ChefHat className="h-3.5 w-3.5 shrink-0 stroke-[2.1] text-[#E2C26B] sm:h-4 sm:w-4" aria-hidden="true" />
                            <span>What It Is &amp; Where It Originated</span>
                          </h3>
                          <p className="piyo-vd-copy mt-2 text-[13px] leading-[1.58] text-[#F0EFE7] sm:mt-1.5 sm:text-[14px] sm:leading-[1.52]">
                            {dishStory.whatItIs}
                          </p>
                        </div>

                        <div
                          aria-hidden="true"
                          className="piyo-vd-divider my-3.5 h-px w-full bg-[#C6A85C]/18 sm:my-3"
                        />

                        {/* Section B: From the PIYO Kitchen */}
                        <div>
                          <h3 className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.11em] text-[#E2C26B] sm:gap-2 sm:text-[11px] sm:tracking-[0.16em]">
                            <UtensilsCrossed className="h-3.5 w-3.5 shrink-0 stroke-[2] text-[#E2C26B] sm:h-4 sm:w-4" aria-hidden="true" />
                            <span>From the PIYO Kitchen · Km. 64 Tagaytay</span>
                          </h3>
                          <p className="piyo-vd-copy mt-2 text-[13px] leading-[1.58] text-[#E3E8DF] sm:mt-1.5 sm:text-[14px] sm:leading-[1.52]">
                            {dishStory.piyoWay}
                          </p>
                        </div>
                      </div>

                      {/* 7 & 8. Serving Style + Crafted With Ingredient Tags */}
                      <div className="space-y-4 sm:space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#C6A85C]/22 bg-[#0D2115]/72 px-3.5 py-2.5 sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0">
                          <span className="inline-flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#E2C26B] sm:text-[11px] sm:tracking-[0.16em]">
                            <Soup className="h-4 w-4 shrink-0 text-[#E2C26B]" aria-hidden="true" />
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
                                    className={`rounded-full px-3 py-1 text-[11px] transition sm:px-3.5 sm:text-[11.5px] ${
                                      active
                                        ? 'border border-[#E2C26B] bg-[#1D3826] font-semibold text-[#F5F2E8]'
                                        : 'border border-[#C6A85C]/36 bg-[#0D2115]/82 font-medium text-[#C0CBBF] hover:border-[#E2C26B]/70 hover:text-[#F5F2E8]'
                                    }`}
                                  >
                                    {cleanDisplayOption(variant.label)}
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <span className="rounded-full border border-[#C6A85C]/42 bg-[#142D1E]/90 px-3.5 py-1 text-[11px] font-medium text-[#F5F2E8] sm:bg-[#0D2115]/82 sm:px-4 sm:text-[11.5px]">
                              {cleanDisplayOption(activeVariant.label)}
                            </span>
                          )}
                        </div>

                        {featuredDish.ingredients?.length > 0 && (
                          <div>
                            <h3 className="flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#E2C26B] sm:text-[11px] sm:tracking-[0.16em]">
                              <Leaf className="h-3.5 w-3.5 shrink-0 text-[#E2C26B] sm:h-4 sm:w-4" aria-hidden="true" />
                              <span>Crafted With</span>
                            </h3>
                            <div className="mt-2 flex flex-wrap gap-1.5 sm:mt-1.5 sm:gap-2">
                              {featuredDish.ingredients.map((ingredient) => (
                                <span
                                  key={ingredient}
                                  className="rounded-full border border-[#C6A85C]/34 bg-[#0D2115]/78 px-3 py-1 text-[11.5px] font-normal text-[#EBECE4] transition hover:border-[#E2C26B]/70 hover:bg-[#173221] hover:text-[#F5F2E8] sm:px-3.5 sm:py-[3px] sm:text-[12px]"
                                >
                                  {ingredient}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* 9. PIYO Diner Notes — Horizontal Touch + Drag + Tap Swipe Strip on Mobile, Equal-Height 3-Column Grid on Tablet/Desktop */}
                      {dishStory.reviews?.length > 0 && (
                        <div className="border-t border-[#C6A85C]/18 pt-4 sm:border-t-0 sm:pt-0">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#E2C26B] sm:text-[11px] sm:tracking-[0.16em]">
                              <Star className="h-3.5 w-3.5 shrink-0 text-[#E2C26B]" aria-hidden="true" />
                              <span>PIYO Diner Notes</span>
                            </h3>
                            <div className="flex items-center gap-2">
                              <div
                                className="flex items-center gap-0.5"
                                aria-label="5 out of 5 stars"
                              >
                                {[...Array(5)].map((_, i) => (
                                  <Star
                                    key={i}
                                    className="h-3 w-3 fill-[#E5C366] text-[#E5C366] sm:h-3.5 sm:w-3.5"
                                    aria-hidden="true"
                                  />
                                ))}
                              </div>
                              {dishStory.reviews.length > 1 && (
                                <div className="flex items-center gap-1 sm:hidden">
                                  <button
                                    type="button"
                                    onClick={() => scrollReviewTo(activeReviewIdx - 1)}
                                    aria-label="Previous guest review"
                                    className="flex h-6 w-6 items-center justify-center rounded-full border border-[#BEA55F]/40 bg-[#0D2115]/85 text-[#DFBC62] transition active:scale-95 hover:border-[#E2C26B]"
                                  >
                                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => scrollReviewTo(activeReviewIdx + 1)}
                                    aria-label="Next guest review"
                                    className="flex h-6 w-6 items-center justify-center rounded-full border border-[#BEA55F]/40 bg-[#0D2115]/85 text-[#DFBC62] transition active:scale-95 hover:border-[#E2C26B]"
                                  >
                                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>

                          <div
                            ref={reviewsRailRef}
                            onScroll={(e) => {
                              const rail = e.currentTarget;
                              const card = rail.querySelector('[data-review-card]');
                              if (!card) return;
                              const step = card.getBoundingClientRect().width + 10;
                              if (step > 0) {
                                const idx = Math.round(rail.scrollLeft / step);
                                if (idx !== activeReviewIdx) setActiveReviewIdx(idx);
                              }
                            }}
                            onPointerDown={(e) => {
                              if (e.pointerType !== 'mouse') return;
                              const rail = reviewsRailRef.current;
                              if (!rail || rail.scrollWidth <= rail.clientWidth) return;
                              reviewDragRef.current = {
                                active: true,
                                startX: e.clientX,
                                startScroll: rail.scrollLeft,
                                moved: false,
                              };
                              rail.style.scrollSnapType = 'none';
                              rail.setPointerCapture?.(e.pointerId);
                            }}
                            onPointerMove={(e) => {
                              if (!reviewDragRef.current.active) return;
                              const rail = reviewsRailRef.current;
                              if (!rail) return;
                              const dx = e.clientX - reviewDragRef.current.startX;
                              if (Math.abs(dx) > 4) reviewDragRef.current.moved = true;
                              rail.scrollLeft = reviewDragRef.current.startScroll - dx;
                            }}
                            onPointerUp={(e) => {
                              if (!reviewDragRef.current.active) return;
                              reviewDragRef.current.active = false;
                              const rail = reviewsRailRef.current;
                              if (rail) {
                                rail.releasePointerCapture?.(e.pointerId);
                                rail.style.scrollSnapType = '';
                              }
                            }}
                            onPointerCancel={() => {
                              reviewDragRef.current.active = false;
                              if (reviewsRailRef.current) {
                                reviewsRailRef.current.style.scrollSnapType = '';
                              }
                            }}
                            className={`mt-2.5 flex snap-x snap-mandatory gap-2.5 overflow-x-auto pb-0.5 touch-pan-x select-none cursor-grab active:cursor-grabbing no-scrollbar sm:mt-2 sm:grid sm:cursor-auto sm:select-text sm:overflow-visible sm:pb-0 ${
                              dishStory.reviews.length === 1
                                ? 'sm:grid-cols-1'
                                : dishStory.reviews.length === 2
                                ? 'sm:grid-cols-2'
                                : 'sm:grid-cols-3'
                            }`}
                          >
                            {dishStory.reviews.slice(0, 3).map((rev, idx) => (
                              <blockquote
                                key={`${featuredDish.id}-rev-${idx}`}
                                data-review-card
                                onClick={() => {
                                  if (!reviewDragRef.current.moved && window.innerWidth < 640 && idx !== activeReviewIdx) {
                                    scrollReviewTo(idx);
                                  }
                                }}
                                className={`piyo-vd-review flex shrink-0 snap-start flex-col justify-between rounded-[14px] border border-[#C6A85C]/28 bg-[#0E2216]/76 px-3.5 py-3 sm:h-full sm:w-auto sm:py-2.5 ${
                                  dishStory.reviews.length > 1 ? 'w-[84%]' : 'w-full'
                                }`}
                              >
                                <p className="piyo-vd-quote text-[12px] italic leading-[1.45] text-[#ECECE4] sm:leading-[1.42]">
                                  &ldquo;{rev.quote}&rdquo;
                                </p>
                                <footer className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 sm:mt-2">
                                  <span className="text-[10.5px] font-medium text-[#AEBAAC]">
                                    &mdash; {rev.author}
                                  </span>
                                  <span className="rounded-full border border-[#D4B35E]/65 bg-[#263621]/82 px-2.5 py-[2px] text-[8.5px] font-semibold uppercase tracking-[0.09em] text-[#E5C670]">
                                    {rev.tag}
                                  </span>
                                </footer>
                              </blockquote>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 10. Also Pairs Beautifully — Symmetrical 3-Tile Row on Mobile, Compact Pill Chips on Desktop */}
                    <div className="piyo-vd-pairs border-t border-[#C6A85C]/20 pt-3.5 sm:pt-2.5">
                      <h3 className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#E2C26B] sm:text-[11px] sm:tracking-[0.16em]">
                        Also Pairs Beautifully
                      </h3>
                      <div className="mt-2.5 grid grid-cols-3 gap-2 sm:mt-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2.5">
                        {recommendedPairings.map((pairing) => {
                          const PairIcon = getPairingIcon(pairing);
                          return (
                            <button
                              key={pairing.id}
                              type="button"
                              onClick={() => handleInspectDish(pairing)}
                              className="group flex flex-col items-center justify-center gap-1.5 rounded-xl border border-[#C6A85C]/34 bg-[#0E2216]/85 px-2 py-2.5 text-center text-[11px] font-medium leading-[1.25] text-[#F5F2E8] transition hover:border-[#E2C26B] hover:bg-[#193322] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E2C26B] sm:inline-flex sm:flex-row sm:gap-2.5 sm:rounded-full sm:px-4 sm:py-1.5 sm:text-left sm:text-[12px]"
                            >
                              <PairIcon
                                className="h-4 w-4 shrink-0 text-[#E2C26B] transition-transform duration-200 group-hover:scale-105"
                                aria-hidden="true"
                              />
                              <span className="line-clamp-2 sm:line-clamp-none sm:whitespace-nowrap">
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
