import React from 'react';
import {
  Star,
  ArrowUpRight,
  MapPin,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import { MENU_ITEMS, RESTAURANT_INFO, TESTIMONIALS } from '../data/menuData';
import { useSectionReveal } from '../hooks/useSectionReveal';
import TestimonialsVerticalMarquee from '@/components/ui/testimonials-with-verticalmarquee';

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
    id: 'indoor-hall',
    col: 0,
    delay: '110ms',
    webp: './images/piyo-indoor-hall.webp',
    image: './images/piyo-indoor-hall.jpg',
    alt: 'PIYO Grill & Restaurant Tagaytay evening smoke-free indoor dining hall with solid wood family tables, warm lamps, and stone columns',
    eyebrow: 'Smoke-Free Hall',
    title: 'Warm Evening Dining',
    cta: 'Visit Us',
    action: 'visit',
  },
  {
    id: 'indoor-lounge',
    col: 0,
    delay: '220ms',
    webp: './images/piyo-indoor-lounge.webp',
    image: './images/piyo-indoor-lounge.jpg',
    alt: 'PIYO Grill & Restaurant Tagaytay indoor wooden family tables, tan chairs, white-shaded floor lamps, and Tagaytay greenery outside the windows',
    eyebrow: 'Family Tables · 6–8 Pax',
    title: 'Built to Linger',
    cta: 'Full Menu',
    action: 'menu',
  },
  {
    id: 'indoor-windows',
    col: 1,
    delay: '170ms',
    webp: './images/piyo-indoor-windows.webp',
    image: './images/piyo-indoor-windows.jpg',
    alt: 'PIYO Grill & Restaurant Tagaytay window-side high-top seating, stone pillars with warm sconces, and circular green PIYO sign outside',
    eyebrow: 'Km. 64 · Window Seating',
    title: 'Stone & Sconce Bar',
    cta: 'Visit Us',
    action: 'visit',
  },
  {
    id: 'indoor-main',
    col: 1,
    delay: '280ms',
    webp: './images/piyo-indoor-main.webp',
    image: './images/piyo-indoor-main.jpg',
    alt: 'PIYO Grill & Restaurant Tagaytay sunlit main dining room with solid wood tables, dessert display counter, and floor-to-ceiling windows',
    eyebrow: 'Inside PIYO Tagaytay',
    title: 'Sunlit Main Dining Hall',
    cta: 'Full Menu',
    action: 'menu',
  },
];

const REVIEW_DISH_LINKS = {
  averilla: 'bacolod-cansi',
  gasis: 'bacolod-cansi',
  pearson: 'bacolod-chicken-inasal',
  'jo-martin': 'cheesy-beef-lumpia',
  'doug-smyth': 'pork-adobo-pizza',
  'maybell-torres': 'tagaytay-bulalo',
};

const MARQUEE_TESTIMONIALS = TESTIMONIALS.map((item) => ({
  id: item.id,
  name: item.author,
  handle: item.source,
  review: item.quote,
  photo: item.photo,
  photoAlt: item.photoAlt,
  ratings: item.ratings,
  highlightDish: item.highlightDish,
  dishId: REVIEW_DISH_LINKS[item.id],
  ratingStars: 5,
}));

export function HeritageAndReviews({
  onSelectDishById,
  onExploreMenu,
  onReserveTable,
}) {
  const [heritageRef, heritageRevealed] = useSectionReveal(0.06);

  const handleTileActivate = (tile) => {
    if (tile.dishId && onSelectDishById) {
      onSelectDishById(tile.dishId);
      return;
    }
    if (tile.action === 'visit' && onReserveTable) {
      onReserveTable();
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
          <picture className="block h-full w-full">
            {tile.webp && <source srcSet={tile.webp} type="image/webp" />}
            <img
              src={tile.image}
              alt={tile.alt}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.06]"
            />
          </picture>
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
        className="relative flex min-h-[var(--page-stage-h,var(--stage-h))] flex-col justify-center overflow-x-clip border-y border-[#DFB96F]/15 bg-[#0A180E]/58 py-12 text-[#FAF6EC] sm:py-16"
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
          <div className="grid items-center gap-8 md:grid-cols-12 md:gap-6 lg:gap-10">
            {/* Left Editorial Heritage Column */}
            <div className="md:col-span-6">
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
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Visit Us at Km. 64</span>
                </button>
                <span className="text-[11.5px] text-[#A8BCB0]">
                  Real views inside our smoke-free dining hall along Km.&nbsp;64.
                </span>
              </div>
            </div>

            {/* Right Interactive Staggered Editorial Collage (All 4 Frames Captioned & Clickable) */}
            <div className="grid grid-cols-2 gap-3 sm:gap-4 md:col-span-6">
              <div className="space-y-3 sm:space-y-4">
                {leftTiles.map(renderTile)}
              </div>
              <div className="mt-5 space-y-3 sm:mt-7 sm:space-y-4">
                {rightTiles.map(renderTile)}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Vertical Marquee Torn-Parchment Guest Reviews & Verified Rating Banner */}
      <section
        id="reviews"
        className="relative flex min-h-[var(--page-stage-h,var(--stage-h))] flex-col justify-center overflow-x-clip bg-[#0C1B11]/54 py-8 text-[#FAF6EC] sm:py-10"
      >
        <div aria-hidden="true" data-page-seam className="piyo-page-seam" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(223,185,111,0.14),transparent_52%),radial-gradient(circle_at_bottom_right,rgba(13,28,17,0.55),transparent_58%)]"
        />

        <div data-page-stage="reviews" className="relative mx-auto w-full max-w-7xl px-4 sm:px-8 xl:px-14 2xl:px-8">
          <TestimonialsVerticalMarquee
            testimonials={MARQUEE_TESTIMONIALS}
            eyebrow="Guest Notes & Highlights · Tagaytay"
            title="Loved by"
            accentWord="Tagaytay Diners"
            desktopColumns={3}
            tabletColumns={3}
            mobileColumns={1}
            speed={1}
            onSelectDishById={onSelectDishById}
            cardVariant="parchment"
            headerExtra={
              <div className="reviews-crest mt-3.5 inline-flex flex-wrap items-center justify-center gap-x-4 gap-y-2 rounded-2xl border border-[#DFB96F]/30 bg-gradient-to-r from-[#09150C]/95 via-[#102014]/95 to-[#09150C]/95 px-4 py-2 shadow-[0_18px_36px_-18px_rgba(0,0,0,0.7)] sm:rounded-full sm:px-6">
                <div className="flex items-center gap-2">
                  <span className="font-serif text-2xl font-bold leading-none text-[#DFB96F]">
                    {RESTAURANT_INFO.rating.score}
                  </span>
                  <div
                    className="flex items-center gap-0.5"
                    aria-label={`${RESTAURANT_INFO.rating.score} out of 5 stars`}
                  >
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
                  <span>Instagram &amp; Facebook Guests</span>
                </span>
              </div>
            }
          />
        </div>
      </section>
    </>
  );
}
