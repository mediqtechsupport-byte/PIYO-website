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
      className="relative flex min-h-[var(--stage-h)] flex-col justify-between overflow-hidden border-y border-[#DFB96F]/15 bg-[#08130B] text-[#FAF6EC]"
    >
      {/* Expanding Champagne-Gold Page Transition Seam */}
      <div aria-hidden="true" data-page-seam className="piyo-page-seam" />

      {/* Full-Bleed Real PIYO Grill & Restaurant Twilight Architectural Background — Mobile (9:16) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 lg:hidden"
      >
        <picture className="block h-full w-full">
          <source srcSet="./images/piyo-story-bg-mobile.webp" type="image/webp" />
          <img
            src="./images/piyo-story-bg-mobile.jpg"
            alt=""
            loading="lazy"
            decoding="async"
            className="h-full w-full select-none object-cover object-[center_24%]"
          />
        </picture>
      </div>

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

      {/* Atmospheric Contrast Scrim — Soft Twilight Vignette That Lets Typography Breathe Without Dimming the PIYO Facade */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 lg:hidden"
        style={{
          background:
            'linear-gradient(180deg, rgba(6,15,9,0.25) 0%, rgba(6,15,9,0.04) 16%, rgba(6,15,9,0.02) 42%, rgba(6,15,9,0.72) 58%, rgba(6,15,9,0.94) 76%, rgba(5,12,7,0.98) 100%)',
        }}
      />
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
        className="relative z-10 flex flex-1 flex-col justify-end lg:justify-between"
      >
        {/* Upper / Left Editorial Masthead — Cradled Cleanly in the Misty Pine Negative Space (Zero Collision with PIYO Roofline) */}
        <div className="mx-auto w-full max-w-[1440px] px-5 pb-4 pt-[clamp(235px,36svh,325px)] sm:px-8 sm:pt-[clamp(300px,44svh,420px)] lg:flex lg:flex-1 lg:items-center lg:px-12 lg:py-10 xl:px-16 2xl:px-20">
          <div className="mx-auto flex max-w-xl flex-col items-center text-center lg:mx-0 lg:max-w-[31rem] lg:items-start lg:text-left xl:max-w-[34rem]">
            {/* Refined Architectural Eyebrow */}
            <div
              data-revealed={revealed ? 'true' : 'false'}
              style={{ transitionDelay: '0ms' }}
              className="piyo-reveal flex items-center justify-center gap-3 text-[10px] font-medium uppercase tracking-[0.28em] text-[#DFB96F] sm:text-[11px] lg:justify-start"
            >
              <span
                className="h-px w-7 bg-[#DFB96F]/65"
                aria-hidden="true"
              />
              <span>Our Story · {RESTAURANT_INFO.established}</span>
              <span
                className="h-px w-7 bg-[#DFB96F]/55 lg:hidden"
                aria-hidden="true"
              />
            </div>

            {/* Magazine-Scale Display Serif Headline */}
            <h2
              data-revealed={revealed ? 'true' : 'false'}
              style={{ transitionDelay: '75ms' }}
              className="piyo-reveal mt-3 font-serif text-[2rem] font-normal leading-[1.04] tracking-[-0.025em] text-[#FAF6EC] drop-shadow-[0_6px_28px_rgba(3,9,5,0.9)] sm:mt-4 sm:text-[2.65rem] lg:text-[3.1rem] lg:leading-[1.02] xl:text-[3.55rem]"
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
              className="piyo-reveal mt-4 hidden h-px w-14 bg-gradient-to-r from-[#DFB96F]/80 via-[#DFB96F]/30 to-transparent lg:block"
            />

            {/* Understated Editorial Copy */}
            <p
              data-revealed={revealed ? 'true' : 'false'}
              style={{ transitionDelay: '150ms' }}
              className="piyo-reveal mt-3 max-w-[38ch] text-[13px] font-normal leading-[1.65] text-[#D7E4DB] drop-shadow-[0_2px_14px_rgba(4,10,6,0.9)] sm:mt-4 sm:text-[14.5px] lg:mt-4 lg:max-w-[37ch] lg:text-[15px] lg:leading-[1.72]"
            >
              Honest batwan-soured cansi and live outdoor charcoal sinugba —
              served in a quiet, smoke-free sanctuary along Km.&nbsp;64.
            </p>

            {/* Quiet Luxury Actions — One Luminous Gold Primary Pill + One Understated Editorial Link */}
            <div
              data-revealed={revealed ? 'true' : 'false'}
              style={{ transitionDelay: '220ms' }}
              className="piyo-reveal mt-5 flex flex-wrap items-center justify-center gap-3 sm:mt-7 sm:gap-5 lg:mt-7 lg:justify-start"
            >
              <button
                type="button"
                onClick={onExploreCraft}
                className="group inline-flex min-h-[42px] items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[#DFB96F] px-5 py-2.5 text-xs font-bold tracking-[0.04em] text-[#08130B] shadow-[0_14px_30px_-10px_rgba(223,185,111,0.45)] transition duration-300 hover:bg-[#E9CC8E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB96F] sm:min-h-[44px] sm:px-6 sm:text-[13px]"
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
                className="group inline-flex min-h-[42px] items-center justify-center gap-2 whitespace-nowrap border-b border-[#FAF6EC]/30 px-1 py-2 text-xs font-medium tracking-[0.06em] text-[#FAF6EC]/90 transition duration-300 hover:border-[#DFB96F] hover:text-[#DFB96F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB96F] sm:text-[13px]"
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

        {/* Grounded Bottom Architectural Heritage Ledger — Anchored Along the Dark Stone Courtyard Floor (Zero Floating Card Box!) */}
        <div
          data-revealed={revealed ? 'true' : 'false'}
          style={{ transitionDelay: '260ms' }}
          className="piyo-reveal relative z-10 border-t border-[#FAF6EC]/12 bg-gradient-to-t from-[#050D08]/95 via-[#07130B]/82 to-[#07130B]/45 backdrop-blur-[3px]"
        >
          <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-5 py-4 sm:px-8 sm:py-5 lg:flex-row lg:items-center lg:justify-between lg:gap-8 lg:px-12 lg:py-5 xl:px-16 2xl:px-20">
            <dl className="grid flex-1 grid-cols-3 divide-x divide-[#FAF6EC]/12 lg:max-w-3xl">
              {PILLARS.map((item, idx) => (
                <div
                  key={item.num}
                  className={`${
                    idx === 0
                      ? 'pr-2.5 sm:pr-5 lg:pr-7'
                      : idx === 1
                      ? 'px-2.5 sm:px-5 lg:px-7'
                      : 'pl-2.5 sm:pl-5 lg:pl-7'
                  }`}
                >
                  <div className="flex items-baseline gap-2">
                    <dt className="font-serif text-[11px] italic text-[#DFB96F] sm:text-xs">
                      {item.num}
                    </dt>
                    <dd className="font-serif text-[12.5px] font-medium leading-tight tracking-wide text-[#FAF6EC] sm:text-[15px]">
                      {item.title}
                    </dd>
                  </div>
                  <p className="mt-1 text-[10px] leading-snug text-[#B8C9BE] sm:text-[11.5px] lg:pl-[22px]">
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
