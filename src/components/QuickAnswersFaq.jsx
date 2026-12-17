import React from 'react';
import { Plus } from 'lucide-react';
import { PIYO_FAQ_ITEMS } from '../data/faqData';
import { RESTAURANT_INFO } from '../data/menuData';
import { useSectionReveal } from '../hooks/useSectionReveal';

export function QuickAnswersFaq() {
  const [faqRef, revealed] = useSectionReveal({ threshold: 0.04 });

  return (
    <section
      ref={faqRef}
      id="faq"
      aria-labelledby="faq-heading"
      className="relative z-10 border-t border-[#DFB96F]/15 bg-[#07130B]/88 py-12 text-[#FAF6EC] sm:py-16"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8 xl:px-14 2xl:px-8">
        <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Left Column — Editorial Heading & Direct Tagaytay Facts */}
          <div
            data-revealed={revealed ? 'true' : 'false'}
            style={{ transitionDelay: '0ms' }}
            className="piyo-reveal lg:col-span-4"
          >
            <div className="flex items-center gap-2.5 text-[10px] font-semibold uppercase tracking-[0.24em] text-[#DFB96F]">
              <span className="h-px w-6 bg-[#DFB96F]/60" aria-hidden="true" />
              <span>Tagaytay Dining Guide</span>
            </div>

            <h2
              id="faq-heading"
              className="mt-3 font-serif text-[1.9rem] font-normal leading-[1.06] tracking-[-0.02em] text-[#FAF6EC] sm:text-[2.35rem]"
            >
              Quick
              <span className="ml-2 italic font-normal text-[#E5C178] lg:ml-0 lg:block">
                Answers.
              </span>
            </h2>

            <p className="mt-3 max-w-[34ch] text-xs leading-relaxed text-[#B7C9BE] sm:text-[13.5px]">
              Everything guests ask before driving up to Km.&nbsp;64 — from free
              Bacolod Cansi broth refills to table reservations and hours.
            </p>

            <div className="mt-5 hidden border-t border-[#FAF6EC]/10 pt-4 text-[11.5px] leading-relaxed text-[#9BB0A3] lg:block">
              <p className="font-semibold text-[#FAF6EC]">{RESTAURANT_INFO.name}</p>
              <p className="mt-0.5">{RESTAURANT_INFO.shortAddress}</p>
              <p className="mt-1 tabular-nums text-[#DFB96F]">
                {RESTAURANT_INFO.mobile} · {RESTAURANT_INFO.landline}
              </p>
            </div>
          </div>

          {/* Right Column — Native Semantic <details> Accordion (100% DOM-visible for AEO/Voice/FAQPage) */}
          <div
            data-revealed={revealed ? 'true' : 'false'}
            style={{ transitionDelay: '90ms' }}
            className="piyo-reveal divide-y divide-[#FAF6EC]/10 border-y border-[#FAF6EC]/10 lg:col-span-8"
          >
            {PIYO_FAQ_ITEMS.map((item, idx) => (
              <details
                key={item.id}
                open={idx === 0}
                className="group py-3.5 sm:py-4"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left font-serif text-[14.5px] font-medium leading-snug text-[#FAF6EC] transition-colors hover:text-[#E5C178] focus-visible:outline-none focus-visible:text-[#E5C178] sm:text-[16px] [&::-webkit-details-marker]:hidden">
                  <span>{item.question}</span>
                  <span
                    aria-hidden="true"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#DFB96F]/25 bg-[#DFB96F]/8 text-[#DFB96F] transition-transform duration-300 group-open:rotate-45 group-open:border-[#DFB96F]/55 group-open:bg-[#DFB96F]/16"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </span>
                </summary>
                <p className="mt-2.5 pr-8 text-xs leading-[1.7] text-[#C4D5CA] sm:text-[13.5px]">
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
