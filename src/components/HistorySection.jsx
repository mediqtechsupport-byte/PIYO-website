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
      className="relative flex min-h-[var(--stage-h)] flex-col justify-end overflow-hidden border-y border-[#DFB96F]/15 bg-[#08130B] pb-7 pt-[clamp(240px,38svh,335px)] text-[#FAF6EC] sm:pb-12 sm:pt-[clamp(305px,46svh,440px)] lg:justify-center lg:py-12 2xl:py-16"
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
            className="h-full w-full select-none object-cover object-[center_26%]"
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
            className="h-full w-full select-none object-cover object-[68%_center] xl:object-center"
          />
        </picture>
      </div>

      {/* Atmospheric Contrast Scrim — Keeps Editorial Copy Razor-Crisp While Letting the Real PIYO Building Shine */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 lg:hidden"
        style={{
          background:
            'linear-gradient(180deg, rgba(8,19,11,0.28) 0%, rgba(8,19,11,0.06) 18%, rgba(8,19,11,0.04) 44%, rgba(8,19,11,0.68) 62%, rgba(8,19,11,0.92) 82%, rgba(8,19,11,0.97) 100%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden lg:block"
        style={{
          background:
            'linear-gradient(90deg, rgba(6,15,9,0.92) 0%, rgba(7,17,10,0.82) 30%, rgba(8,19,11,0.44) 48%, rgba(8,19,11,0.08) 64%, rgba(8,19,11,0.16) 100%), linear-gradient(180deg, rgba(8,19,11,0.42) 0%, transparent 18%, transparent 82%, rgba(8,19,11,0.58) 100%)',
        }}
      />

      {/* Editorial Story Content Floating Cleanly Over the Full-Bleed Twilight PIYO Background */}
      <div
        data-page-stage="history"
        className="relative z-10 mx-auto w-full max-w-7xl px-4 sm:px-8"
      >
        <div className="grid grid-cols-1 items-center lg:grid-cols-12">
          {/* Left Column (Desktop) / Lower Stack (Mobile): Story Copy, 3 Pillars & CTAs */}
          <div className="mx-auto flex max-w-3xl flex-col items-center text-center lg:col-span-5 lg:mx-0 lg:max-w-none lg:items-start lg:text-left">
            {/* Eyebrow */}
            <div
              data-revealed={revealed ? 'true' : 'false'}
              style={{ transitionDelay: '0ms' }}
              className="piyo-reveal flex items-center justify-center gap-2.5 text-[10px] font-medium uppercase tracking-[0.24em] text-[#DFB96F] sm:gap-3 sm:text-[11px] sm:tracking-[0.26em] lg:justify-start"
            >
              <span
                className="h-px w-6 bg-[#DFB96F]/60 sm:w-8"
                aria-hidden="true"
              />
              <span>Our Story · {RESTAURANT_INFO.established}</span>
              <span
                className="h-px w-6 bg-[#DFB96F]/50 sm:w-8 lg:hidden"
                aria-hidden="true"
              />
            </div>

            {/* Serene Display Serif Headline */}
            <h2
              data-revealed={revealed ? 'true' : 'false'}
              style={{ transitionDelay: '70ms' }}
              className="piyo-reveal mt-2 font-serif text-[1.8rem] font-normal leading-[1.08] tracking-[-0.02em] text-[#FAF6EC] drop-shadow-[0_4px_24px_rgba(4,10,6,0.92)] sm:mt-3.5 sm:text-4xl lg:mt-3.5 lg:text-[2.55rem] lg:leading-[1.06] xl:text-[2.95rem]"
            >
              From Negros Hearth{' '}
              <span className="italic font-medium text-[#E0B96B] lg:block">
                to Tagaytay&rsquo;s Ridge.
              </span>
            </h2>

            {/* Single Poetic Breathing Sentence */}
            <p
              data-revealed={revealed ? 'true' : 'false'}
              style={{ transitionDelay: '130ms' }}
              className="piyo-reveal mt-2.5 max-w-xl text-[13px] leading-[1.52] text-[#E6F0E9] drop-shadow-[0_2px_14px_rgba(4,10,6,0.85)] sm:mt-3.5 sm:text-[15px] sm:leading-7 lg:mt-4 lg:max-w-[44ch] lg:text-[14.5px] lg:leading-7"
            >
              Honest batwan-soured cansi and live outdoor charcoal sinugba —
              served in a quiet, smoke-free sanctuary along Km.&nbsp;64.
            </p>

            {/* Clean 3-Column Minimalist Pillar Strip Over Twilight Backdrop */}
            <dl
              data-revealed={revealed ? 'true' : 'false'}
              style={{ transitionDelay: '190ms' }}
              className="piyo-reveal-scale mt-5 grid w-full max-w-2xl grid-cols-3 divide-x divide-[#FAF6EC]/12 rounded-2xl border border-[#DFB96F]/22 bg-[#08130B]/74 backdrop-blur-md sm:mt-7 lg:mt-6 lg:max-w-none"
            >
              {PILLARS.map((item) => (
                <div
                  key={item.num}
                  className="px-2 py-2.5 sm:px-4 sm:py-4 lg:px-3.5 lg:py-3.5"
                >
                  <dt className="font-serif text-[11px] italic text-[#DFB96F] sm:text-xs">
                    {item.num}
                  </dt>
                  <dd className="mt-0.5 font-serif text-[13px] font-medium leading-tight tracking-wide text-[#FAF6EC] sm:text-[15px]">
                    {item.title}
                  </dd>
                  <p className="mt-1 text-[10.5px] leading-snug text-[#C4D6CB] sm:text-[11.5px]">
                    {item.note}
                  </p>
                </div>
              ))}
            </dl>

            {/* Minimalist Actions */}
            <div
              data-revealed={revealed ? 'true' : 'false'}
              style={{ transitionDelay: '260ms' }}
              className="piyo-reveal mt-5 grid w-full max-w-[330px] grid-cols-2 gap-2.5 sm:mt-7 sm:flex sm:w-auto sm:max-w-none sm:flex-wrap sm:items-center sm:justify-center sm:gap-3.5 lg:mt-6 lg:justify-start"
            >
              <button
                type="button"
                onClick={onExploreCraft}
                className="group inline-flex h-[40px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#DFB96F] px-3 text-[11.5px] font-bold tracking-wide text-[#08130B] shadow-lg transition hover:bg-[#E7C88B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB96F] sm:h-auto sm:min-h-[44px] sm:w-auto sm:gap-2.5 sm:px-6 sm:py-2.5 sm:text-sm"
              >
                <span className="sm:hidden">#1 House Cansi</span>
                <span className="hidden sm:inline">See #1 House Cansi</span>
                <ArrowRight
                  className="h-3.5 w-3.5 shrink-0 transition-transform duration-300 group-hover:translate-x-0.5 sm:h-4 sm:w-4"
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                onClick={onVisitPlace}
                className="group inline-flex h-[40px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[#FAF6EC]/32 bg-[#08130B]/72 px-3 text-[11.5px] font-medium tracking-wide text-[#FAF6EC] backdrop-blur-sm transition hover:border-[#DFB96F]/70 hover:text-[#DFB96F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB96F] sm:h-auto sm:min-h-[44px] sm:w-auto sm:gap-2 sm:px-5 sm:py-2.5 sm:text-sm"
              >
                <MapPin
                  className="h-3.5 w-3.5 shrink-0 text-[#DFB96F]"
                  aria-hidden="true"
                />
                <span>Directions · Km. 64</span>
              </button>
            </div>
          </div>

          {/* Right Column stays completely open so the illuminated PIYO Grill & Restaurant building glows unobstructed */}
          <div className="hidden lg:col-span-7 lg:block" aria-hidden="true" />
        </div>
      </div>
    </section>
  );
}
