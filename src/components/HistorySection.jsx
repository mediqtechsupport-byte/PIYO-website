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
      className="piyo-history-section relative flex min-h-[var(--page-stage-h,var(--stage-h))] flex-col justify-between overflow-hidden border-y border-[#DFB96F]/12 bg-[#07120B] text-[#FAF6EC]"
    >
      {/* Expanding Champagne-Gold Page Transition Seam */}
      <div aria-hidden="true" data-page-seam className="piyo-page-seam" />

      {/* Full-Bleed Real PIYO Grill & Restaurant Twilight Architectural Background — Desktop (16:9) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden lg:block"
      >
        <picture className="block h-full w-full">
          <source srcSet="./images/piyo-story-bg-desktop.webp?v=2" type="image/webp" />
          <img
            src="./images/piyo-story-bg-desktop.jpg?v=2"
            alt="PIYO Grill & Restaurant in Tagaytay City glowing warmly beneath misty Benguet pines at twilight"
            loading="lazy"
            decoding="async"
            className="h-full w-full select-none object-cover object-[74%_center] xl:object-[66%_center] 2xl:object-center"
          />
        </picture>
      </div>

      {/* Seamless Atmospheric Twilight Mist — Keeps the Misty Pines Alive While Merging Text & Building Into One Scene */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden lg:block"
        style={{
          background:
            'radial-gradient(ellipse 46% 64% at 22% 42%, rgba(6,16,11,0.52) 0%, rgba(7,18,12,0.22) 55%, transparent 100%), radial-gradient(ellipse 36% 42% at 46% 52%, rgba(229,188,116,0.075) 0%, transparent 72%), linear-gradient(180deg, rgba(6,15,10,0.42) 0%, transparent 20%, transparent 66%, rgba(5,12,8,0.68) 86%, rgba(4,10,6,0.92) 100%)',
        }}
      />

      {/* Subtle Soft Pine Fog Band Along the Upper Left Horizon so Typography Sits Inside the Tagaytay Mist */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden opacity-70 mix-blend-screen lg:block"
        style={{
          background:
            'radial-gradient(ellipse 48% 36% at 18% 28%, rgba(36,68,62,0.22) 0%, transparent 72%)',
        }}
      />

      {/* Main Unified Atmospheric Spread */}
      <div
        data-page-stage="history"
        className="relative z-10 flex min-h-0 flex-1 flex-col justify-between"
      >
        {/* Mobile & Tablet Height-Adaptive Architectural Photo Stage — Keeps 100% of the Real PIYO Facade Unobstructed Above Copy Across Every Phone Size */}
        <div
          aria-hidden="true"
          className="piyo-history-photo relative min-h-[120px] max-h-[min(41%,315px)] w-full flex-1 basis-[38%] overflow-hidden bg-[#07120B] sm:max-h-[min(44%,410px)] lg:hidden"
        >
          <picture className="block h-full w-full">
            <source srcSet="./images/piyo-story-bg-mobile.webp" type="image/webp" />
            <img
              src="./images/piyo-story-bg-mobile.jpg"
              alt="PIYO Grill & Restaurant in Tagaytay City glowing warmly beneath twilight pines"
              loading="lazy"
              decoding="async"
              className="h-full w-full select-none object-cover object-[center_31%]"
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

        {/* Atmospherically Integrated Editorial Typography — Melted Directly Into the Twilight Mist & Eaves Light */}
        <div className="piyo-history-copy relative z-10 mx-auto my-auto flex w-full max-w-[1440px] shrink-0 items-center px-4 pb-3 pt-2 min-[390px]:px-5 min-[390px]:pb-4 min-[390px]:pt-2.5 sm:px-8 sm:pb-6 sm:pt-4 lg:my-0 lg:flex-1 lg:items-start lg:px-14 lg:pb-10 lg:pt-[clamp(4.25rem,11vh,7.5rem)] xl:px-20 2xl:px-24">
          <div className="mx-auto flex w-full max-w-xl flex-col items-center text-center lg:mx-0 lg:max-w-[33rem] lg:items-start lg:text-left xl:max-w-[36rem]">
            {/* Whisper-Light Mist Eyebrow */}
            <div
              data-revealed={revealed ? 'true' : 'false'}
              style={{ transitionDelay: '0ms' }}
              className="piyo-reveal flex items-center justify-center gap-2.5 text-[9.5px] font-medium uppercase tracking-[0.26em] text-[#DFB96F]/85 min-[390px]:gap-3 min-[390px]:text-[10px] min-[390px]:tracking-[0.3em] sm:text-[11px] lg:justify-start"
            >
              <span
                className="h-px w-6 bg-gradient-to-r from-transparent via-[#DFB96F]/65 to-[#DFB96F]/70 sm:w-8 lg:from-[#DFB96F]/70 lg:to-transparent"
                aria-hidden="true"
              />
              <span className="[text-shadow:0_0_18px_rgba(223,185,111,0.35)]">
                Our Story · {RESTAURANT_INFO.established}
              </span>
              <span
                className="h-px w-6 bg-gradient-to-l from-transparent via-[#DFB96F]/65 to-[#DFB96F]/70 sm:w-8 lg:hidden"
                aria-hidden="true"
              />
            </div>

            {/* Backlit Twilight Display Serif — Soft Warm Halation Matching the Illuminated PIYO Sign */}
            <h2
              data-revealed={revealed ? 'true' : 'false'}
              style={{ transitionDelay: '75ms' }}
              className="piyo-reveal piyo-history-title mt-2 font-serif text-[clamp(1.6rem,7.2vw,2.05rem)] font-normal leading-[1.06] tracking-[-0.025em] min-[390px]:mt-2.5 sm:mt-4 sm:text-[2.65rem] sm:leading-[1.08] lg:mt-4 lg:text-[3.05rem] lg:leading-[1.06] xl:text-[3.55rem]"
            >
              <span className="block bg-gradient-to-b from-[#FFFBF2] via-[#EFE7D5] to-[#CFC5B0]/85 bg-clip-text pb-0.5 text-transparent [filter:drop-shadow(0_0_24px_rgba(255,244,214,0.2))_drop-shadow(0_8px_22px_rgba(3,9,5,0.85))] lg:whitespace-nowrap">
                From Negros Hearth
              </span>
              <span className="-mt-0.5 block bg-gradient-to-r from-[#F3D797] via-[#DFB76C] to-[#BA8D44] bg-clip-text pb-1 pr-2 italic font-normal text-transparent [filter:drop-shadow(0_0_26px_rgba(229,188,116,0.28))_drop-shadow(0_8px_22px_rgba(3,9,5,0.85))] sm:pb-2 lg:whitespace-nowrap">
                to Tagaytay&rsquo;s Ridge.
              </span>
            </h2>

            {/* Softly Fading Mist Breath Rule */}
            <div
              data-revealed={revealed ? 'true' : 'false'}
              style={{ transitionDelay: '120ms' }}
              aria-hidden="true"
              className="piyo-reveal piyo-history-rule mt-2 h-px w-12 bg-gradient-to-r from-transparent via-[#DFB96F]/55 to-transparent min-[390px]:mt-3 sm:mt-3.5 lg:mt-5 lg:w-20 lg:from-[#DFB96F]/60 lg:via-[#DFB96F]/25 lg:to-transparent"
            />

            {/* Soft Mist-Tinted Editorial Copy */}
            <p
              data-revealed={revealed ? 'true' : 'false'}
              style={{ transitionDelay: '155ms' }}
              className="piyo-reveal piyo-history-desc mt-2 max-w-[35ch] text-[clamp(11.5px,3.25vw,13.25px)] font-normal leading-[1.54] text-[#C9D8CE]/90 [text-shadow:0_2px_16px_rgba(3,9,5,0.9)] min-[390px]:mt-3 sm:mt-4 sm:max-w-[36ch] sm:text-[14.5px] sm:leading-[1.68] lg:mt-4 lg:max-w-[38ch] lg:text-[14.5px] lg:leading-[1.78] lg:text-[#C5D5CA]/85"
            >
              Honest batwan-soured cansi and live outdoor charcoal sinugba —
              served in a quiet, smoke-free sanctuary along Km.&nbsp;64.
            </p>

            {/* Lantern-Lit Translucent Actions — Single Crisp Row on Every Phone Width (320px–430px+) */}
            <div
              data-revealed={revealed ? 'true' : 'false'}
              style={{ transitionDelay: '220ms' }}
              className="piyo-reveal piyo-history-actions mt-3.5 flex flex-nowrap items-center justify-center gap-2 min-[390px]:mt-4.5 min-[390px]:gap-2.5 sm:mt-6 sm:gap-4 lg:mt-7 lg:flex-wrap lg:justify-start lg:gap-5"
            >
              <button
                type="button"
                onClick={onExploreCraft}
                className="group inline-flex min-h-[38px] items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#DFB96F] px-3.5 py-2 text-[11px] font-bold tracking-[0.02em] text-[#08130B] shadow-[0_14px_30px_-10px_rgba(223,185,111,0.4)] transition duration-300 hover:bg-[#E9CC8E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB96F] max-[359px]:gap-1 max-[359px]:px-2.5 max-[359px]:text-[10px] min-[390px]:min-h-[42px] min-[390px]:gap-2 min-[390px]:px-4.5 min-[390px]:py-2.5 min-[390px]:text-[11.5px] min-[390px]:tracking-[0.03em] sm:min-h-[44px] sm:px-5.5 sm:text-[13px] lg:border lg:border-[#E5C178]/50 lg:bg-[#E5C178]/[0.13] lg:font-semibold lg:tracking-[0.05em] lg:text-[#F8E7BF] lg:shadow-[0_0_32px_-8px_rgba(229,193,120,0.35),inset_0_1px_0_rgba(255,244,214,0.22)] lg:backdrop-blur-[6px] lg:hover:border-[#E5C178] lg:hover:bg-[#DFB96F] lg:hover:text-[#08130B]"
              >
                <span>See #1 House Cansi</span>
                <ArrowRight
                  className="h-3.5 w-3.5 shrink-0 transition-transform duration-300 group-hover:translate-x-1 max-[359px]:h-3 max-[359px]:w-3 sm:h-4 sm:w-4"
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                onClick={onVisitPlace}
                className="group inline-flex min-h-[38px] items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[#FAF6EC]/18 bg-[#FAF6EC]/[0.04] px-3 py-2 text-[11px] font-medium tracking-[0.02em] text-[#FAF6EC]/88 transition duration-300 hover:border-[#DFB96F]/60 hover:text-[#DFB96F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB96F] max-[359px]:gap-1 max-[359px]:px-2.5 max-[359px]:text-[10px] min-[390px]:min-h-[42px] min-[390px]:px-3.5 min-[390px]:py-2.5 min-[390px]:text-[11.5px] min-[390px]:tracking-[0.03em] sm:min-h-[44px] sm:px-4 sm:text-[13px] lg:border-transparent lg:bg-transparent lg:px-2 lg:text-[#D5E2D9]/82 lg:hover:border-transparent lg:hover:text-[#E9C881]"
              >
                <MapPin
                  className="h-3.5 w-3.5 shrink-0 text-[#DFB96F]/85 transition-transform duration-300 group-hover:scale-110 max-[359px]:h-3 max-[359px]:w-3"
                  aria-hidden="true"
                />
                <span className="lg:border-b lg:border-[#FAF6EC]/22 lg:pb-0.5 lg:transition-colors lg:group-hover:border-[#E9C881]/70">
                  Directions · Km. 64
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Courtyard-Dissolved Heritage Whisper Strip — No Hard Cutting Bar, Blended Directly Into the Twilight Forecourt */}
        <div
          data-revealed={revealed ? 'true' : 'false'}
          style={{ transitionDelay: '260ms' }}
          className="piyo-reveal relative z-10 shrink-0 border-t border-[#FAF6EC]/10 bg-gradient-to-t from-[#050D08]/95 via-[#07130B]/88 to-[#07130B]/65 lg:border-t-0 lg:bg-gradient-to-t lg:from-[#040B06]/88 lg:via-[#050E08]/45 lg:to-transparent"
        >
          {/* Whisper-Thin Fading Gold Horizon Thread on Desktop */}
          <div
            aria-hidden="true"
            className="pointer-events-none mx-auto hidden h-px max-w-[1440px] px-14 lg:block xl:px-20 2xl:px-24"
          >
            <div className="h-full w-full bg-gradient-to-r from-[#DFB96F]/25 via-[#FAF6EC]/12 to-transparent" />
          </div>

          <div className="piyo-history-pillars mx-auto flex max-w-[1440px] flex-col gap-3 px-3 py-2.5 min-[390px]:px-4 min-[390px]:py-3 sm:px-8 sm:py-5 lg:flex-row lg:items-center lg:justify-between lg:gap-8 lg:px-14 lg:py-6 xl:px-20 2xl:px-24">
            <dl className="grid flex-1 grid-cols-3 divide-x divide-[#FAF6EC]/12 lg:max-w-3xl lg:divide-[#FAF6EC]/10">
              {PILLARS.map((item, idx) => (
                <div
                  key={item.num}
                  className={`flex flex-col items-center text-center lg:items-start lg:text-left ${
                    idx === 0
                      ? 'pr-1.5 min-[390px]:pr-2 sm:pr-5 lg:pr-7'
                      : idx === 1
                      ? 'px-1.5 min-[390px]:px-2 sm:px-5 lg:px-7'
                      : 'pl-1.5 min-[390px]:pl-2 sm:pl-5 lg:pl-7'
                  }`}
                >
                  <div className="flex flex-col items-center gap-0.5 lg:flex-row lg:items-baseline lg:gap-2">
                    <dt className="font-serif text-[10px] leading-none italic text-[#DFB96F]/85 min-[390px]:text-[10.5px] sm:text-xs">
                      {item.num}
                    </dt>
                    <dd className="whitespace-nowrap font-serif text-[11px] font-medium leading-tight tracking-wide text-[#FAF6EC]/92 min-[390px]:text-[11.5px] sm:text-[14px] lg:text-[14.5px]">
                      {item.title}
                    </dd>
                  </div>
                  <p className="mt-0.5 max-w-[16ch] text-[9.5px] leading-[1.3] text-[#B8C9BE]/82 min-[390px]:mt-1 min-[390px]:text-[10px] sm:max-w-none sm:text-[11.5px] lg:pl-[22px]">
                    {item.note}
                  </p>
                </div>
              ))}
            </dl>

            {/* Subtle Architectural Location Signature on Desktop Right */}
            <div className="hidden shrink-0 items-center gap-3 text-right lg:flex">
              <span
                aria-hidden="true"
                className="h-7 w-px bg-gradient-to-b from-transparent via-[#DFB96F]/35 to-transparent"
              />
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#DFB96F]/85">
                  Authentic Ilonggo Kitchen
                </p>
                <p className="mt-0.5 text-[11px] tracking-[0.06em] text-[#B8C9BE]/78">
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
