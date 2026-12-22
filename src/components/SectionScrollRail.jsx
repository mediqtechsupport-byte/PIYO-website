import React from 'react';

const SECTIONS = [
  { id: 'home', num: '01', label: 'Home' },
  { id: 'history', num: '02', label: 'Our Story' },
  { id: 'craft', num: '03', label: 'House Cansi' },
  { id: 'spotlight', num: '04', label: 'Signature Dishes' },
  { id: 'menu', num: '05', label: 'Menu' },
  { id: 'heritage', num: '06', label: 'Heritage' },
  { id: 'reviews', num: '07', label: 'Reviews' },
  { id: 'visit', num: '08', label: 'Visit Us' },
];

// Sections whose right edge sits on warm parchment (#F5EFE2) rather than twilight obsidian/pine
const LIGHT_RIGHT_EDGE_SECTIONS = new Set(['craft', 'spotlight']);

export function SectionScrollRail({ activeSection, onNavigate }) {
  const normalizedSection = activeSection === 'faq' ? 'visit' : activeSection;
  const activeIndex = Math.max(
    0,
    SECTIONS.findIndex((item) => item.id === normalizedSection)
  );
  const activeItem = SECTIONS[activeIndex] || SECTIONS[0];
  const isLight = LIGHT_RIGHT_EDGE_SECTIONS.has(activeSection);
  const progressPct =
    SECTIONS.length > 1 ? (activeIndex / (SECTIONS.length - 1)) * 100 : 0;

  return (
    <nav
      aria-label="Page section indicator"
      className="pointer-events-none fixed right-3.5 top-1/2 z-30 hidden -translate-y-1/2 flex-col items-center select-none xl:right-5 xl:flex"
    >
      {/* Active Folio Numeral */}
      <span
        aria-hidden="true"
        className={`font-serif text-[11px] italic tracking-[0.06em] tabular-nums transition-colors duration-500 ${
          isLight
            ? 'text-[#8F6A27]'
            : 'text-[#E8C984] [text-shadow:0_1px_8px_rgba(0,0,0,0.85)]'
        }`}
      >
        {activeItem.num}
      </span>

      {/* Top Tapered Hairline Stem */}
      <span
        aria-hidden="true"
        className={`my-1.5 block h-4 w-px transition-colors duration-500 ${
          isLight
            ? 'bg-gradient-to-b from-transparent via-[#9D752E]/50 to-[#9D752E]/20'
            : 'bg-gradient-to-b from-transparent via-[#DFB96F]/55 to-[#DFB96F]/18'
        }`}
      />

      {/* Continuous Spine + Geometric Diamond Nodes */}
      <div className="pointer-events-auto relative flex flex-col items-center">
        {/* Continuous Hairline Track & Live Gold Progress Filament */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[14px] left-1/2 top-[14px] w-px -translate-x-1/2"
        >
          <div
            className={`h-full w-full transition-colors duration-500 ${
              isLight ? 'bg-[#0D1C11]/14' : 'bg-[#FAF6EC]/18'
            }`}
          />
          <div
            className={`absolute left-0 top-0 w-full transition-[height,background-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isLight
                ? 'bg-gradient-to-b from-[#9D752E]/45 to-[#9D752E]'
                : 'bg-gradient-to-b from-[#DFB96F]/45 to-[#EED191] shadow-[0_0_8px_rgba(223,185,111,0.55)]'
            }`}
            style={{ height: `${progressPct}%` }}
          />
        </div>

        {SECTIONS.map((item, idx) => {
          const isActive = item.id === activeItem.id;
          const isPassed = idx < activeIndex;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-label={`Jump to ${item.label}`}
              aria-current={isActive ? 'location' : undefined}
              className="group relative flex h-7 w-7 items-center justify-center focus-visible:outline-none"
            >
              {/* Hover / Focus Frosted Editorial Tag */}
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute right-full mr-2.5 flex items-center gap-2 whitespace-nowrap rounded-full border px-2.5 py-1 opacity-0 backdrop-blur-md transition-all duration-300 ease-out translate-x-1.5 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100 ${
                  isLight
                    ? 'border-[#0D1C11]/14 bg-[#FAF6EC]/92 text-[#0D1C11] shadow-[0_8px_24px_-8px_rgba(13,28,17,0.22)]'
                    : 'border-[#DFB96F]/28 bg-[#08130B]/86 text-[#FAF6EC] shadow-[0_10px_28px_-8px_rgba(0,0,0,0.75)]'
                }`}
              >
                <span
                  className={`font-serif text-[10px] italic tabular-nums ${
                    isLight ? 'text-[#9D752E]' : 'text-[#DFB96F]'
                  }`}
                >
                  {item.num}
                </span>
                <span
                  className={`h-2.5 w-px ${
                    isLight ? 'bg-[#0D1C11]/15' : 'bg-[#DFB96F]/30'
                  }`}
                />
                <span className="text-[9.5px] font-medium uppercase tracking-[0.2em]">
                  {item.label}
                </span>
              </span>

              {/* Active Outer Rotated Halo Diamond */}
              <span
                aria-hidden="true"
                className={`absolute h-[15px] w-[15px] rotate-45 border transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  isActive
                    ? isLight
                      ? 'scale-100 border-[#9D752E]/75 bg-[#F5EFE2]/85 opacity-100 shadow-[0_0_12px_rgba(157,117,46,0.24)]'
                      : 'scale-100 border-[#DFB96F]/75 bg-[#08130B]/65 opacity-100 shadow-[0_0_14px_rgba(223,185,111,0.42)]'
                    : 'scale-50 border-transparent opacity-0 group-focus-visible:scale-100 group-focus-visible:border-[#DFB96F]/60 group-focus-visible:opacity-100'
                }`}
              />

              {/* Center Faceted Diamond Jewel */}
              <span
                aria-hidden="true"
                className={`relative block rotate-45 transition-all duration-300 ease-out ${
                  isActive
                    ? isLight
                      ? 'h-[6px] w-[6px] bg-[#9D752E] shadow-[0_0_6px_rgba(157,117,46,0.45)]'
                      : 'h-[6px] w-[6px] bg-[#F1D596] shadow-[0_0_10px_rgba(241,213,150,0.85)]'
                    : isPassed
                    ? isLight
                      ? 'h-[5px] w-[5px] border border-[#9D752E]/75 bg-[#F5EFE2] group-hover:scale-125 group-hover:bg-[#9D752E]'
                      : 'h-[5px] w-[5px] border border-[#DFB96F]/70 bg-[#0A170E] group-hover:scale-125 group-hover:bg-[#DFB96F]'
                    : isLight
                    ? 'h-[4.5px] w-[4.5px] border border-[#0D1C11]/35 bg-[#F5EFE2] group-hover:scale-125 group-hover:border-[#9D752E] group-hover:bg-[#9D752E]/85'
                    : 'h-[4.5px] w-[4.5px] border border-[#FAF6EC]/42 bg-[#08130B]/90 shadow-[0_0_4px_rgba(0,0,0,0.75)] group-hover:scale-125 group-hover:border-[#DFB96F] group-hover:bg-[#DFB96F]/90'
                }`}
              />
            </button>
          );
        })}
      </div>

      {/* Bottom Tapered Hairline Stem */}
      <span
        aria-hidden="true"
        className={`my-1.5 block h-4 w-px transition-colors duration-500 ${
          isLight
            ? 'bg-gradient-to-t from-transparent via-[#0D1C11]/25 to-[#0D1C11]/10'
            : 'bg-gradient-to-t from-transparent via-[#FAF6EC]/28 to-[#FAF6EC]/10'
        }`}
      />

      {/* Total Folio Numeral */}
      <span
        aria-hidden="true"
        className={`font-serif text-[10px] italic tracking-[0.06em] tabular-nums transition-colors duration-500 ${
          isLight
            ? 'text-[#0D1C11]/40'
            : 'text-[#FAF6EC]/42 [text-shadow:0_1px_6px_rgba(0,0,0,0.8)]'
        }`}
      >
        08
      </span>
    </nav>
  );
}
