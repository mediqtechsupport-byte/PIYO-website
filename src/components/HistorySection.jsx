import React from 'react';
import { ArrowRight, MapPin } from 'lucide-react';
import { RESTAURANT_INFO } from '../data/menuData';
import { useSectionReveal } from '../hooks/useSectionReveal';

function PillarIcon({ type }) {
  if (type === 'roots') {
    // Artisan Mortar & Pestle / Negros Heritage Bowl (1.45px warm-gold line art)
    return (
      <svg
        viewBox="0 0 36 36"
        fill="none"
        className="h-6 w-6 shrink-0 text-[#DFB96F] sm:h-6.5 sm:w-6.5 lg:h-7 lg:w-7"
        aria-hidden="true"
      >
        <path
          d="M23.5 6.5L18.2 16.2"
          stroke="currentColor"
          strokeWidth="1.45"
          strokeLinecap="round"
        />
        <path
          d="M21.4 7.8C22.4 6.1 24.4 5.7 25.4 6.7C26.4 7.7 25.9 9.5 24.4 10.6"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeLinecap="round"
        />
        <path
          d="M7.5 16.5H28.5C28.2 22.8 23.8 27.2 18 27.2C12.2 27.2 7.8 22.8 7.5 16.5Z"
          stroke="currentColor"
          strokeWidth="1.45"
          strokeLinejoin="round"
        />
        <path
          d="M12.5 27.4L11.5 30H24.5L23.5 27.4"
          stroke="currentColor"
          strokeWidth="1.45"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M11.5 16.5C12.5 14.5 14.3 13.6 16.2 14.2"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (type === 'grill') {
    // Outdoor Charcoal Kettle Sinugba Grill with 3 rising smoke wisps
    return (
      <svg
        viewBox="0 0 36 36"
        fill="none"
        className="h-6 w-6 shrink-0 text-[#DFB96F] sm:h-6.5 sm:w-6.5 lg:h-7 lg:w-7"
        aria-hidden="true"
      >
        <path
          d="M13 12.2C12.2 10.5 13.8 9.2 13 7.5M18 11.5C17.2 9.8 18.8 8.3 18 6.5M23 12.2C22.2 10.5 23.8 9.2 23 7.5"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeLinecap="round"
        />
        <path
          d="M7.5 16H28.5"
          stroke="currentColor"
          strokeWidth="1.45"
          strokeLinecap="round"
        />
        <path
          d="M9.2 16C9.5 21.4 13.2 24.8 18 24.8C22.8 24.8 26.5 21.4 26.8 16"
          stroke="currentColor"
          strokeWidth="1.45"
          strokeLinejoin="round"
        />
        <path
          d="M13.6 24.3L11.2 30.2M22.4 24.3L24.8 30.2M12.3 27.8H23.7"
          stroke="currentColor"
          strokeWidth="1.45"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  // Family & Group Gathering (3-person silhouette line art)
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      className="h-6 w-6 shrink-0 text-[#DFB96F] sm:h-6.5 sm:w-6.5 lg:h-7 lg:w-7"
      aria-hidden="true"
    >
      <circle cx="18" cy="11.5" r="3.2" stroke="currentColor" strokeWidth="1.45" />
      <circle cx="10.2" cy="14" r="2.4" stroke="currentColor" strokeWidth="1.35" />
      <circle cx="25.8" cy="14" r="2.4" stroke="currentColor" strokeWidth="1.35" />
      <path
        d="M12.2 26.8V23.4C12.2 20.6 14.5 18.6 18 18.6C21.5 18.6 23.8 20.6 23.8 23.4V26.8"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinecap="round"
      />
      <path
        d="M6.2 26.8V24.2C6.2 22 7.8 20.5 10.4 20.5C11.4 20.5 12.2 20.7 12.9 21.1"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
      <path
        d="M29.8 26.8V24.2C29.8 22 28.2 20.5 25.6 20.5C24.6 20.5 23.8 20.7 23.1 21.1"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
      <path
        d="M8 29.2H28"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeOpacity="0.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

const PILLARS = [
  {
    num: '01',
    icon: 'roots',
    title: 'Negros Roots',
    note: 'Real batwan & daily prep',
  },
  {
    num: '02',
    icon: 'grill',
    title: 'Smoke-Free Hall',
    note: 'Outdoor charcoal sinugba',
  },
  {
    num: '03',
    icon: 'family',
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
      className="piyo-history-section relative flex min-h-[var(--page-stage-h,var(--stage-h))] flex-col justify-between overflow-hidden border-y border-[#DFB96F]/16 bg-[#081509] text-[#FAF6EC]"
    >
      {/* Expanding Champagne-Gold Page Transition Seam */}
      <div aria-hidden="true" data-page-seam className="piyo-page-seam" />

      {/* Main Unified Atmospheric Spread */}
      <div
        data-page-stage="history"
        className="relative z-10 flex min-h-0 flex-1 flex-col justify-between"
      >
        {/* Heroic Photo + Left Editorial Stage (Sits Cleanly ABOVE the Slim Bottom Strip so Planters Are Never Clipped) */}
        <div className="relative flex min-h-0 flex-1 flex-col justify-between lg:flex-row lg:items-center">
          {/* Desktop Full-Bleed Architectural Photograph Anchored to Planter Base Above the Strip */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 hidden overflow-hidden lg:block"
          >
            <picture className="block h-full w-full">
              <source srcSet="./images/piyo-story-bg-desktop.webp?v=5" type="image/webp" />
              <img
                src="./images/piyo-story-bg-desktop.jpg?v=5"
                alt="PIYO Grill & Restaurant in Tagaytay City glowing warmly beneath twilight Benguet pines"
                loading="lazy"
                decoding="async"
                className="h-full w-full select-none object-cover object-[58%_100%]"
              />
            </picture>
            {/* Subtle Dark Forest-Green Readability Veil on Left Canopy */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'linear-gradient(90deg, rgba(4,12,6,0.56) 0%, rgba(5,15,7,0.30) 24%, rgba(6,16,8,0.08) 42%, transparent 56%), linear-gradient(180deg, rgba(5,15,7,0.22) 0%, transparent 12%, transparent 88%, rgba(8,19,10,0.35) 100%)',
              }}
            />
          </div>

          {/* Mobile & Tablet Architectural Photo Stage — Full Warm-Lit PIYO Facade Above Copy */}
          <div
            aria-hidden="true"
            className="piyo-history-photo relative min-h-[135px] max-h-[min(42%,325px)] w-full flex-1 basis-[38%] overflow-hidden bg-[#081509] sm:max-h-[min(45%,420px)] lg:hidden"
          >
            <picture className="block h-full w-full">
              <source srcSet="./images/piyo-story-bg-mobile.webp?v=5" type="image/webp" />
              <img
                src="./images/piyo-story-bg-mobile.jpg?v=5"
                alt="PIYO Grill & Restaurant in Tagaytay City glowing warmly beneath twilight pines"
                loading="lazy"
                decoding="async"
                className="h-full w-full select-none object-cover object-bottom"
              />
            </picture>
            {/* Seamless Top & Bottom Melt Into Dark Forest-Green Canvas */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'linear-gradient(180deg, rgba(8,21,9,0.32) 0%, rgba(8,21,9,0.02) 16%, rgba(8,21,9,0.0) 68%, rgba(8,21,9,0.72) 88%, #081509 100%)',
              }}
            />
          </div>

          {/* Left-Aligned Luxury Editorial Copy Block — Exact Reference Typography, Colors, Glow & Pill Buttons */}
          <div className="piyo-history-copy relative z-10 mx-auto my-auto flex w-full max-w-[1440px] shrink-0 items-center px-4 pb-3 pt-2 min-[390px]:px-5 min-[390px]:pb-4 min-[390px]:pt-2.5 sm:px-8 sm:pb-6 sm:pt-4 lg:my-0 lg:px-14 lg:pb-12 lg:pt-4 xl:px-16 xl:pb-14 2xl:px-20">
            <div className="mx-auto flex w-full max-w-xl flex-col items-center text-center lg:mx-0 lg:max-w-[36rem] lg:items-start lg:text-left xl:max-w-[40rem]">
              {/* Warm Gold Dash + Uppercase Eyebrow */}
              <div
                data-revealed={revealed ? 'true' : 'false'}
                style={{ transitionDelay: '0ms' }}
                className="piyo-reveal flex items-center justify-center gap-2.5 text-[9.5px] font-medium uppercase tracking-[0.24em] text-[#D9B66C] min-[390px]:gap-3 min-[390px]:text-[10px] min-[390px]:tracking-[0.26em] sm:text-[11px] lg:justify-start"
              >
                <span
                  className="h-px w-6 bg-[#D9B66C]/75 sm:w-9"
                  aria-hidden="true"
                />
                <span>
                  Our Story &middot; {RESTAURANT_INFO.established}
                </span>
                <span
                  className="h-px w-6 bg-[#D9B66C]/75 sm:w-8 lg:hidden"
                  aria-hidden="true"
                />
              </div>

              {/* Playfair Display Luminous Ivory & Glowing Warm-Gold Italic Headline */}
              <h2
                data-revealed={revealed ? 'true' : 'false'}
                style={{ transitionDelay: '75ms' }}
                className="piyo-reveal piyo-history-title mt-2.5 font-['Playfair_Display',var(--font-serif)] text-[clamp(1.75rem,7.4vw,2.2rem)] font-normal leading-[1.06] tracking-[-0.015em] min-[390px]:mt-3 sm:mt-4 sm:text-[2.85rem] sm:leading-[1.06] lg:mt-4 lg:text-[3.55rem] lg:leading-[1.06] xl:text-[4.15rem]"
              >
                <span className="block text-[#F7F3E8] [text-shadow:0_2px_18px_rgba(3,10,4,0.75)] lg:whitespace-nowrap">
                  From Negros Hearth
                </span>
                <span className="mt-0.5 block bg-gradient-to-r from-[#F2D28B] via-[#E2BA68] to-[#D1A24E] bg-clip-text pb-1 pr-2 italic font-normal text-transparent [filter:drop-shadow(0_0_16px_rgba(226,184,96,0.26))_drop-shadow(0_3px_14px_rgba(3,10,4,0.82))] lg:whitespace-nowrap">
                  to Tagaytay&rsquo;s Ridge.
                </span>
              </h2>

              {/* Clean 3-Line Editorial Body Copy Matching Exact Reference Line Wrap */}
              <p
                data-revealed={revealed ? 'true' : 'false'}
                style={{ transitionDelay: '140ms' }}
                className="piyo-reveal piyo-history-desc mt-2.5 max-w-[36ch] text-[clamp(12px,3.3vw,13.5px)] font-normal leading-[1.64] text-[#E4EAE3] [text-shadow:0_2px_14px_rgba(3,10,4,0.92)] min-[390px]:mt-3 sm:mt-4 sm:max-w-[42ch] sm:text-[14.5px] sm:leading-[1.66] lg:mt-4 lg:max-w-[385px] lg:text-[15px] lg:leading-[1.68] xl:max-w-[400px] xl:text-[15.5px]"
              >
                Honest batwan-soured cansi and live outdoor charcoal sinugba
                &mdash; served in a quiet, smoke-free sanctuary along Km.&nbsp;64.
              </p>

              {/* Twin Translucent Pill Actions (Exact Reference Warm Olive/Forest Glass Fill, Height & Gold Rim) */}
              <div
                data-revealed={revealed ? 'true' : 'false'}
                style={{ transitionDelay: '210ms' }}
                className="piyo-reveal piyo-history-actions mt-4 flex flex-nowrap items-center justify-center gap-2.5 min-[390px]:mt-5 min-[390px]:gap-3 sm:mt-6 sm:gap-4 lg:mt-7 lg:flex-wrap lg:justify-start lg:gap-4"
              >
                <button
                  type="button"
                  onClick={onExploreCraft}
                  className="group inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-2.5 whitespace-nowrap rounded-full border-[1.5px] border-[#DFB96F] bg-[#2C2A1A]/85 px-4 py-2 text-[11.5px] font-medium tracking-[0.015em] text-[#FAF6EC] shadow-[0_0_22px_-6px_rgba(223,185,111,0.36),inset_0_1px_0_rgba(255,244,214,0.18)] backdrop-blur-md transition duration-300 hover:border-[#F2D593] hover:bg-[#DFB96F] hover:text-[#081509] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB96F] max-[359px]:gap-1.5 max-[359px]:px-3 max-[359px]:text-[10.5px] min-[390px]:min-h-[42px] min-[390px]:px-5 min-[390px]:text-[12.5px] sm:min-h-[46px] sm:px-7 sm:text-[14px]"
                >
                  <span>See #1 House Cansi</span>
                  <ArrowRight
                    className="h-3.5 w-3.5 shrink-0 text-[#FAF6EC] transition-all duration-300 group-hover:translate-x-1 group-hover:text-[#081509] sm:h-4 sm:w-4"
                    aria-hidden="true"
                  />
                </button>

                <button
                  type="button"
                  onClick={onVisitPlace}
                  className="group inline-flex min-h-[36px] cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full border border-[#DFB96F]/34 bg-[#0B190E]/78 px-3.5 py-2 text-[11.5px] font-medium tracking-[0.015em] text-[#E8EEE7] backdrop-blur-md transition duration-300 hover:border-[#DFB96F]/80 hover:bg-[#122616]/90 hover:text-[#FAF6EC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB96F] max-[359px]:gap-1.5 max-[359px]:px-3 max-[359px]:text-[10.5px] min-[390px]:min-h-[40px] min-[390px]:px-4.5 min-[390px]:text-[12.5px] sm:min-h-[42px] sm:px-5.5 sm:text-[13.5px]"
                >
                  <MapPin
                    className="h-3.5 w-3.5 shrink-0 text-[#DFB96F] transition-transform duration-300 group-hover:scale-110 sm:h-4 sm:w-4"
                    aria-hidden="true"
                  />
                  <span>Directions &middot; Km. 64</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Sleek, Slim Deep Dark Forest-Green Bottom Heritage Strip — Gold Line-Art Icons, 3 Pillars & Centered Location */}
        <div
          data-revealed={revealed ? 'true' : 'false'}
          style={{ transitionDelay: '250ms' }}
          className="piyo-reveal relative z-10 shrink-0 border-t border-[#DFB96F]/28 bg-gradient-to-r from-[#0B170C] via-[#0E1D10] to-[#0B170C]"
        >
          {/* Subtle Champagne-Gold Top Horizon Hairline */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-[#DFB96F]/16 via-[#DFB96F]/45 to-[#DFB96F]/16"
          />

          <div className="piyo-history-pillars mx-auto flex max-w-[1440px] flex-col gap-2 px-3 py-2.5 min-[390px]:px-4 min-[390px]:py-2.5 sm:px-8 sm:py-3 lg:flex-row lg:items-center lg:justify-between lg:gap-4 lg:px-14 lg:py-3.5 xl:px-16 xl:py-3.5 2xl:px-20">
            <dl className="grid flex-1 grid-cols-3 divide-x divide-[#DFB96F]/18">
              {PILLARS.map((item, idx) => (
                <div
                  key={item.num}
                  className={`flex flex-col items-center gap-1 text-center lg:flex-row lg:items-center lg:gap-3 lg:text-left ${
                    idx === 0
                      ? 'pr-1.5 min-[390px]:pr-2 sm:pr-5 lg:pr-6'
                      : idx === 1
                      ? 'px-1.5 min-[390px]:px-2 sm:px-5 lg:justify-center lg:px-6'
                      : 'pl-1.5 min-[390px]:pl-2 sm:pl-5 lg:justify-center lg:px-6'
                  }`}
                >
                  <PillarIcon type={item.icon} />
                  <div className="min-w-0">
                    <div className="flex flex-col items-center gap-0.5 lg:flex-row lg:items-baseline lg:gap-2">
                      <dt className="font-serif text-[10px] leading-none italic text-[#DFB96F] min-[390px]:text-[10.5px] sm:text-[12px]">
                        {item.num}
                      </dt>
                      <dd className="whitespace-nowrap font-['Playfair_Display',var(--font-serif)] text-[11px] font-medium leading-tight tracking-[0.01em] text-[#FAF6EC] min-[390px]:text-[12px] sm:text-[14px] lg:text-[15px]">
                        {item.title}
                      </dd>
                    </div>
                    <p className="mt-0.5 max-w-[16ch] text-[9.5px] leading-[1.3] text-[#BDC9BE] min-[390px]:text-[10px] sm:max-w-none sm:text-[11.5px] lg:pl-[22px]">
                      {item.note}
                    </p>
                  </div>
                </div>
              ))}
            </dl>

            {/* Right Location Signature — Centered Header Over Gold Pin Address */}
            <div className="hidden shrink-0 items-center gap-6 lg:flex">
              <span
                aria-hidden="true"
                className="h-7 w-px bg-[#DFB96F]/18"
              />
              <div className="text-center">
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#DFB96F]">
                  Authentic Ilonggo Kitchen
                </p>
                <p className="mt-0.5 inline-flex items-center justify-center gap-1.5 text-[11.5px] tracking-[0.015em] text-[#D1DCD1]">
                  <MapPin
                    className="h-3.5 w-3.5 shrink-0 text-[#DFB96F]"
                    aria-hidden="true"
                  />
                  <span>Km. 64 Tagaytay&ndash;Nasugbu Hwy &middot; Cavite</span>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
