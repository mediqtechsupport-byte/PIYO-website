"use client";

import * as React from "react";
import { Star, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

export type TestimonialRatingSet = {
  food: string;
  service: string;
  atmosphere: string;
};

export type KineticTestimonialItem = {
  id?: string;
  name: string;
  handle: string;
  review: string;
  avatar?: string;
  photo?: string;
  photoAlt?: string;
  ratings?: TestimonialRatingSet;
  highlightDish?: string;
  dishId?: string;
  ratingStars?: number;
};

export type KineticTestimonialProps = {
  testimonials: KineticTestimonialItem[];
  title?: string;
  subtitle?: string;
  desktopColumns?: number;
  tabletColumns?: number;
  mobileColumns?: number;
  speed?: number;
  onSelectDishById?: (dishId: string) => void;
  className?: string;
  viewportClassName?: string;
  cardVariant?: "parchment" | "minimal";
};

function TornPaperEdge({ flip = false }: { flip?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 360 12"
      preserveAspectRatio="none"
      className={cn(
        "pointer-events-none block h-[11px] w-full",
        flip ? "-mb-px rotate-180 text-[#FAF5E8]" : "-mt-px text-[#EFE5CE]"
      )}
    >
      <path
        d="M0 0 H360 V5.5 L351 10 L342 4.8 L331 10.6 L321 5.2 L310 10.2 L299 4.5 L288 11 L276 5.6 L265 10.2 L254 4.9 L243 10.6 L231 5.2 L220 9.8 L209 4.8 L197 11 L186 5.3 L175 10.1 L164 4.4 L152 10.6 L141 5.6 L130 9.8 L119 4.8 L107 10.9 L96 5.3 L85 10.2 L73 4.8 L62 10.6 L51 5.2 L40 10.1 L29 4.5 L18 10.1 L8 5.6 L0 8.5 Z"
        fill="currentColor"
      />
      <path
        d="M0 8.5 L8 5.6 L18 10.1 L29 4.5 L40 10.1 L51 5.2 L62 10.6 L73 4.8 L85 10.2 L96 5.3 L107 10.9 L119 4.8 L130 9.8 L141 5.6 L152 10.6 L164 4.4 L175 10.1 L186 5.3 L197 11 L209 4.8 L220 9.8 L231 5.2 L243 10.6 L254 4.9 L265 10.2 L276 5.6 L288 11 L299 4.5 L310 10.2 L321 5.2 L331 10.6 L342 4.8 L351 10 L360 5.5"
        fill="none"
        stroke="rgba(13,28,17,0.13)"
        strokeWidth="1"
      />
    </svg>
  );
}

const CARD_TILTS = [
  "md:-rotate-[0.75deg] hover:rotate-0",
  "md:rotate-[0.65deg] hover:rotate-0",
  "md:-rotate-[0.45deg] hover:rotate-0",
  "md:rotate-[0.8deg] hover:rotate-0",
];

const TAPE_TILTS = [
  "-rotate-[2.2deg]",
  "rotate-[1.7deg]",
  "-rotate-[1.4deg]",
  "rotate-[2.1deg]",
];

/**
 * Distributes reviews across columns with staggered starting offsets so
 * adjacent columns never display the same guest note side-by-side.
 */
function buildColumnItems(
  items: KineticTestimonialItem[],
  colIndex: number,
  totalCols: number
): KineticTestimonialItem[] {
  if (items.length === 0) return [];
  const offset =
    totalCols > 1 ? Math.floor((colIndex * items.length) / totalCols) : 0;
  // Guarantee a tall seamless track even when there are only 2–4 real reviews
  const rotated = items.map((_, i) => items[(i + offset) % items.length]);
  if (rotated.length === 1) return [...rotated, ...rotated, ...rotated, ...rotated];
  if (rotated.length === 2) return [...rotated, ...rotated];
  return rotated;
}

function ParchmentReviewCard({
  item,
  index,
  onSelectDishById,
}: {
  item: KineticTestimonialItem;
  index: number;
  onSelectDishById?: (dishId: string) => void;
}) {
  const starCount = item.ratingStars ?? 5;
  const tiltClass = CARD_TILTS[index % CARD_TILTS.length];
  const tapeClass = TAPE_TILTS[index % TAPE_TILTS.length];
  const paragraphs = item.review
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <article
      className={cn(
        "group relative mx-auto flex w-full flex-col transition-transform duration-300 ease-out will-change-transform",
        tiltClass
      )}
    >
      {/* Masking Tape Strip */}
      <span
        aria-hidden="true"
        className={cn(
          "parchment-tape pointer-events-none absolute -top-2.5 left-1/2 z-20 h-4.5 w-20 -translate-x-1/2 rounded-[2px]",
          tapeClass
        )}
      />

      {/* Archival Top Torn Edge */}
      <TornPaperEdge flip />

      {/* Warm Speckled Parchment Note Body */}
      <div className="parchment-note relative flex flex-col border-x border-[#E0D2B4] px-4 pb-3.5 pt-4 text-[#232D24] shadow-[0_22px_40px_-20px_rgba(0,0,0,0.68)] sm:px-5">
        {/* Subtle inner ruled frame */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-2.5 inset-y-2 rounded-sm border border-[#0D1C11]/[0.06]"
        />

        {/* Centered 5 Gold Stars */}
        <div
          className="relative flex items-center justify-center gap-0.5"
          aria-label={`${starCount} out of 5 stars`}
        >
          {Array.from({ length: 5 }).map((_, starIdx) => (
            <Star
              key={starIdx}
              className={cn(
                "h-3.5 w-3.5",
                starIdx < starCount
                  ? "fill-[#C89626] text-[#C89626]"
                  : "fill-[#D6C9AE] text-[#D6C9AE]"
              )}
              aria-hidden="true"
            />
          ))}
        </div>

        {/* Review Body Copy (preserves exact guest paragraph breaks) */}
        <div className="relative mt-2.5 space-y-2 text-center text-[12.25px] leading-[1.52] text-[#2B3328] sm:text-[12.75px]">
          {paragraphs.map((para, pIdx) => (
            <p key={pIdx}>{para}</p>
          ))}
        </div>

        {/* Centered Author Signature */}
        <div className="relative mt-2.5 text-center">
          <p className="font-serif text-[15px] font-bold tracking-tight text-[#0D1C11]">
            &ndash; {item.name}
          </p>
          <p className="mt-0.5 text-[10px] font-medium tracking-[0.04em] text-[#566658]">
            {item.handle}
          </p>
        </div>

        {/* Optional Clickable Dish Highlight */}
        {item.highlightDish && (
          <div className="relative mt-2 flex justify-center">
            {item.dishId && onSelectDishById ? (
              <button
                type="button"
                onClick={() => onSelectDishById(item.dishId!)}
                className="inline-flex items-center gap-1 rounded-full border border-[#B08334]/35 bg-[#EFE3C8] px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-[#6E4B11] transition hover:border-[#0D1C11]/40 hover:bg-[#0D1C11] hover:text-[#DFB96F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D1C11]"
              >
                <span>Loved: {item.highlightDish}</span>
                <ArrowUpRight className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
              </button>
            ) : (
              <span className="inline-flex items-center rounded-full border border-[#B08334]/30 bg-[#EFE3C8] px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-[#6E4B11]">
                Loved: {item.highlightDish}
              </span>
            )}
          </div>
        )}

        {/* Polaroid Photo + Food / Service / Atmosphere Ratings + PIYO Seal */}
        {(item.photo || item.ratings) && (
          <div className="relative mt-3 flex items-center justify-between gap-2.5 border-t border-dashed border-[#0D1C11]/18 pt-2.5">
            {item.photo && (
              <div className="w-[74px] shrink-0 -rotate-[2deg] bg-white p-1 pb-2.5 shadow-[0_6px_14px_-4px_rgba(8,19,11,0.34)] ring-1 ring-[#0D1C11]/10 transition-transform duration-300 group-hover:rotate-0 sm:w-[82px]">
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#1D231E]">
                  <img
                    src={item.photo}
                    alt={item.photoAlt || `Guest table photo shared by ${item.name}`}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>
            )}

            {item.ratings && (
              <dl className="flex-1 space-y-0.5 text-[11px] font-bold leading-[1.35] text-[#283123] sm:text-[11.5px]">
                <div className="flex items-center justify-start gap-1">
                  <dt className="text-[#4B584A]">Food:</dt>
                  <dd className="tabular-nums text-[#0D1C11]">{item.ratings.food}</dd>
                </div>
                <div className="flex items-center justify-start gap-1">
                  <dt className="text-[#4B584A]">Service:</dt>
                  <dd className="tabular-nums text-[#0D1C11]">{item.ratings.service}</dd>
                </div>
                <div className="flex items-center justify-start gap-1">
                  <dt className="text-[#4B584A]">Atmosphere:</dt>
                  <dd className="tabular-nums text-[#0D1C11]">{item.ratings.atmosphere}</dd>
                </div>
              </dl>
            )}

            <img
              src="./logo.svg"
              alt="PIYO Grill Verified Guest Note"
              className="h-9 w-9 shrink-0 -rotate-6 rounded-full opacity-95 shadow-sm ring-1 ring-[#0D1C11]/25 transition-transform duration-300 group-hover:rotate-0 sm:h-10 sm:w-10"
            />
          </div>
        )}
      </div>

      {/* Archival Bottom Torn Edge */}
      <TornPaperEdge />
    </article>
  );
}

function MinimalReviewCard({ item }: { item: KineticTestimonialItem }) {
  return (
    <article className="flex w-full flex-col rounded-2xl border border-[#DFB96F]/25 bg-[#0C1B11]/90 p-5 text-[#FAF6EC] shadow-lg">
      <div className="flex items-center gap-0.5">
        {Array.from({ length: item.ratingStars ?? 5 }).map((_, i) => (
          <Star
            key={i}
            className="h-3.5 w-3.5 fill-[#DFB96F] text-[#DFB96F]"
            aria-hidden="true"
          />
        ))}
      </div>
      <p className="mt-3 text-sm leading-relaxed text-[#E3ECE5]">{item.review}</p>
      <div className="mt-4 flex items-center gap-3 border-t border-[#DFB96F]/15 pt-3">
        {item.avatar && (
          <img
            src={item.avatar}
            alt={item.name}
            className="h-8 w-8 rounded-full object-cover ring-1 ring-[#DFB96F]/40"
          />
        )}
        <div className="min-w-0">
          <p className="truncate font-serif text-sm font-semibold text-[#FAF6EC]">
            {item.name}
          </p>
          <p className="truncate text-[11px] text-[#A8BCB0]">{item.handle}</p>
        </div>
      </div>
    </article>
  );
}

function MarqueeColumn({
  items,
  direction,
  durationSec,
  paused,
  onSelectDishById,
  cardVariant,
  visibilityClass,
  colKey,
}: {
  items: KineticTestimonialItem[];
  direction: "up" | "down";
  durationSec: number;
  paused: boolean;
  onSelectDishById?: (dishId: string) => void;
  cardVariant: "parchment" | "minimal";
  visibilityClass: string;
  colKey: string;
}) {
  return (
    <div
      className={cn(
        "relative h-full min-w-0 flex-1 overflow-hidden px-1.5 sm:px-2.5",
        visibilityClass
      )}
    >
      <div
        className={cn(
          "piyo-marquee-track flex flex-col will-change-transform",
          direction === "up"
            ? "animate-scroll-up-smooth"
            : "animate-scroll-down-smooth"
        )}
        style={{
          animationDuration: `${durationSec}s`,
          animationPlayState: paused ? "paused" : "running",
        }}
      >
        {/* Render two identical halves for a seamless infinite -50% <-> 0% vertical loop */}
        {[0, 1].map((dup) => (
          <div
            key={`${colKey}-dup-${dup}`}
            aria-hidden={dup === 1 ? "true" : undefined}
            className="flex flex-col gap-7 pb-7"
          >
            {items.map((item, idx) =>
              cardVariant === "parchment" ? (
                <ParchmentReviewCard
                  key={`${colKey}-${dup}-${item.id ?? item.name}-${idx}`}
                  item={item}
                  index={idx + dup}
                  onSelectDishById={dup === 0 ? onSelectDishById : undefined}
                />
              ) : (
                <MinimalReviewCard
                  key={`${colKey}-${dup}-${item.id ?? item.name}-${idx}`}
                  item={item}
                />
              )
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function KineticTestimonial({
  testimonials,
  title,
  subtitle,
  desktopColumns = 3,
  tabletColumns = 2,
  mobileColumns = 1,
  speed = 1,
  onSelectDishById,
  className,
  viewportClassName,
  cardVariant = "parchment",
}: KineticTestimonialProps) {
  const [hoverPaused, setHoverPaused] = React.useState(false);
  const paused = hoverPaused;

  const safeDesktopCols = Math.max(1, Math.min(5, Math.round(desktopColumns)));
  const safeTabletCols = Math.max(1, Math.min(safeDesktopCols, Math.round(tabletColumns)));
  const safeMobileCols = Math.max(1, Math.min(safeTabletCols, Math.round(mobileColumns)));
  const safeSpeed = Math.max(0.25, speed || 1);

  const durations = [36, 42, 38, 44, 40];

  return (
    <div className={cn("relative w-full", className)}>
      {(title || subtitle) && (
        <div className="mb-8 text-center">
          {title && (
            <h3 className="font-serif text-3xl font-semibold text-[#FAF6EC] sm:text-4xl">
              {title}
            </h3>
          )}
          {subtitle && (
            <p className="mx-auto mt-2 max-w-2xl text-sm text-[#C4D5C9] sm:text-base">
              {subtitle}
            </p>
          )}
        </div>
      )}

      {/* Vertical Marquee Viewport with Soft Fade Mask */}
      <div
        className={cn(
          "reviews-marquee-viewport group/marquee relative mx-auto w-full overflow-hidden",
          "h-[min(430px,calc(var(--page-stage-h,640px)-180px))] min-h-[300px] sm:h-[520px] md:h-[min(760px,calc(var(--page-stage-h,760px)-175px))] lg:h-[min(590px,calc(var(--page-stage-h,760px)-150px))]",
          viewportClassName
        )}
        style={{
          WebkitMaskImage:
            "linear-gradient(to bottom, transparent 0%, black 9%, black 91%, transparent 100%)",
          maskImage:
            "linear-gradient(to bottom, transparent 0%, black 9%, black 91%, transparent 100%)",
        }}
        onMouseEnter={() => setHoverPaused(true)}
        onMouseLeave={() => setHoverPaused(false)}
        onFocusCapture={() => setHoverPaused(true)}
        onBlurCapture={() => setHoverPaused(false)}
      >
        <div className="flex h-full w-full gap-1 sm:gap-2 lg:gap-4">
          {Array.from({ length: safeDesktopCols }).map((_, colIdx) => {
            const visibilityClass =
              colIdx < safeMobileCols
                ? "block"
                : colIdx < safeTabletCols
                  ? "hidden md:block"
                  : "hidden lg:block";
            const colItems = buildColumnItems(
              testimonials,
              colIdx,
              safeDesktopCols
            );
            const direction: "up" | "down" = colIdx % 2 === 0 ? "up" : "down";
            const durationSec = Math.round(
              durations[colIdx % durations.length] / safeSpeed
            );

            return (
              <MarqueeColumn
                key={`col-${colIdx}`}
                colKey={`col-${colIdx}`}
                items={colItems}
                direction={direction}
                durationSec={durationSec}
                paused={paused}
                onSelectDishById={onSelectDishById}
                cardVariant={cardVariant}
                visibilityClass={visibilityClass}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default KineticTestimonial;
