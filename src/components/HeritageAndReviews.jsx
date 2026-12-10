import React from 'react';
import {
  Star,
  Quote,
  ArrowUpRight,
  Calendar,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import { MENU_ITEMS, RESTAURANT_INFO, TESTIMONIALS } from '../data/menuData';
import { useSectionReveal } from '../hooks/useSectionReveal';

const SOLIHIYA_GOLD_BG =
  "url(\"data:image/svg+xml,%3Csvg width='48' height='48' viewBox='0 0 48 48' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' stroke='%23DFB96F' stroke-width='0.8'%3E%3Cpath d='M0 24H48M24 0V48M0 0L48 48M48 0L0 48' opacity='0.35'/%3E%3Crect x='12' y='12' width='24' height='24' rx='3'/%3E%3C/g%3E%3C/svg%3E\")";

const HERITAGE_STATS = [
  {
    figure: '7:00 AM',
    label: 'Fri–Sun Early Open',
    note: 'Misty ridge mornings with hot espresso, silog comfort & early bowls.',
  },
  {
    figure: '100%',
    label: 'Real Negros Batwan',
    note: 'Authentic Ilonggo souring fruit, kadyos, tanglad & annatto oil.',
  },
  {
    figure: `${MENU_ITEMS.length}`,
    label: 'Cooked-to-Order Dishes',
    note: 'Slow-simmered soups, outdoor charcoal sinugba, 10″ pizzas, cheesecakes & coolers.',
  },
];

const COLLAGE_TILES = [
  {
    id: 'breakfast',
    col: 0,
    delay: '110ms',
    image: './images/dish-silog.jpg',
    alt: 'A Taste of Home Filipino morning plate along Tagaytay ridge',
    eyebrow: 'Fri–Sun · 7:00 AM',
    title: 'A Taste of Home',
    cta: 'Full Menu',
    action: 'menu',
  },
  {
    id: 'coolers',
    col: 0,
    delay: '220ms',
    image: './images/dish-refreshers.jpg',
    alt: 'PIYO Tropical Fruit Coolers and Mango Dragon Swirl shakes',
    eyebrow: 'Tropical Coolers · ₱197',
    title: 'Mango Dragon Swirl',
    cta: 'Order',
    dishId: 'mango-dragon-swirl',
  },
  {
    id: 'pizza',
    col: 1,
    delay: '170ms',
    image: './images/dish-pasta-pizza.jpg',
    alt: 'Creamy Fettuccine and Filipino Pork Adobo 10-inch Pizza',
    eyebrow: 'Artisan 10″ Pizza · ₱677',
    title: 'Pork Adobo Pizza',
    cta: 'Order',
    dishId: 'pork-adobo-pizza',
  },
  {
    id: 'feast',
    col: 1,
    delay: '280ms',
    image: './images/dish-specials.jpg',
    alt: 'Crispy Pata and Sizzling Sisig family sharing platter',
    eyebrow: 'Sharing Feast · ₱1,379',
    title: 'Crispy Pata Platter',
    cta: 'Order',
    dishId: 'crispy-pata',
  },
];

const REVIEW_DISH_LINKS = {
  averilla: 'bacolod-cansi',
  'foodpanda-highlights': 'bacolod-chicken-inasal',
  'km64-venue': 'crispy-pata',
};

const NOTE_STYLES = [
  {
    cardTilt: 'md:-rotate-[1.35deg] md:hover:rotate-0 md:hover:-translate-y-1.5',
    tapeTilt: '-rotate-[2.4deg]',
  },
  {
    cardTilt: 'md:translate-y-2 md:rotate-[0.65deg] md:hover:rotate-0 md:hover:-translate-y-1',
    tapeTilt: 'rotate-[1.6deg]',
  },
  {
    cardTilt: 'md:rotate-[1.25deg] md:hover:rotate-0 md:hover:-translate-y-1.5',
    tapeTilt: '-rotate-[1.9deg]',
  },
];

function TornPaperEdge() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 360 14"
      preserveAspectRatio="none"
      className="pointer-events-none block h-[13px] w-full -mt-px text-[#EFE5CE]"
    >
      <path
        d="M0 0 H360 V6.5 L351 11 L342 5.5 L331 12 L321 6 L310 11.5 L299 5 L288 12.5 L276 6.5 L265 11.5 L254 5.5 L243 12 L231 6 L220 11 L209 5.5 L197 12.5 L186 6 L175 11.5 L164 5 L152 12 L141 6.5 L130 11 L119 5.5 L107 12.5 L96 6 L85 11.5 L73 5.5 L62 12 L51 6 L40 11.5 L29 5 L18 11.5 L8 6.5 L0 9.5 Z"
        fill="currentColor"
      />
      <path
        d="M0 9.5 L8 6.5 L18 11.5 L29 5 L40 11.5 L51 6 L62 12 L73 5.5 L85 11.5 L96 6 L107 12.5 L119 5.5 L130 11 L141 6.5 L152 12 L164 5 L175 11.5 L186 6 L197 12.5 L209 5.5 L220 11 L231 6 L243 12 L254 5.5 L265 11.5 L276 6.5 L288 12.5 L299 5 L310 11.5 L321 6 L331 12 L342 5.5 L351 11 L360 6.5"
        fill="none"
        stroke="rgba(13,28,17,0.14)"
        strokeWidth="1"
      />
    </svg>
  );
}

export function HeritageAndReviews({
  onSelectDishById,
  onExploreMenu,
  onReserveTable,
}) {
  const [heritageRef, heritageRevealed] = useSectionReveal(0.06);
  const [reviewsRef, reviewsRevealed] = useSectionReveal(0.06);

  const handleTileActivate = (tile) => {
    if (tile.dishId && onSelectDishById) {
      onSelectDishById(tile.dishId);
      return;
    }
    if (onExploreMenu) {
      onExploreMenu();
    }
  };

  const renderTile = (tile) => (
    <div
      key={tile.id}
      data-revealed={heritageRevealed ? 'true' : 'false'}
      style={{ transitionDelay: tile.delay }}
      className="piyo-reveal-scale"
    >
      <button
        type="button"
        onClick={() => handleTileActivate(tile)}
        aria-label={`${tile.title} — ${tile.cta}`}
        className="group relative block w-full overflow-hidden rounded-3xl border border-[#DFB96F]/30 bg-[#08130B] text-left shadow-[0_22px_48px_-22px_rgba(0,0,0,0.78)] transition-[border-color,transform] duration-300 hover:-translate-y-0.5 hover:border-[#DFB96F]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB96F]"
      >
        <div className="relative aspect-[4/3] w-full overflow-hidden">
          <img
            src={tile.image}
            alt={tile.alt}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.06]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#08130B] via-[#08130B]/28 to-transparent"
          />
          {/* Delicate Gold Corner Frame Accents */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-3 h-3 w-3 rounded-tl-md border-l border-t border-[#DFB96F]/50 opacity-75 transition-opacity duration-300 group-hover:opacity-100"
          />
          {/* Interactive Order / View Badge */}
          <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full border border-[#DFB96F]/45 bg-[#08130B]/88 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#DFB96F] transition-colors duration-200 group-hover:bg-[#DFB96F] group-hover:text-[#08130B]">
            <span>{tile.cta}</span>
            <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
          </span>
        </div>

        {/* Uniform Champagne-Gold Caption Strip */}
        <div className="heritage-tile-caption relative border-t border-[#DFB96F]/15 bg-gradient-to-b from-[#0E1E12] to-[#08130B] px-3.5 py-3 sm:px-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#DFB96F]">
            {tile.eyebrow}
          </p>
          <p className="mt-0.5 font-serif text-sm font-semibold leading-snug text-[#FAF6EC] transition-colors group-hover:text-[#F2D595] sm:text-base">
            {tile.title}
          </p>
        </div>
      </button>
    </div>
  );

  const leftTiles = COLLAGE_TILES.filter((t) => t.col === 0);
  const rightTiles = COLLAGE_TILES.filter((t) => t.col === 1);

  return (
    <>
      {/* Negros Heritage & Interactive Culinary Gallery Section */}
      <section
        ref={heritageRef}
        id="heritage"
        className="relative flex min-h-[var(--stage-h)] flex-col justify-center overflow-hidden border-y border-[#DFB96F]/15 bg-[#0A180E]/58 py-12 text-[#FAF6EC] sm:py-16"
      >
        <div aria-hidden="true" data-page-seam className="piyo-page-seam" />
        {/* Warm Radial Hearth Accent */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 46% 52% at 80% 42%, rgba(223,185,111,0.09) 0%, transparent 70%)',
          }}
        />

        <div data-page-stage="heritage" className="relative mx-auto w-full max-w-7xl px-5 sm:px-8 xl:px-14 2xl:px-8">
          <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
            {/* Left Editorial Heritage Column */}
            <div className="lg:col-span-6">
              <div
                data-revealed={heritageRevealed ? 'true' : 'false'}
                style={{ transitionDelay: '0ms' }}
                className="piyo-reveal inline-flex items-center gap-2 rounded-full border border-[#DFB96F]/35 bg-[#08130B]/75 px-3.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.2em] text-[#DFB96F]"
              >
                <Sparkles className="h-3 w-3 text-[#DFB96F]" aria-hidden="true" />
                <span>Negros Craft · Tagaytay Ridge</span>
              </div>

              <h2
                data-revealed={heritageRevealed ? 'true' : 'false'}
                style={{ transitionDelay: '65ms' }}
                className="piyo-reveal mt-3.5 font-serif text-3xl font-semibold leading-[1.12] tracking-[-0.02em] sm:text-4xl lg:text-[2.5rem]"
              >
                Negros is known for many things,{' '}
                <span className="italic font-medium text-[#DFB96F]">
                  but its food tells a much bigger story.
                </span>
              </h2>

              <p
                data-revealed={heritageRevealed ? 'true' : 'false'}
                style={{ transitionDelay: '125ms' }}
                className="piyo-reveal mt-3.5 max-w-[54ch] text-sm leading-relaxed text-[#D8E3DB] sm:text-[15px] sm:leading-7"
              >
                Along Km.&nbsp;64 of the Tagaytay–Nasugbu Highway, PIYO pairs heirloom
                Negrense ingredients — tangy <em>batwan</em>, earthy <em>kadyos</em>,
                fragrant <em>tanglad</em>, and warm annatto oil — with misty mountain
                mornings and generous sharing feasts built for lingering.
              </p>

              {/* 3 Distinct Editorial Stat Plaques with Solihiya Corner Framing */}
              <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {HERITAGE_STATS.map((stat, idx) => (
                  <div
                    key={stat.label}
                    data-revealed={heritageRevealed ? 'true' : 'false'}
                    style={{ transitionDelay: `${185 + idx * 65}ms` }}
                    className="piyo-reveal-scale relative overflow-hidden rounded-2xl border border-[#DFB96F]/22 bg-gradient-to-b from-[#112013]/92 to-[#08130B]/92 p-4 shadow-[0_16px_34px_-18px_rgba(0,0,0,0.65)]"
                  >
                    {/* Top Champagne-Gold Hairline Sheen */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-[#DFB96F]/45 to-transparent"
                    />
                    {/* Subtle Corner Solihiya Weave */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute right-0 top-0 h-16 w-16 opacity-[0.14]"
                      style={{
                        backgroundImage: SOLIHIYA_GOLD_BG,
                        backgroundSize: '36px 36px',
                        WebkitMaskImage:
                          'radial-gradient(circle at 100% 0%, black 0%, transparent 74%)',
                        maskImage:
                          'radial-gradient(circle at 100% 0%, black 0%, transparent 74%)',
                      }}
                    />
                    {/* Fine Gold Corner Bracket */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute right-2.5 top-2.5 h-2.5 w-2.5 rounded-tr-sm border-r border-t border-[#DFB96F]/40"
                    />

                    <p className="relative font-serif text-2xl font-semibold leading-none tracking-tight text-[#DFB96F] sm:text-[1.6rem]">
                      {stat.figure}
                    </p>
                    <h3 className="relative mt-2 text-xs font-bold uppercase tracking-[0.12em] text-[#FAF6EC]">
                      {stat.label}
                    </h3>
                    <p className="relative mt-1.5 text-[11.5px] leading-relaxed text-[#C4D5C9]">
                      {stat.note}
                    </p>
                  </div>
                ))}
              </div>

              {/* Clean Interactive Heritage Actions */}
              <div
                data-revealed={heritageRevealed ? 'true' : 'false'}
                style={{ transitionDelay: '360ms' }}
                className="piyo-reveal mt-6 flex flex-wrap items-center gap-3"
              >
                <button
                  type="button"
                  onClick={onReserveTable}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#DFB96F] px-5 py-2 text-xs font-bold tracking-wide text-[#08130B] shadow-md transition hover:bg-[#E8C988] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB96F] sm:text-[13px]"
                >
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reserve a Family Table</span>
                </button>
                <span className="text-[11.5px] text-[#A8BCB0]">
                  Tap any photo on the right to inspect or order directly.
                </span>
              </div>
            </div>

            {/* Right Interactive Staggered Editorial Collage (All 4 Frames Captioned & Clickable) */}
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:col-span-6">
              <div className="space-y-3 sm:space-y-4">
                {leftTiles.map(renderTile)}
              </div>
              <div className="mt-5 space-y-3 sm:mt-7 sm:space-y-4">
                {rightTiles.map(renderTile)}
              </div>
            </div>
          </div>
        </div>
        <div aria-hidden="true" className="piyo-snap-end pointer-events-none h-px w-full" />
      </section>

      {/* Handcrafted Torn-Parchment Guest Notes & Verified Rating Banner */}
      <section
        ref={reviewsRef}
        id="reviews"
        className="relative flex min-h-[var(--stage-h)] flex-col justify-center overflow-hidden bg-[#0C1B11]/54 py-12 text-[#FAF6EC] sm:py-16"
      >
        <div aria-hidden="true" data-page-seam className="piyo-page-seam" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(223,185,111,0.14),transparent_52%),radial-gradient(circle_at_bottom_right,rgba(13,28,17,0.55),transparent_58%)]"
        />

        <div data-page-stage="reviews" className="relative mx-auto w-full max-w-7xl px-5 sm:px-8 xl:px-14 2xl:px-8">
          {/* Header + Verified Tagaytay Diner Rating Summary Banner */}
          <div
            className="reviews-header piyo-reveal flex flex-col items-center text-center"
            data-revealed={reviewsRevealed ? 'true' : 'false'}
          >
            <p className="text-[10.5px] font-bold uppercase tracking-[0.24em] text-[#DFB96F]">
              Guest Notes &amp; Highlights · Tagaytay
            </p>
            <h2 className="reviews-title mt-2 font-serif text-3xl font-semibold tracking-[-0.02em] text-[#FAF6EC] sm:text-4xl">
              Loved by{' '}
              <span className="italic font-medium text-[#DFB96F]">
                Tagaytay Diners
              </span>
            </h2>

            {/* Signature Obsidian & Champagne-Gold Rating Summary Crest */}
            <div className="reviews-crest mt-4 inline-flex flex-wrap items-center justify-center gap-x-4 gap-y-2 rounded-2xl border border-[#DFB96F]/30 bg-gradient-to-r from-[#09150C]/95 via-[#102014]/95 to-[#09150C]/95 px-4 py-2.5 shadow-[0_18px_36px_-18px_rgba(0,0,0,0.7)] sm:rounded-full sm:px-6">
              <div className="flex items-center gap-2">
                <span className="font-serif text-2xl font-bold leading-none text-[#DFB96F]">
                  {RESTAURANT_INFO.rating.score}
                </span>
                <div className="flex items-center gap-0.5" aria-label={`${RESTAURANT_INFO.rating.score} out of 5 stars`}>
                  {[...Array(5)].map((_, i) => (
                    <Star
                      key={i}
                      className="h-3.5 w-3.5 fill-[#DFB96F] text-[#DFB96F]"
                      aria-hidden="true"
                    />
                  ))}
                </div>
              </div>

              <span
                aria-hidden="true"
                className="hidden h-4 w-px bg-[#DFB96F]/25 sm:inline-block"
              />

              <span className="text-xs font-medium text-[#E1ECE5]">
                {RESTAURANT_INFO.rating.breakdown}
              </span>

              <span
                aria-hidden="true"
                className="hidden h-4 w-px bg-[#DFB96F]/25 md:inline-block"
              />

              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#DFB96F]">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Facebook &amp; Dine-In Guests</span>
              </span>
            </div>
          </div>

          {/* 3 Handcrafted Torn-Parchment Guest Notes with Subtle Organic Tilt & Deckled Bottom Edge */}
          <div className="reviews-grid mt-11 grid grid-cols-1 items-stretch gap-10 md:grid-cols-3 md:gap-7">
            {TESTIMONIALS.map((item, idx) => {
              const noteStyle = NOTE_STYLES[idx % NOTE_STYLES.length];
              const linkedDishId = REVIEW_DISH_LINKS[item.id];
              const scoreChips = [
                { label: 'Food', value: item.ratings.food },
                { label: 'Service', value: item.ratings.service },
                { label: 'Vibe', value: item.ratings.atmosphere },
              ];

              return (
                <div
                  key={item.id}
                  data-revealed={reviewsRevealed ? 'true' : 'false'}
                  style={{ transitionDelay: `${95 + idx * 85}ms` }}
                  className="piyo-reveal-scale flex"
                >
                  <article
                    className={`reviews-card group relative flex w-full flex-col transition-transform duration-300 ease-out will-change-transform ${noteStyle.cardTilt}`}
                  >
                    {/* Hand-Pinned Masking Tape Strip at Top Center */}
                    <span
                      aria-hidden="true"
                      className={`parchment-tape pointer-events-none absolute -top-2.5 left-1/2 z-20 h-5 w-24 -translate-x-1/2 rounded-[2px] ${noteStyle.tapeTilt}`}
                    />

                    {/* Main Archival Parchment Body */}
                    <div className="reviews-note-body parchment-note relative flex flex-1 flex-col justify-between rounded-t-xl border-x border-t border-[#E0D2B4] px-5 pb-5 pt-7 text-[#222B23] shadow-[0_24px_48px_-20px_rgba(0,0,0,0.68)] sm:px-6">
                      {/* Subtle Archival Inner Hairline Border */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-3 top-3 bottom-0 rounded-t-lg border-x border-t border-[#0D1C11]/[0.07]"
                      />

                      <div className="relative">
                        {/* Stars + Highlight Dish Pill + Quote Mark */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-0.5">
                            {[...Array(5)].map((_, i) => (
                              <Star
                                key={i}
                                className="h-3.5 w-3.5 fill-[#C88E2B] text-[#C88E2B]"
                                aria-hidden="true"
                              />
                            ))}
                          </div>
                          <Quote
                            className="h-4 w-4 text-[#0D1C11]/25"
                            aria-hidden="true"
                          />
                        </div>

                        {item.highlightDish && (
                          <div className="reviews-dish-wrap mt-2.5">
                            {linkedDishId && onSelectDishById ? (
                              <button
                                type="button"
                                onClick={() => onSelectDishById(linkedDishId)}
                                className="inline-flex items-center gap-1 rounded-full border border-[#B08334]/35 bg-[#EFE3C8] px-2.5 py-0.5 text-[10.5px] font-bold tracking-wide text-[#6E4B11] transition hover:border-[#0D1C11]/40 hover:bg-[#0D1C11] hover:text-[#DFB96F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D1C11]"
                              >
                                <span>Loved: {item.highlightDish}</span>
                                <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                              </button>
                            ) : (
                              <span className="inline-flex items-center rounded-full border border-[#B08334]/30 bg-[#EFE3C8] px-2.5 py-0.5 text-[10.5px] font-bold tracking-wide text-[#6E4B11]">
                                Loved: {item.highlightDish}
                              </span>
                            )}
                          </div>
                        )}

                        <p className="reviews-quote mt-3 text-[13.5px] leading-[1.68] text-[#253127]">
                          &ldquo;{item.quote}&rdquo;
                        </p>
                      </div>

                      {/* Signature Author Footer + Crisp 3-Chip Rating Row */}
                      <div className="reviews-footer relative mt-5 border-t border-dashed border-[#0D1C11]/20 pt-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="reviews-author truncate font-serif text-lg font-bold text-[#0D1C11]">
                              — {item.author}
                            </p>
                            <p className="truncate text-[11px] font-medium text-[#4D6152]">
                              {item.source}
                            </p>
                          </div>
                          <img
                            src="./logo.svg"
                            alt="PIYO Verified Seal"
                            className="reviews-seal h-9 w-9 shrink-0 -rotate-6 rounded-full opacity-90 ring-1 ring-[#0D1C11]/25 transition-transform duration-300 group-hover:rotate-0"
                          />
                        </div>

                        <div className="reviews-chips mt-3 grid grid-cols-3 gap-1.5">
                          {scoreChips.map((chip) => (
                            <div
                              key={chip.label}
                              className="reviews-chip flex flex-col items-center rounded-lg border border-[#0D1C11]/10 bg-[#0D1C11]/[0.055] px-2 py-1.5 text-center"
                            >
                              <span className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#526557]">
                                {chip.label}
                              </span>
                              <span className="reviews-chip-val mt-0.5 inline-flex items-center gap-1 text-[11.5px] font-bold tabular-nums text-[#0D1C11]">
                                <span
                                  aria-hidden="true"
                                  className="h-1.5 w-1.5 rounded-full bg-[#C29645]"
                                />
                                {chip.value}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Authentic Hand-Torn Deckled Paper Bottom Edge */}
                    <TornPaperEdge />
                  </article>
                </div>
              );
            })}
          </div>
        </div>
        <div aria-hidden="true" className="piyo-snap-end pointer-events-none h-px w-full" />
      </section>
    </>
  );
}
