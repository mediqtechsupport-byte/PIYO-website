import React from 'react';
import { FAQ } from './ui/faq-tabs';
import { PIYO_FAQ_BY_CATEGORY, PIYO_FAQ_CATEGORIES } from '../data/faqData';
import { RESTAURANT_INFO } from '../data/menuData';

export function QuickAnswersFaq() {
  return (
    <FAQ
      id="faq"
      headingId="faq-heading"
      subtitle="Tagaytay Dining Guide"
      title={
        <>
          Quick{' '}
          <span className="italic font-normal text-[#E5C178]">Answers.</span>
        </>
      }
      categories={PIYO_FAQ_CATEGORIES}
      faqData={PIYO_FAQ_BY_CATEGORY}
      footerNote={
        <p className="text-center text-xs leading-relaxed text-[#9BB0A3]">
          <span className="font-semibold text-[#FAF6EC]">
            {RESTAURANT_INFO.name}
          </span>{' '}
          &middot; {RESTAURANT_INFO.shortAddress} &middot;{' '}
          <span className="tabular-nums text-[#DFB96F]">
            {RESTAURANT_INFO.mobile}
          </span>{' '}
          &middot;{' '}
          <span className="tabular-nums text-[#DFB96F]">
            {RESTAURANT_INFO.landline}
          </span>
        </p>
      }
    />
  );
}
