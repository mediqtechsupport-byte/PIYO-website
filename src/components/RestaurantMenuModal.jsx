import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Plus,
  Minus,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { MENU_CATEGORIES, MENU_ITEMS } from '../data/menuData';
import { formatPeso } from '../utils/hours';
import { SushiConveyorMenu } from './ui/sushi-conveyor-menu';
import { useSectionReveal } from '../hooks/useSectionReveal';

// Authentic Filipino Solihiya (octagonal rattan cane weave) pattern in warm beige on deep forest green
const SOLIHIYA_BG = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64' fill='none' stroke='#EDE2CB' stroke-width='0.85' stroke-opacity='0.09'><path d='M0 16L64 16M0 48L64 48M16 0L16 64M48 0L48 64'/><path d='M0 0L64 64M64 0L0 64' stroke-opacity='0.06'/><polygon points='24,16 40,16 48,24 48,40 40,48 24,48 16,40 16,24' stroke-opacity='0.14'/></svg>`
)}")`;

// Whisper-light Solihiya cane-weave paper texture for warm parchment dish cards
const SOLIHIYA_CARD_BG = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 48 48' fill='none' stroke='#7A5A2B' stroke-width='0.8'><path d='M0 24H48M24 0V48M0 0L48 48M48 0L0 48' stroke-opacity='0.45'/><rect x='12' y='12' width='24' height='24' rx='3' stroke-opacity='0.7'/></svg>`
)}")`;

// Delicate Filipino Banig diamond woven border divider
const BANIG_STRIP_BG = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='24' height='10' viewBox='0 0 24 10' fill='none'><path d='M0 5L6 1L12 5L6 9Z M12 5L18 1L24 5L18 9Z' stroke='#0D1C11' stroke-opacity='0.24' stroke-width='0.9'/><circle cx='6' cy='5' r='1.1' fill='#8A673D' fill-opacity='0.5'/><circle cx='18' cy='5' r='1.1' fill='#8A673D' fill-opacity='0.5'/></svg>`
)}")`;

const CATEGORY_ARC_FALLBACK = {
  soups: 'LUTONG NEGROS',
  grill: 'CHARCOAL SINUGBA',
  'pasta-pizza': 'PASTA & 10" PIZZA',
  appetizers: 'PULUTAN & SHARE',
  desserts: 'ARTISAN PASTRY',
  drinks: 'TROPICAL COOLER',
  coffee: 'FRESHLY BREWED',
  sides: 'HAPAG PAIRING',
};

const BESTSELLER_CONVEYOR_IDS = [
  { id: 'bacolod-cansi', tier: 4 },
  { id: 'tagaytay-bulalo', tier: 4 },
  { id: 'bacolod-chicken-inasal', tier: 2 },
  { id: 'crispy-pata', tier: 5 },
  { id: 'sizzling-bulalo-steak', tier: 5 },
  { id: 'sizzling-pork-sisig', tier: 3 },
  { id: 'pork-adobo-pizza', tier: 4 },
  { id: 'mango-dragon-swirl', tier: 1 },
];

const BESTSELLER_LEGEND = {
  1: '₱197',
  2: '₱366',
  3: '₱436',
  4: '₱666+',
  5: '₱953+',
};

function PalmFrondSvg({ className }) {
  return (
    <svg
      viewBox="0 0 220 150"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M214 6C166 28 118 60 64 114"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity="0.34"
      />
      <path
        d="M204 12C176 4 148 5 120 16C150 20 176 22 204 12Z"
        fill="currentColor"
        opacity="0.16"
      />
      <path
        d="M188 22C154 14 118 20 86 38C122 39 156 36 188 22Z"
        fill="currentColor"
        opacity="0.2"
      />
      <path
        d="M168 38C130 34 94 46 60 72C99 68 134 58 168 38Z"
        fill="currentColor"
        opacity="0.18"
      />
      <path
        d="M144 58C108 60 74 78 44 108C82 99 116 84 144 58Z"
        fill="currentColor"
        opacity="0.15"
      />
      <path
        d="M196 22C206 54 202 86 184 116C180 86 182 54 196 22Z"
        fill="currentColor"
        opacity="0.16"
      />
      <path
        d="M174 40C178 74 166 108 140 136C144 104 154 72 174 40Z"
        fill="currentColor"
        opacity="0.19"
      />
      <path
        d="M148 62C146 94 130 122 104 144C112 115 126 88 148 62Z"
        fill="currentColor"
        opacity="0.14"
      />
    </svg>
  );
}

export function RestaurantMenuBoard({
  selectedCat = 'bestsellers',
  onSelectCat,
  trayItems = [],
  onQuickAdd,
  onUpdateTrayQty,
  onSelectDish,
  onCustomizeDish,
  onOpenTray,
  soldOutIds = [],
}) {
  const soldOutSet = useMemo(() => new Set(soldOutIds), [soldOutIds]);
  const [boardRevealRef, boardRevealed] = useSectionReveal({ threshold: 0.04 });
  const lockedScrollRef = useRef(null);
  const catRailRef = useRef(null);
  const portalSearchRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);
  const [portalSearch, setPortalSearch] = useState('');

  const isLockedCategory = selectedCat !== 'bestsellers';

  const syncCatRailArrows = () => {
    const el = catRailRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  // Allow Escape key to exit the locked Full-Screen Category Portal cleanly
  useEffect(() => {
    if (!isLockedCategory) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      if (
        document.querySelector(
          '[role="dialog"][aria-label="Order and table tray"], [role="dialog"][aria-label="Order receipt printer"], [role="dialog"][aria-label$=" details"]'
        )
      ) {
        return;
      }
      if (onSelectCat) onSelectCat('bestsellers');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isLockedCategory, onSelectCat]);

  // Reset locked-category scroll container to top & keep active category pill scrolled into view
  useEffect(() => {
    if (!isLockedCategory) {
      setPortalSearch('');
      return undefined;
    }
    if (lockedScrollRef.current) {
      lockedScrollRef.current.scrollTop = 0;
    }
    const raf = window.requestAnimationFrame(() => {
      const rail = catRailRef.current;
      if (rail) {
        const activeTab = rail.querySelector('[aria-selected="true"]');
        if (activeTab && typeof activeTab.scrollIntoView === 'function') {
          activeTab.scrollIntoView({
            behavior: 'smooth',
            inline: 'center',
            block: 'nearest',
          });
        }
        syncCatRailArrows();
      }
    });
    window.addEventListener('resize', syncCatRailArrows);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', syncCatRailArrows);
    };
  }, [selectedCat, isLockedCategory]);

  const scrollCatRailBy = (deltaPx) => {
    const el = catRailRef.current;
    if (!el) return;
    el.scrollBy({ left: deltaPx, behavior: 'smooth' });
  };

  const handleSelectCategory = (catId) => {
    if (onSelectCat) onSelectCat(catId);
  };

  const trayStatsByDishId = useMemo(() => {
    const map = {};
    for (const entry of trayItems) {
      const id = entry.dish.id;
      if (!map[id]) {
        map[id] = { totalQty: 0, latestEntry: entry };
      }
      map[id].totalQty += entry.quantity;
      map[id].latestEntry = entry;
    }
    return map;
  }, [trayItems]);

  const conveyorItems = useMemo(
    () =>
      BESTSELLER_CONVEYOR_IDS.map(({ id, tier }) => {
        const dish = MENU_ITEMS.find((item) => item.id === id);
        if (!dish) return null;
        return {
          id: dish.id,
          name: dish.name,
          description: dish.shortDesc,
          price: formatPeso(dish.price),
          tier,
          image: dish.image,
          soldOut: soldOutSet.has(dish.id),
          details: [
            soldOutSet.has(dish.id) ? 'Sold Out Today' : dish.badge,
            dish.serving,
            dish.prepTime ? `Prep ${dish.prepTime}` : null,
          ].filter(Boolean),
        };
      }).filter(Boolean),
    [soldOutSet]
  );

  const visibleItems = useMemo(() => {
    const q = portalSearch.trim().toLowerCase();
    if (q) {
      return MENU_ITEMS.filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.shortDesc.toLowerCase().includes(q) ||
          item.fullDesc.toLowerCase().includes(q) ||
          (item.badge && item.badge.toLowerCase().includes(q)) ||
          (item.ingredients &&
            item.ingredients.some((ing) => ing.toLowerCase().includes(q)))
      );
    }
    if (selectedCat === 'bestsellers') return MENU_ITEMS;
    return MENU_ITEMS.filter((item) => item.category === selectedCat);
  }, [selectedCat, portalSearch]);

  const activeCategoryMeta =
    MENU_CATEGORIES.find((c) => c.id === selectedCat) || MENU_CATEGORIES[0];

  const trayCount = trayItems.reduce((sum, entry) => sum + entry.quantity, 0);
  const trayTotal = trayItems.reduce(
    (sum, entry) => sum + entry.unitPrice * entry.quantity,
    0
  );

  const handleConveyorAdd = (conveyorItem) => {
    const realDish = MENU_ITEMS.find((item) => item.id === conveyorItem.id);
    if (realDish && onQuickAdd) onQuickAdd(realDish);
  };

  const handleConveyorCustomize = (conveyorItem) => {
    const realDish = MENU_ITEMS.find((item) => item.id === conveyorItem.id);
    if (realDish && onCustomizeDish) onCustomizeDish(realDish);
  };

  const openDishModal = (dish) => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      if (onSelectDish) onSelectDish(dish);
    } else if (onCustomizeDish) {
      onCustomizeDish(dish);
    }
  };

  const getDishHighlightChip = (dish) => {
    if (dish.variants && dish.variants.length > 1) {
      return { icon: 'sparkles', label: `${dish.variants.length} Choices` };
    }
    if (dish.tags?.includes('negros')) {
      return { icon: 'flame', label: 'Negros Heritage' };
    }
    if (dish.tags?.includes('bestseller')) {
      return { icon: 'sparkles', label: 'House Favorite' };
    }
    if (dish.tags?.includes('sharing')) {
      return { icon: 'users', label: 'For Sharing' };
    }
    if (dish.spiceLevel && dish.spiceLevel !== 'None') {
      const cleanNote = dish.spiceLevel.split('(')[0].trim();
      if (cleanNote && cleanNote.length <= 18) {
        return { icon: 'sparkles', label: cleanNote };
      }
    }
    return null;
  };

  const renderDishCards = (items) => (
    <div className="mx-auto grid w-full max-w-7xl grid-cols-1 gap-x-6 gap-y-7 px-5 sm:grid-cols-2 sm:px-8 lg:grid-cols-3 xl:grid-cols-4 xl:gap-y-8">
      {items.map((dish) => {
        const isSoldOut = soldOutSet.has(dish.id);
        const stats = trayStatsByDishId[dish.id] || {
          totalQty: 0,
          latestEntry: null,
        };
        const inCart = !isSoldOut && stats.totalQty > 0 && Boolean(stats.latestEntry);
        const arcText = (
          dish.badge ||
          CATEGORY_ARC_FALLBACK[dish.category] ||
          'LUTONG BAHAY'
        ).toUpperCase();
        const arcPathId = `piyo-arc-locked-${dish.id}`;
        const highlightChip = getDishHighlightChip(dish);

        return (
          <article
            key={dish.id}
            className="group relative flex flex-col items-center pt-0"
          >
            {/* Overlapping Gilded Ceramic Dish Medallion + Engraved Curved Heritage Arc */}
            <button
              type="button"
              onClick={() => openDishModal(dish)}
              aria-label={`View ${dish.name}`}
              className="relative z-20 -mb-[76px] flex h-[152px] w-[152px] items-center justify-center transition-transform duration-300 group-hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB96F] focus-visible:rounded-full"
            >
              <span className="block h-[136px] w-[136px] rounded-full bg-gradient-to-br from-[#ECD296] via-[#C69745] to-[#8C6324] p-[2.5px] shadow-[0_12px_22px_-10px_rgba(6,16,9,0.78)] transition-shadow duration-300 group-hover:shadow-[0_16px_28px_-10px_rgba(6,16,9,0.88)]">
                <span className="block h-full w-full overflow-hidden rounded-full bg-[#FAF6EC] p-[4px]">
                  <span className="block h-full w-full overflow-hidden rounded-full ring-1 ring-[#0D1C11]/20">
                    <img
                      src={dish.image}
                      alt={dish.name}
                      decoding="async"
                      className={`h-full w-full object-cover transition-transform duration-500 ${
                        isSoldOut ? 'grayscale opacity-70' : 'group-hover:scale-105'
                      }`}
                    />
                  </span>
                </span>
              </span>

              <svg
                viewBox="0 0 200 200"
                className="pointer-events-none absolute -inset-[24px] h-[200px] w-[200px]"
                aria-hidden="true"
              >
                <defs>
                  <path
                    id={arcPathId}
                    d="M 15,100 A 85,85 0 0,0 185,100"
                    fill="none"
                  />
                </defs>
                {/* Delicate antique-gold cradle hairline beneath the stoneware plate */}
                <path
                  d="M 33,131 A 74,74 0 0,0 167,131"
                  fill="none"
                  stroke="#B88B3D"
                  strokeWidth="0.95"
                  strokeOpacity="0.48"
                  strokeDasharray="2 3"
                />
                <text
                  fill="#2C2214"
                  fontSize="8.5"
                  fontWeight="800"
                  letterSpacing="2.1"
                >
                  <textPath
                    href={`#${arcPathId}`}
                    startOffset="50%"
                    textAnchor="middle"
                  >
                    <tspan fill="#B88B3D">•</tspan>
                    {'  '}
                    {arcText}
                    {'  '}
                    <tspan fill="#B88B3D">•</tspan>
                  </textPath>
                </text>
              </svg>
            </button>

            {/* Artisan Sunlit Parchment Heritage Menu Plaque */}
            <div
              className={`relative z-10 flex w-full flex-1 flex-col justify-between overflow-hidden rounded-[20px] border bg-gradient-to-b from-[#FAF5E7] via-[#F4EBD7] to-[#E8D9B8] px-4 pb-4 pt-[98px] text-center shadow-[0_20px_42px_-16px_rgba(0,0,0,0.78),inset_0_1px_0_rgba(255,255,255,0.85)] transition-all duration-300 group-hover:-translate-y-0.5 group-hover:border-[#E5C685] group-hover:shadow-[0_26px_48px_-14px_rgba(0,0,0,0.86)] ${
                inCart
                  ? 'border-[#DFB96F] ring-1 ring-[#DFB96F]/55'
                  : 'border-[#D4B475]/80'
              }`}
            >
              {/* Whisper-light Solihiya cane-weave parchment texture */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-[0.08]"
                style={{
                  backgroundImage: SOLIHIYA_CARD_BG,
                  backgroundSize: '44px 44px',
                }}
              />

              {/* Warm sunlit champagne-gold radial halo cradling the dish medallion */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-32"
                style={{
                  background:
                    'radial-gradient(ellipse 72% 62% at 50% 0%, rgba(223,185,111,0.3) 0%, rgba(223,185,111,0.08) 56%, transparent 78%)',
                }}
              />

              {/* Symmetrical delicate tropical palm-leaf silhouettes in upper flanks */}
              <svg
                aria-hidden="true"
                viewBox="0 0 96 96"
                fill="none"
                className="pointer-events-none absolute -left-2 -top-2 h-20 w-20 text-[#0D1C11]/[0.075]"
              >
                <path
                  d="M10 10C30 24 50 44 74 72"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
                <path
                  d="M28 24C22 40 28 54 40 64M42 38C38 52 44 64 56 72M34 30C48 26 62 30 74 42M48 44C60 42 70 46 78 56"
                  stroke="currentColor"
                  strokeWidth="1.35"
                  strokeLinecap="round"
                />
              </svg>
              <svg
                aria-hidden="true"
                viewBox="0 0 96 96"
                fill="none"
                className="pointer-events-none absolute -right-2 -top-2 h-20 w-20 -scale-x-100 text-[#0D1C11]/[0.075]"
              >
                <path
                  d="M10 10C30 24 50 44 74 72"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
                <path
                  d="M28 24C22 40 28 54 40 64M42 38C38 52 44 64 56 72M34 30C48 26 62 30 74 42M48 44C60 42 70 46 78 56"
                  stroke="currentColor"
                  strokeWidth="1.35"
                  strokeLinecap="round"
                />
              </svg>

              {/* Top metallic champagne-gold edge sheen */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-8 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#C69745]/80 to-transparent"
              />

              {/* Inner antique-gold double-frame border */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-[9px] rounded-[13px] border border-[#B88B3D]/40"
              />

              {/* Four Sculpted Heritage Corner Brackets */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-[13px] top-[13px] h-3.5 w-3.5 rounded-tl-[4px] border-l-[1.5px] border-t-[1.5px] border-[#B88B3D]/70"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-[13px] top-[13px] h-3.5 w-3.5 rounded-tr-[4px] border-r-[1.5px] border-t-[1.5px] border-[#B88B3D]/70"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-[13px] left-[13px] h-3.5 w-3.5 rounded-bl-[4px] border-b-[1.5px] border-l-[1.5px] border-[#B88B3D]/70"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-[13px] right-[13px] h-3.5 w-3.5 rounded-br-[4px] border-b-[1.5px] border-r-[1.5px] border-[#B88B3D]/70"
              />

              {/* Compact Gold "In Cart" Count Stamp or "Sold Out" Stamp tucked inside top-right corner */}
              {isSoldOut ? (
                <span
                  aria-label="Sold out today"
                  className="pointer-events-none absolute right-[16px] top-[16px] z-10 inline-flex items-center rounded-full bg-rose-700 px-2 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wider text-white shadow-xs"
                >
                  Sold Out
                </span>
              ) : inCart ? (
                <span
                  aria-label={`${stats.totalQty} in cart`}
                  className="pointer-events-none absolute right-[18px] top-[18px] z-10 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#0D1C11] px-1.5 text-[10px] font-extrabold tabular-nums text-[#DFB96F] shadow-xs ring-1 ring-[#DFB96F]/55"
                >
                  ×{stats.totalQty}
                </span>
              ) : null}

              {/* Dish Title, Gold Flourish, Description & Single-Line Culinary Ribbon */}
              <div className="relative z-10 px-1">
                <button
                  type="button"
                  onClick={() => openDishModal(dish)}
                  className="inline-block max-w-full cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C29645]"
                >
                  <h3 className="font-serif text-[21px] font-bold leading-snug tracking-tight text-[#0D1C11] transition-colors group-hover:text-[#5B3E16] md:text-[19.5px]">
                    {dish.name}
                  </h3>
                </button>

                {/* Centered Antique-Gold Diamond Ornament */}
                <div
                  aria-hidden="true"
                  className="mx-auto mt-1.5 flex items-center justify-center gap-2"
                >
                  <span className="h-px w-8 bg-gradient-to-r from-transparent to-[#C29645]/80" />
                  <span className="h-1.5 w-1.5 rotate-45 border border-[#A97B2E] bg-[#DFB96F]/80" />
                  <span className="h-px w-8 bg-gradient-to-l from-transparent to-[#C29645]/80" />
                </div>

                <p className="mt-2 line-clamp-3 text-[12px] leading-relaxed text-[#384C40] md:text-[11.5px]">
                  {dish.shortDesc}
                </p>

                {/* Single-Row Unified Culinary Detail Ribbon */}
                {(dish.prepTime || highlightChip) && (
                  <div className="mt-2.5 flex justify-center">
                    <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-[#C69C4E]/40 bg-[#FAF6EC]/88 px-2.5 py-1 text-[10px] font-semibold tracking-wide text-[#5C4320] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
                      {dish.prepTime && (
                        <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap">
                          <Clock
                            className="h-2.5 w-2.5 shrink-0 text-[#B08334]"
                            aria-hidden="true"
                          />
                          <span>{dish.prepTime}</span>
                        </span>
                      )}
                      {dish.prepTime && highlightChip && (
                        <span
                          aria-hidden="true"
                          className="h-2.5 w-px shrink-0 bg-[#C69C4E]/45"
                        />
                      )}
                      {highlightChip && (
                        <span className="inline-flex min-w-0 items-center gap-1 truncate whitespace-nowrap">
                          {highlightChip.icon === 'flame' ? (
                            <Flame
                              className="h-2.5 w-2.5 shrink-0 text-[#B08334]"
                              aria-hidden="true"
                            />
                          ) : highlightChip.icon === 'users' ? (
                            <Users
                              className="h-2.5 w-2.5 shrink-0 text-[#B08334]"
                              aria-hidden="true"
                            />
                          ) : (
                            <Sparkles
                              className="h-2.5 w-2.5 shrink-0 text-[#B08334]"
                              aria-hidden="true"
                            />
                          )}
                          <span className="truncate">{highlightChip.label}</span>
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Recessed Warm-Parchment Heritage Price & Action Footer Band */}
              <div className="relative z-10 mt-3.5 rounded-[12px] border border-[#C69C4E]/42 bg-gradient-to-b from-[#EDE1C5]/92 to-[#E2D1AD]/95 px-3 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.68)]">
                {/* Mobile: Price + Action on clean top row, full untruncated serving highlight underneath · Desktop: Centered Price, Serving, Divider, Customize + Add */}
                <div className="md:block">
                  <div className="flex items-center justify-between gap-2.5 md:block">
                    <div className="min-w-0 text-left md:text-center">
                      <p className="font-sans text-[20px] font-extrabold leading-none tracking-tight tabular-nums text-[#0D1C11] md:text-[18.5px]">
                        {formatPeso(dish.price)}
                      </p>
                      {dish.serving && (
                        <p className="mt-1 hidden truncate text-[10.5px] font-semibold text-[#6A4E27] md:block">
                          {dish.serving}
                        </p>
                      )}
                    </div>

                    {/* Subtle antique-gold tapered divider on desktop */}
                    <div
                      aria-hidden="true"
                      className="my-2 hidden h-px w-full bg-gradient-to-r from-transparent via-[#B88B3D]/45 to-transparent md:block"
                    />

                    <div className="flex shrink-0 items-center justify-end gap-2 md:justify-center">
                      {isSoldOut ? (
                        <span className="inline-flex h-[32px] items-center rounded-full border border-rose-700/35 bg-rose-100/95 px-3.5 text-[11px] font-extrabold uppercase tracking-wider text-rose-800">
                          Sold Out Today
                        </span>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => onCustomizeDish && onCustomizeDish(dish)}
                            className="hidden min-h-[32px] items-center gap-1 rounded-full border border-[#B88B3D]/48 bg-[#FAF6EC]/94 px-3 py-1 text-[11px] font-semibold text-[#0D1C11] shadow-xs transition hover:border-[#0D1C11] hover:bg-[#FAF6EC] md:inline-flex"
                          >
                            <SlidersHorizontal
                              className="h-3 w-3 text-[#8E6526]"
                              aria-hidden="true"
                            />
                            <span>Customize</span>
                          </button>

                          {inCart ? (
                            <div className="inline-flex h-[34px] items-center gap-1.5 rounded-full border border-[#DFB96F]/65 bg-gradient-to-b from-[#172B1C] to-[#0B190F] px-2 text-xs font-extrabold text-[#FAF6EC] shadow-[0_6px_14px_-5px_rgba(8,19,11,0.75)] md:h-auto md:min-h-[32px] md:px-2 md:py-0.5">
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateTrayQty &&
                                  onUpdateTrayQty(
                                    stats.latestEntry.key,
                                    stats.latestEntry.quantity - 1
                                  )
                                }
                                aria-label={`Remove one ${dish.name}`}
                                className="flex h-6 w-6 items-center justify-center rounded-full text-[#DFB96F] transition hover:bg-[#FAF6EC]/12"
                              >
                                <Minus className="h-3 w-3" aria-hidden="true" />
                              </button>
                              <span className="min-w-[16px] text-center tabular-nums">
                                {stats.totalQty}
                              </span>
                              <button
                                type="button"
                                onClick={() => onQuickAdd && onQuickAdd(dish)}
                                aria-label={`Add one more ${dish.name}`}
                                className="flex h-6 w-6 items-center justify-center rounded-full text-[#DFB96F] transition hover:bg-[#FAF6EC]/12"
                              >
                                <Plus className="h-3 w-3" aria-hidden="true" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onQuickAdd && onQuickAdd(dish)}
                              className="inline-flex h-[34px] items-center gap-1.5 whitespace-nowrap rounded-full border border-[#DFB96F]/45 bg-gradient-to-b from-[#172B1C] to-[#0B190F] px-4 text-xs font-bold text-[#FAF6EC] shadow-[0_6px_14px_-5px_rgba(8,19,11,0.75)] transition hover:border-[#DFB96F]/80 hover:from-[#1F3725] hover:to-[#112416] active:scale-95 md:h-auto md:min-h-[32px] md:px-3.5 md:py-1 md:text-[11px]"
                            >
                              <Plus
                                className="h-3.5 w-3.5 stroke-[2.5] text-[#DFB96F]"
                                aria-hidden="true"
                              />
                              <span>Add</span>
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  {/* Mobile full-width serving detail so "Free Soup Refills" / "Good for 2–3" is never clipped */}
                  {dish.serving && (
                    <div className="mt-2 border-t border-[#B88B3D]/25 pt-1.5 text-left md:hidden">
                      <p className="text-[11px] font-semibold leading-snug text-[#6A4E27]">
                        {dish.serving}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );

  return (
    <>
      {/* Inline Whole-Page Menu Landing ("Best Sellers" Highlight Conveyor — allows scrolling freely to other sections) */}
      <div
        ref={boardRevealRef}
        className="flex min-h-[var(--stage-h)] w-full flex-col justify-between bg-transparent text-[#0D1C11]"
      >
        {/* Full-Bleed Warm Sunlit Beige Editorial Title Banner with Tropical Palm Frond Shadows */}
        <div className="relative z-10 shrink-0 overflow-hidden bg-gradient-to-b from-[#F7F2E6] via-[#F5EFE2] to-[#F1E8D5] pb-2.5 pt-2.5 lg:pb-3 lg:pt-3">
          <PalmFrondSvg className="pointer-events-none absolute -right-4 -top-3 h-36 w-52 text-[#0D1C11] sm:h-40 sm:w-60" />
          <PalmFrondSvg className="pointer-events-none absolute -left-8 -top-2 h-32 w-48 -scale-x-100 text-[#0D1C11] opacity-75 sm:h-36 sm:w-52" />

          <div
            data-revealed={boardRevealed ? 'true' : 'false'}
            style={{ transitionDelay: '0ms' }}
            className="piyo-reveal relative z-10 mx-auto w-full max-w-7xl px-5 text-center sm:px-8"
          >
            <p className="font-script text-[38px] leading-[1.02] text-[#7E5A30] sm:text-[48px]">
              Hapag ng PIYO
            </p>
            <div className="mt-0.5 flex items-center justify-center gap-3">
              <span
                aria-hidden="true"
                className="h-[1px] w-12 bg-gradient-to-r from-transparent to-[#0D1C11]/45 sm:w-16"
              />
              <h2 className="font-serif text-lg font-bold uppercase tracking-[0.28em] text-[#0D1C11] sm:text-2xl">
                Filipino Menu
              </h2>
              <span
                aria-hidden="true"
                className="h-[1px] w-12 bg-gradient-to-l from-transparent to-[#0D1C11]/45 sm:w-16"
              />
            </div>
            <p className="mx-auto mt-1 max-w-xl text-xs leading-relaxed text-[#384D40] sm:text-[13px]">
              Hindi lamang pagkain — kundi hapag para sa kwento, lutong Negros, at init ng pamilya.
            </p>
          </div>
        </div>

        {/* Sticky Category Navigation + Woven Banig Strip */}
        <div className="sticky top-[var(--nav-h,64px)] z-30 w-full shrink-0 shadow-[0_12px_28px_-14px_rgba(5,13,7,0.68)]">
          <div className="hidden bg-[#EFE6D2]/96 py-2.5 md:block">
            <div className="mx-auto flex w-full max-w-7xl items-center justify-center px-5 sm:px-8">
              <div
                className="flex min-w-0 flex-wrap items-center justify-center gap-1.5 py-0.5"
                role="tablist"
                aria-label="Filipino menu categories"
              >
                {MENU_CATEGORIES.map((cat) => {
                  const active = selectedCat === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => handleSelectCategory(cat.id)}
                      className={`min-h-[34px] shrink-0 rounded-full px-3.5 py-1 text-xs font-bold tracking-wide transition ${
                        active
                          ? 'bg-[#0D1C11] text-[#F5EFE2] shadow-sm'
                          : 'border border-[#0D1C11]/20 bg-[#FAF6EC]/90 text-[#1A2D1D] hover:border-[#0D1C11]/50 hover:bg-[#E6DAC2]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div
            aria-hidden="true"
            className="h-[9px] w-full border-y border-[#0D1C11]/25 bg-[#E6D9BE] sm:h-[11px]"
            style={{
              backgroundImage: BANIG_STRIP_BG,
              backgroundRepeat: 'repeat-x',
              backgroundPosition: 'center',
            }}
          />
        </div>

        {/* Full-Bleed Deep Forest Green Solihiya-Woven Best Sellers Conveyor Over Tagaytay Pine Forest */}
        <div
          className="relative z-10 flex flex-1 items-center bg-[#0B190F]/54"
          style={{
            backgroundImage: SOLIHIYA_BG,
            backgroundSize: '64px 64px',
          }}
        >
          <div data-page-stage="menu" className="w-full">
            <div
              data-revealed={boardRevealed ? 'true' : 'false'}
              style={{ transitionDelay: '60ms' }}
              className="piyo-reveal-scale w-full"
            >
          <SushiConveyorMenu
            items={conveyorItems}
            legend={[]}
            eyebrow="House Highlights · Best Sellers"
            heading="PIYO Favorites, From Hearth to Table."
            caption="Hover or tap any plate to inspect, swipe to browse PIYO favorites, or select a dish to order or customize."
            autoplay={false}
            speed={28}
            onAdd={handleConveyorAdd}
            onCustomize={handleConveyorCustomize}
            labels={{
              add: 'Add to order',
              customize: 'Customize',
              close: 'Close',
              previous: 'Previous bestseller',
              next: 'Next bestseller',
              pause: 'Pause dish showcase',
            }}
            action={
              <button
                type="button"
                onClick={() => handleSelectCategory('soups')}
                className="inline-flex h-[40px] items-center justify-center gap-2 whitespace-nowrap rounded-full border border-[#DFD0B2]/60 bg-[#F5EFE2] px-5 text-[11.5px] font-bold tracking-wide text-[#0D1C11] shadow-md transition hover:-translate-y-px hover:bg-[#EAE0CA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB96F] sm:h-auto sm:min-h-[46px] sm:gap-2.5 sm:px-7 sm:py-3 sm:text-sm"
              >
                <span>Browse Soups &amp; Full Categories</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
              </button>
            }
          />
            </div>
          </div>
        </div>

        {/* Full-Bleed Bottom Warm Beige Filipino Heritage Banner Strip */}
        <div
          aria-hidden="true"
          className="relative z-10 w-full shrink-0 border-t border-[#0D1C11]/20 bg-[#ECE2CC]"
        >
          <div
            className="h-[11px] w-full border-b border-[#0D1C11]/20 bg-[#E6D9BE]"
            style={{
              backgroundImage: BANIG_STRIP_BG,
              backgroundRepeat: 'repeat-x',
              backgroundPosition: 'center',
            }}
          />
          <div className="h-6 w-full bg-[#ECE2CC]" />
        </div>
      </div>

      {/* Dedicated Locked Full-Screen Category Portal (locked until clicking Best Sellers) */}
      {isLockedCategory &&
        createPortal(
          <div
            className="piyo-portal-in fixed inset-0 z-[44] flex h-[var(--dvh-full,100vh)] flex-col overflow-hidden bg-[#0B190F] text-[#0D1C11]"
            onWheel={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={`PIYO Filipino Menu — ${activeCategoryMeta.label}`}
          >
            {/* Pinned Slim Warm Sunlit Beige App Nav Header + Single-Row Scrollable Category Bar */}
            <div className="relative z-20 shrink-0 overflow-hidden bg-gradient-to-b from-[#F7F2E6] via-[#F5EFE2] to-[#ECE2CC] pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] sm:pb-3.5 sm:pt-4">
              <PalmFrondSvg className="pointer-events-none absolute -right-4 -top-4 h-24 w-36 text-[#0D1C11] opacity-80 sm:-top-3 sm:h-44 sm:w-64 sm:opacity-100" />
              <PalmFrondSvg className="pointer-events-none absolute -left-8 -top-3 h-20 w-32 -scale-x-100 text-[#0D1C11] opacity-65 sm:-top-2 sm:h-40 sm:w-60 sm:opacity-75" />

              <div className="relative z-10 mx-auto w-full max-w-7xl px-3 sm:px-8">
                {/* Mobile: Ultra-Slim 1-Row App Header ([←] | Hapag ng PIYO · Category | [Bag]) · Desktop: Full Back & Cart Pills */}
                <div className="relative flex items-center justify-between gap-2 sm:flex-wrap">
                  <button
                    type="button"
                    onClick={() => handleSelectCategory('bestsellers')}
                    aria-label="Back to Best Sellers"
                    title="Back to Best Sellers"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#0D1C11]/25 bg-[#FAF6EC]/95 text-[#0D1C11] shadow-xs transition hover:border-[#0D1C11] hover:bg-[#0D1C11] hover:text-[#F5EFE2] sm:h-auto sm:min-h-[34px] sm:w-auto sm:gap-1.5 sm:px-3.5 sm:py-1 sm:text-xs sm:font-bold"
                  >
                    <ArrowLeft className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Best Sellers</span>
                  </button>

                  {/* Mobile Compact Centered Title Inline Between Back & Cart Icons */}
                  <div className="min-w-0 flex-1 text-center sm:hidden">
                    <p className="font-script text-[22px] leading-none text-[#7E5A30]">
                      Hapag ng PIYO
                    </p>
                    <div className="mt-0.5 flex items-center justify-center gap-1.5">
                      <span
                        aria-hidden="true"
                        className="h-[1px] w-5 bg-gradient-to-r from-transparent to-[#0D1C11]/45"
                      />
                      <h2 className="truncate font-serif text-[10.5px] font-bold uppercase tracking-[0.2em] text-[#0D1C11]">
                        {activeCategoryMeta.label}
                      </h2>
                      <span
                        aria-hidden="true"
                        className="h-[1px] w-5 bg-gradient-to-l from-transparent to-[#0D1C11]/45"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={onOpenTray}
                    aria-label={
                      trayCount > 0
                        ? `Open order cart (${trayCount} items, ${formatPeso(trayTotal)})`
                        : 'Open order cart'
                    }
                    title="Open order cart"
                    className={`relative inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full shadow-sm transition sm:h-auto sm:min-h-[34px] sm:w-auto sm:gap-2 sm:px-4 sm:py-1.5 sm:text-xs sm:font-bold ${
                      trayCount > 0
                        ? 'bg-[#DFB96F] text-[#08130B] ring-1 ring-[#0D1C11]/20 hover:bg-[#E7C88B]'
                        : 'bg-[#0D1C11] text-[#F5EFE2] hover:bg-[#162719]'
                    }`}
                  >
                    <ShoppingBag className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                    {trayCount > 0 && (
                      <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#0D1C11] px-1 text-[10px] font-extrabold text-[#DFB96F] ring-2 ring-[#F5EFE2] sm:hidden">
                        {trayCount}
                      </span>
                    )}
                    <span className="hidden sm:inline">
                      {trayCount > 0
                        ? `Cart (${trayCount}) · ${formatPeso(trayTotal)}`
                        : 'Cart'}
                    </span>
                  </button>
                </div>

                {/* Desktop / Tablet Editorial Title Below Top Row */}
                <div className="mt-0.5 hidden text-center sm:block">
                  <p className="font-script text-[46px] leading-[1.02] text-[#7E5A30]">
                    Hapag ng PIYO
                  </p>
                  <div className="mt-0.5 flex items-center justify-center gap-3">
                    <span
                      aria-hidden="true"
                      className="h-[1px] w-14 bg-gradient-to-r from-transparent to-[#0D1C11]/45"
                    />
                    <h2 className="font-serif text-xl font-bold uppercase tracking-[0.26em] text-[#0D1C11]">
                      {activeCategoryMeta.label}
                    </h2>
                    <span
                      aria-hidden="true"
                      className="h-[1px] w-14 bg-gradient-to-l from-transparent to-[#0D1C11]/45"
                    />
                  </div>
                </div>

                {/* Slim Single-Row Category Pill Rail with ‹ › Scroll Buttons (Mobile) & Centered Row (Desktop) */}
                <div className="mt-1.5 flex items-center gap-1 sm:mt-3 sm:justify-center">
                  <button
                    type="button"
                    onClick={() => scrollCatRailBy(-170)}
                    disabled={!canScrollLeft}
                    aria-label="Scroll categories left"
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#0D1C11]/20 bg-[#FAF6EC]/95 text-[#0D1C11] shadow-xs transition lg:hidden ${
                      canScrollLeft
                        ? 'opacity-100 hover:bg-[#0D1C11] hover:text-[#F5EFE2]'
                        : 'pointer-events-none opacity-30'
                    }`}
                  >
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>

                  <div
                    ref={catRailRef}
                    onScroll={syncCatRailArrows}
                    onWheel={(e) => {
                      const el = catRailRef.current;
                      if (!el || el.scrollWidth <= el.clientWidth) return;
                      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                        el.scrollLeft += e.deltaY;
                        syncCatRailArrows();
                      }
                    }}
                    className="flex min-w-0 flex-1 items-center justify-start gap-1.5 overflow-x-auto no-scrollbar py-0.5 touch-pan-x lg:flex-initial lg:justify-center"
                    role="tablist"
                    aria-label="Filipino menu categories"
                  >
                    {MENU_CATEGORIES.filter((cat) => cat.id !== 'bestsellers').map(
                      (cat) => {
                        const active = selectedCat === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => handleSelectCategory(cat.id)}
                            className={`min-h-[28px] shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide sm:min-h-[34px] sm:px-3.5 sm:py-1 sm:text-xs ${
                              active
                                ? 'bg-[#0D1C11] text-[#F5EFE2] shadow-sm'
                                : 'border border-[#0D1C11]/20 bg-[#FAF6EC]/90 text-[#1A2D1D] hover:border-[#0D1C11]/50 hover:bg-[#E6DAC2]'
                            }`}
                          >
                            {cat.label}
                          </button>
                        );
                      }
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => scrollCatRailBy(170)}
                    disabled={!canScrollRight}
                    aria-label="Scroll categories right"
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#0D1C11]/20 bg-[#FAF6EC]/95 text-[#0D1C11] shadow-xs transition lg:hidden ${
                      canScrollRight
                        ? 'opacity-100 hover:bg-[#0D1C11] hover:text-[#F5EFE2]'
                        : 'pointer-events-none opacity-30'
                    }`}
                  >
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                {/* Clean Menu Search Input Inside Full-Screen Category Portal */}
                <div className="mx-auto mt-2 max-w-xl sm:mt-2.5">
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7E5A30]"
                      aria-hidden="true"
                    />
                    <input
                      ref={portalSearchRef}
                      type="search"
                      value={portalSearch}
                      onChange={(e) => setPortalSearch(e.target.value)}
                      placeholder={`Search all ${MENU_ITEMS.length} dishes (Cansi, Molo, BBQ, Cheesecake...)`}
                      aria-label="Search PIYO online menu"
                      className="h-8 w-full rounded-full border border-[#0D1C11]/20 bg-[#FAF6EC]/95 pl-8 pr-8 text-xs text-[#0D1C11] placeholder-[#6A7B6F] shadow-xs focus:border-[#0D1C11] focus:outline-none sm:h-9"
                    />
                    {portalSearch && (
                      <button
                        type="button"
                        onClick={() => setPortalSearch('')}
                        aria-label="Clear search"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-[#5E7063] hover:bg-[#0D1C11]/10 hover:text-[#0D1C11]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Pinned Woven Banig Strip */}
            <div
              aria-hidden="true"
              className="h-[7px] w-full shrink-0 border-y border-[#0D1C11]/25 bg-[#E6D9BE] sm:h-[11px]"
              style={{
                backgroundImage: BANIG_STRIP_BG,
                backgroundRepeat: 'repeat-x',
                backgroundPosition: 'center',
              }}
            />

            {/* Independently Scrollable Solihiya Grid Over Tagaytay Pine Forest Atmosphere */}
            <div className="relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden bg-[#08130B]">
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
                <picture>
                  <source srcSet="./images/piyo-pine-forest-bg.webp" type="image/webp" />
                  <img
                    src="./images/piyo-pine-forest-bg.jpg"
                    alt=""
                    decoding="async"
                    className="h-full w-full object-cover object-center opacity-[0.58]"
                  />
                </picture>
                <div className="absolute inset-0 bg-[#08120A]/44" />
              </div>

              <div
                ref={lockedScrollRef}
                className={`relative z-10 min-h-0 flex-1 overflow-y-auto overscroll-contain pt-4 sm:pt-5 lg:pt-6 ${
                  trayCount > 0 ? 'pb-24 sm:pb-20' : 'pb-8 lg:pb-9'
                }`}
                style={{
                  backgroundImage: `radial-gradient(ellipse 64% 38% at 50% 0%, rgba(223,185,111,0.11) 0%, transparent 72%), ${SOLIHIYA_BG}`,
                  backgroundSize: '100% 100%, 64px 64px',
                  WebkitOverflowScrolling: 'touch',
                }}
              >
                <div key={`${selectedCat}-${portalSearch ? 'search' : 'cat'}`} className="piyo-page-fade">
                  {portalSearch.trim() ? (
                    <div className="mx-auto mb-5 flex max-w-2xl flex-col items-center px-5 text-center sm:mb-6 sm:px-8">
                      <p className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-[#DFB96F]">
                        Search Results · {visibleItems.length}{' '}
                        {visibleItems.length === 1 ? 'Dish' : 'Dishes'} Found
                      </p>
                      <p className="mt-1 font-serif text-sm italic text-[#E7DEC9]/90">
                        Matching &ldquo;{portalSearch.trim()}&rdquo; across all PIYO menu categories
                      </p>
                    </div>
                  ) : activeCategoryMeta?.subtitle ? (
                    <div className="mx-auto mb-5 flex max-w-2xl flex-col items-center px-5 text-center sm:mb-6 sm:px-8">
                      <div className="flex items-center justify-center gap-2.5 text-[10px] font-bold uppercase tracking-[0.22em] text-[#DFB96F]/85">
                        <span
                          aria-hidden="true"
                          className="h-px w-6 bg-gradient-to-r from-transparent to-[#DFB96F]/55 sm:w-10"
                        />
                        <span>
                          {visibleItems.length}{' '}
                          {visibleItems.length === 1 ? 'Selection' : 'Selections'}
                        </span>
                        <span
                          aria-hidden="true"
                          className="h-px w-6 bg-gradient-to-l from-transparent to-[#DFB96F]/55 sm:w-10"
                        />
                      </div>
                      <p className="mt-1 font-serif text-[12.5px] italic leading-relaxed text-[#E7DEC9]/88 sm:text-[13.5px]">
                        {activeCategoryMeta.subtitle}
                      </p>
                    </div>
                  ) : null}

                  {visibleItems.length > 0 ? (
                    renderDishCards(visibleItems)
                  ) : (
                    <div className="mx-auto max-w-md px-5 py-10 text-center text-[#FAF6EC]">
                      <div className="rounded-3xl border border-[#DFB96F]/25 bg-[#0D1C11]/90 p-6 shadow-xl">
                        <p className="font-serif text-xl font-semibold">
                          No dishes matched &ldquo;{portalSearch.trim()}&rdquo;
                        </p>
                        <p className="mt-1.5 text-xs text-[#B7C7BD]">
                          Try searching for Cansi, Inasal, Bulalo, Crispy Pata, Pizza, or Mango.
                        </p>
                        <button
                          type="button"
                          onClick={() => setPortalSearch('')}
                          className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#DFB96F] px-5 py-2 text-xs font-bold text-[#08130B] transition hover:bg-[#E7C88B]"
                        >
                          Clear Search
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Pinned Bottom Warm Beige Heritage Banner Strip */}
            <div
              aria-hidden="true"
              className="relative z-10 w-full shrink-0 border-t border-[#0D1C11]/20 bg-[#ECE2CC]"
            >
              <div
                className="h-[11px] w-full border-b border-[#0D1C11]/20 bg-[#E6D9BE]"
                style={{
                  backgroundImage: BANIG_STRIP_BG,
                  backgroundRepeat: 'repeat-x',
                  backgroundPosition: 'center',
                }}
              />
              <div className="h-6 w-full bg-[#ECE2CC]" />
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
