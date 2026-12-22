import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Clock,
  Flame,
  Users,
  MapPin,
  Sparkles,
  BookOpen,
  Star,
} from 'lucide-react';
import { getDishStory } from '../data/dishStories';

function cleanDisplayOption(label) {
  return String(label || '')
    .replace(/\s*·\s*₱[\d,]+/g, '')
    .replace(/\s*\(₱[\d,]+\)/g, '')
    .trim();
}

function getStudioDishPhotoSrc(imagePath) {
  const match = String(imagePath || '').match(
    /\/images\/([^/]+)\.(?:jpg|jpeg|png|webp)$/i
  );
  if (!match) return imagePath;
  return `./images/view-dish/${match[1]}.webp?v=3`;
}

export function DishDetailModal({ dish, onClose }) {
  useEffect(() => {
    if (!dish) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [dish, onClose]);

  if (!dish) return null;

  const variants = dish.variants?.length ? dish.variants : [];
  const story = getDishStory(dish);

  return createPortal(
    <div
      className="piyo-backdrop-in fixed inset-0 z-[54] flex items-end justify-center bg-[#040B06]/78 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${dish.name} details`}
    >
      <div
        className="piyo-sheet-in relative flex max-h-[calc(var(--dvh-full,100vh)*0.9)] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-[#DFB96F]/25 bg-gradient-to-b from-[#0E2215] via-[#0B1B11] to-[#08150D] text-[#FAF6EC] shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Photo */}
        <div className="relative h-52 shrink-0 overflow-hidden bg-[#061009] sm:h-56">
          <img
            src={getStudioDishPhotoSrc(dish.image)}
            alt={dish.name}
            onError={(e) => {
              const img = e.currentTarget;
              if (img.dataset.fallbackApplied) return;
              img.dataset.fallbackApplied = '1';
              img.src = dish.image;
            }}
            className="h-full w-full object-cover object-[50%_54%]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0D2114] via-[#08130B]/30 to-black/25" />

          <button
            type="button"
            onClick={onClose}
            className="absolute right-3.5 top-3.5 flex h-11 w-11 items-center justify-center rounded-full border border-[#DFB96F]/30 bg-[#08130B]/80 text-[#FAF6EC] backdrop-blur-md transition hover:border-[#DFB96F] hover:bg-[#0D1C11] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB96F]"
            aria-label="Close dish details"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="absolute bottom-3.5 left-4 right-4 flex items-end justify-between gap-3">
            <div>
              {dish.badge && (
                <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                  <span className="inline-block rounded-full bg-[#DFB96F] px-2.5 py-0.5 text-[11px] font-bold text-[#08130B]">
                    {dish.badge}
                  </span>
                </div>
              )}
              <h3 className="font-serif text-2xl font-semibold leading-tight text-[#FAF6EC] sm:text-3xl">
                {dish.name}
              </h3>
            </div>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Quick Metadata Chips */}
          <div className="flex flex-wrap gap-2 text-xs text-[#E4EDE7]">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DFB96F]/22 bg-[#07130B]/80 px-3 py-1 font-medium">
              <Users className="h-3.5 w-3.5 text-[#DFB96F]" />
              {dish.serving}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DFB96F]/22 bg-[#07130B]/80 px-3 py-1 font-medium">
              <Clock className="h-3.5 w-3.5 text-[#DFB96F]" />
              {dish.prepTime}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DFB96F]/22 bg-[#07130B]/80 px-3 py-1 font-medium">
              <Flame className="h-3.5 w-3.5 text-[#DFB96F]" />
              {dish.spiceLevel}
            </span>
          </div>

          {/* Origin & PIYO Craft Story */}
          {story && (
            <div className="rounded-2xl border border-[#DFB96F]/22 bg-[#112618]/85 p-3.5 space-y-2.5 shadow-[inset_0_1px_0_rgba(223,185,111,0.12)]">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#DFB96F]/35 bg-[#DFB96F]/12 px-2.5 py-0.5 text-[10.5px] font-semibold text-[#F3D89A]">
                <MapPin className="h-3 w-3 shrink-0 text-[#DFB96F]" aria-hidden="true" />
                <span>Originated: {story.origin}</span>
              </div>

              <div>
                <h4 className="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-[#DFB96F]">
                  <BookOpen className="h-3 w-3" aria-hidden="true" />
                  <span>What It Is &amp; Origin</span>
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-[#DCE7DF] sm:text-[13px]">
                  {story.whatItIs}
                </p>
              </div>

              <div className="border-t border-[#DFB96F]/15 pt-2">
                <h4 className="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-[#F2D595]">
                  <Sparkles className="h-3 w-3 text-[#DFB96F]" aria-hidden="true" />
                  <span>From the PIYO Kitchen</span>
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-[#CEDCD3] sm:text-[13px]">
                  {story.piyoWay}
                </p>
              </div>
            </div>
          )}

          {/* What's Inside Ingredients */}
          {dish.ingredients?.length > 0 && (
            <div>
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#DFB96F]/90">
                Crafted With
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {dish.ingredients.map((item) => (
                  <span
                    key={item}
                    className="rounded-full border border-[#DFB96F]/20 bg-[#08150D]/85 px-2.5 py-1 text-xs font-medium text-[#D9E5DD]"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Available Serving Options (Informational) */}
          {variants.length > 1 && (
            <div>
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#DFB96F]/90">
                Available Styles &amp; Cuts
              </h4>
              <div className="flex flex-wrap gap-2">
                {variants.map((v) => (
                  <span
                    key={v.label}
                    className="inline-flex items-center rounded-full border border-[#DFB96F]/28 bg-[#08150D]/85 px-3 py-1.5 text-xs font-semibold text-[#FAF6EC]"
                  >
                    {cleanDisplayOption(v.label)}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Compact Diner Notes (1–2) */}
          {story?.reviews?.length > 0 && (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#DFB96F]/90">
                  PIYO Diner Notes
                </h4>
                <span className="inline-flex items-center gap-0.5">
                  {[...Array(5)].map((_, i) => (
                    <Star
                      key={i}
                      className="h-3 w-3 fill-[#DFB96F] text-[#DFB96F]"
                      aria-hidden="true"
                    />
                  ))}
                </span>
              </div>
              <div className="space-y-2">
                {story.reviews.slice(0, 2).map((rev, idx) => (
                  <blockquote
                    key={`${dish.id}-modal-rev-${idx}`}
                    className="rounded-xl border border-[#DFB96F]/20 bg-[#07130B]/85 px-3.5 py-2.5"
                  >
                    <p className="text-xs italic leading-relaxed text-[#E4EDE7]">
                      &ldquo;{rev.quote}&rdquo;
                    </p>
                    <footer className="mt-1.5 flex items-center justify-between text-[10.5px] font-semibold text-[#DFB96F]">
                      <span>&mdash; {rev.author}</span>
                      <span className="rounded-full border border-[#DFB96F]/25 bg-[#DFB96F]/10 px-2 py-0.5 text-[9px] uppercase tracking-wider text-[#E9CA86]">
                        {rev.tag}
                      </span>
                    </footer>
                  </blockquote>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sticky Showcase Footer Bar */}
        <div className="flex items-center justify-between gap-3 border-t border-[#DFB96F]/16 bg-[#08150D]/95 px-5 py-3.5 pb-safe">
          <div className="flex items-center gap-2 text-xs font-medium text-[#C5D5CA]">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#DFB96F]" aria-hidden="true" />
            <span>Served fresh at Km. 64 · Tagaytay</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-full bg-[#DFB96F] px-5 py-2.5 text-xs font-bold tracking-wide text-[#08130B] shadow-sm transition hover:bg-[#E8C988]"
          >
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
