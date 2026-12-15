import React from 'react';
import { ArrowRight, MapPin } from 'lucide-react';
import { RESTAURANT_INFO } from '../data/menuData';
import { useSectionReveal } from '../hooks/useSectionReveal';

const PILLARS = [
  {
    num: '01',
    title: 'Negros Roots',
    note: 'Real batwan & daily prep',
  },
  {
    num: '02',
    title: 'Smoke-Free Hall',
    note: 'Outdoor charcoal sinugba',
  },
  {
    num: '03',
    title: 'Built to Linger',
    note: 'Family tables & free refills',
  },
];

export function HistorySection({ onExploreCraft, onVisitPlace }) {
  const [revealRef, revealed] = useSectionReveal(0.08);
  return (
    <section
      ref={revealRef}
      id="history"
      className="relative flex min-h-[var(--page-stage-h,var(--stage-h))] flex-col justify-between overflow-hidden border-y border-[#DFB96F]/15 bg-[#07120B] text-[#FAF6EC]"
    >
      {/* Expanding Champagne-Gold Page Transition Seam */}
      <div aria-hidden="true" data-page-seam className="piyo-page-seam" />

      {/* Full-Bleed Real PIYO Grill & Restaurant Twilight Architectural Background — Desktop (16:9) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden lg:block"
      >
        <picture className="block h-full w-full">
          <source srcSet="./images/piyo-story-bg-desktop.webp" type="image/webp" />
          <img
            src="./images/piyo-story-bg-desktop.jpg"
            alt="PIYO Grill & Restaurant in Tagaytay City glowing warmly beneath misty Benguet pines at twilight"
            loading="lazy"
            decoding="async"
            className="h-full w-full select-none object-cover object-[74%_center] xl:object-[66%_center] 2xl:object-center"
          />
        </picture>
      </div>

      {/* Desktop Atmospheric Contrast Scrim — Lets Left Editorial Typography Breathe Without Dimming the PIYO Facade */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden lg:block"
        style={{
          background:
            'linear-gradient(102deg, rgba(5,13,8,0.94) 0%, rgba(6,15,9,0.82) 24%, rgba(7,17,10,0.42) 42%, rgba(8,19,11,0.04) 58%, rgba(8,19,11,0.14) 100%), linear-gradient(180deg, rgba(5,13,8,0.45) 0%, transparent 18%, transparent 74%, rgba(4,10,6,0.92) 100%)',
        }}
      />

      {/* Main Editorial Spread Container */}
      <div
        data-page-stage="history"
        className="relative z-10 flex flex-1 flex-col justify-between"
      >
        {/* Mobile & Tablet In-Flow Architectural Photo Stage — Keeps 100% of the Real PIYO Facade Unobstructed Above Copy */}
        <div
          aria-hidden="true"
          className="relative aspect-[16/11] w-full shrink-0 overflow-hidden bg-[#07120B] sm:aspect-[16/10] lg:hidden"
        >
          <picture className="block h-full w-full">
            <source srcSet="./images/piyo-story-bg-mobile.webp" type="image/webp" />
            <img
              src="./images/piyo-story-bg-mobile.jpg"
              alt="PIYO Grill & Restaurant in Tagaytay City glowing warmly beneath twilight pines"
              loading="lazy"
              decoding="async"
              className="h-full w-full select-none object-cover object-[center_32%]"
            />
          </picture>
          {/* Seamless Twilight Top & Bottom Melt Into the Obsidian Courtyard Canvas */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(7,18,11,0.34) 0%, rgba(7,18,11,0.02) 18%, rgba(7,18,11,0.0) 64%, rgba(7,18,11,0.74) 86%, #07120B 100%)',
            }}
          />
        </div>

        {/* Editorial Masthead — Below the Facade on Mobile, Cradled in the Left Pine Negative Space on Desktop */}
        <div className="relative z-10 mx-auto -mt-2 flex w-full max-w-[1440px] flex-1 items-center px-5 pb-6 pt-3 sm:px-8 sm:pb-8 sm:pt-4 lg:mt-0 lg:px-12 lg:py-10 xl:px-16 2xl:px-20">
          <div className="mx-auto flex w-full max-w-xl flex-col items-center text-center lg:mx-0 lg:max-w-[31rem] lg:items-start lg:text-left xl:max-w-[34rem]">
            {/* Refined Architectural Eyebrow */}
            <div
              data-revealed={revealed ? 'true' : 'false'}
              style={{ transitionDelay: '0ms' }}
              className="piyo-reveal flex items-center justify-center gap-3 text-[10px] font-medium uppercase tracking-[0.28em] text-[#DFB96F] sm:text-[11px] lg:justify-start"
            >
              <span
                className="h-px w-6 bg-[#DFB96F]/60 sm:w-7"
                aria-hidden="true"
              />
              <span>Our Story · {RESTAURANT_INFO.established}</span>
              <span
                className="h-px w-6 bg-[#DFB96F]/60 sm:w-7 lg:hidden"
                aria-hidden="true"
              />
            </div>

            {/* Magazine-Scale Display Serif Headline */}
            <h2
              data-revealed={revealed ? 'true' : 'false'}
              style={{ transitionDelay: '75ms' }}
              className="piyo-reveal mt-3 font-serif text-[2rem] font-normal leading-[1.06] tracking-[-0.025em] text-[#FAF6EC] drop-shadow-[0_6px_28px_rgba(3,9,5,0.9)] sm:mt-4 sm:text-[2.65rem] lg:text-[3.1rem] lg:leading-[1.02] xl:text-[3.55rem]"
            >
              From Negros Hearth
              <span className="mt-0.5 block italic font-normal text-[#E5C178]">
                to Tagaytay&rsquo;s Ridge.
              </span>
            </h2>

            {/* Delicate Gold Hairline Breath */}
            <div
              data-revealed={revealed ? 'true' : 'false'}
              style={{ transitionDelay: '120ms' }}
              aria-hidden="true"
              className="piyo-reveal mt-3.5 h-px w-12 bg-gradient-to-r from-transparent via-[#DFB96F]/65 to-transparent lg:mt-4 lg:w-14 lg:from-[#DFB96F]/80 lg:via-[#DFB96F]/30 lg:to-transparent"
            />

            {/* Understated Editorial Copy */}
            <p
              data-revealed={revealed ? 'true' : 'false'}
              style={{ transitionDelay: '150ms' }}
              className="piyo-reveal mt-3.5 max-w-[36ch] text-[13px] font-normal leading-[1.68] text-[#D2E0D6] sm:mt-4 sm:text-[14.5px] lg:max-w-[37ch] lg:text-[15px] lg:leading-[1.72] lg:drop-shadow-[0_2px_14px_rgba(4,10,6,0.9)]"
            >
              Honest batwan-soured cansi and live outdoor charcoal sinugba —
              served in a quiet, smoke-free sanctuary along Km.&nbsp;64.
            </p>

            {/* Quiet Luxury Actions — Balanced Pair on Mobile, Luminous Pill + Hairline Link on Desktop */}
            <div
              data-revealed={revealed ? 'true' : 'false'}
              style={{ transitionDelay: '220ms' }}
              className="piyo-reveal mt-5 flex flex-wrap items-center justify-center gap-2 sm:mt-6 sm:gap-4 lg:mt-7 lg:justify-start lg:gap-5"
            >
              <button
                type="button"
                onClick={onExploreCraft}
                className="group inline-flex min-h-[42px] items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#DFB96F] px-4 py-2.5 text-[11.5px] font-bold tracking-[0.025em] text-[#08130B] shadow-[0_14px_30px_-10px_rgba(223,185,111,0.45)] transition duration-300 hover:bg-[#E9CC8E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB96F] sm:min-h-[44px] sm:gap-2 sm:px-6 sm:text-[13px] sm:tracking-[0.04em]"
              >
                <span>See #1 House Cansi</span>
                <ArrowRight
                  className="h-3.5 w-3.5 shrink-0 transition-transform duration-300 group-hover:translate-x-1 sm:h-4 sm:w-4"
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                onClick={onVisitPlace}
                className="group inline-flex min-h-[42px] items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[#FAF6EC]/18 bg-[#FAF6EC]/[0.04] px-3.5 py-2.5 text-[11.5px] font-medium tracking-[0.03em] text-[#FAF6EC]/90 transition duration-300 hover:border-[#DFB96F]/60 hover:text-[#DFB96F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB96F] sm:min-h-[44px] sm:px-4 sm:text-[13px] lg:rounded-none lg:border-0 lg:border-b lg:border-[#FAF6EC]/30 lg:bg-transparent lg:px-1 lg:py-2 lg:tracking-[0.06em] lg:hover:border-[#DFB96F]"
              >
                <MapPin
                  className="h-3.5 w-3.5 shrink-0 text-[#DFB96F]"
                  aria-hidden="true"
                />
                <span>Directions · Km. 64</span>
              </button>
            </div>
          </div>
        </div>

        {/* Grounded Bottom Architectural Heritage Ledger — Clean Aligned 3-Column Rhythm on Mobile & Desktop */}
        <div
          data-revealed={revealed ? 'true' : 'false'}
          style={{ transitionDelay: '260ms' }}
          className="piyo-reveal relative z-10 border-t border-[#FAF6EC]/12 bg-gradient-to-t from-[#050D08]/95 via-[#07130B]/88 to-[#07130B]/65 backdrop-blur-[3px]"
        >
          <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 py-4 sm:px-8 sm:py-5 lg:flex-row lg:items-center lg:justify-between lg:gap-8 lg:px-12 lg:py-5 xl:px-16 2xl:px-20">
            <dl className="grid flex-1 grid-cols-3 divide-x divide-[#FAF6EC]/12 lg:max-w-3xl">
              {PILLARS.map((item, idx) => (
                <div
                  key={item.num}
                  className={`flex flex-col items-center text-center lg:items-start lg:text-left ${
                    idx === 0
                      ? 'pr-2 sm:pr-5 lg:pr-7'
                      : idx === 1
                      ? 'px-2 sm:px-5 lg:px-7'
                      : 'pl-2 sm:pl-5 lg:pl-7'
                  }`}
                >
                  <div className="flex flex-col items-center gap-0.5 lg:flex-row lg:items-baseline lg:gap-2">
                    <dt className="font-serif text-[10.5px] italic text-[#DFB96F] sm:text-xs">
                      {item.num}
                    </dt>
                    <dd className="whitespace-nowrap font-serif text-[11.5px] font-medium leading-tight tracking-wide text-[#FAF6EC] sm:text-[14px] lg:text-[15px]">
                      {item.title}
                    </dd>
                  </div>
                  <p className="mt-1 max-w-[15ch] text-[10px] leading-[1.35] text-[#B8C9BE] sm:max-w-none sm:text-[11.5px] lg:pl-[22px]">
                    {item.note}
                  </p>
                </div>
              ))}
            </dl>

            {/* Subtle Architectural Location Signature on Desktop Right */}
            <div className="hidden shrink-0 items-center gap-3 text-right lg:flex">
              <span
                aria-hidden="true"
                className="h-7 w-px bg-gradient-to-b from-transparent via-[#DFB96F]/45 to-transparent"
              />
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#DFB96F]">
                  Authentic Ilonggo Kitchen
                </p>
                <p className="mt-0.5 text-[11px] tracking-[0.06em] text-[#B8C9BE]">
                  Km. 64 Tagaytay–Nasugbu Hwy · Cavite
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
