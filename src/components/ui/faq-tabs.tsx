"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";

export interface FAQEntry {
  id?: string;
  question: string;
  answer: string;
}

export interface FAQProps
  extends Omit<React.ComponentPropsWithoutRef<"section">, "title"> {
  title?: React.ReactNode;
  subtitle?: string;
  headingId?: string;
  categories: Record<string, string>;
  faqData: Record<string, FAQEntry[]>;
  footerNote?: React.ReactNode;
}

export const FAQ: React.FC<FAQProps> = ({
  title = "Frequently Asked Questions",
  subtitle = "Tagaytay Dining Guide",
  headingId = "faq-heading",
  categories,
  faqData,
  footerNote,
  className,
  ...props
}) => {
  const categoryKeys = Object.keys(categories);
  const [selectedCategory, setSelectedCategory] = useState<string>(
    categoryKeys[0] ?? ""
  );

  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        "relative z-10 overflow-hidden border-t border-[#DFB96F]/15 bg-[#07130B]/92 px-5 py-14 text-[#FAF6EC] sm:px-8 sm:py-20",
        className
      )}
      {...props}
    >
      <div className="mx-auto max-w-4xl">
        <FAQHeader title={title} subtitle={subtitle} headingId={headingId} />
        <FAQTabs
          categories={categories}
          selected={selectedCategory}
          setSelected={setSelectedCategory}
        />
        <FAQList faqData={faqData} selected={selectedCategory} />
        {footerNote && (
          <div className="relative z-10 mt-10 flex justify-center">
            {footerNote}
          </div>
        )}
      </div>
    </section>
  );
};

interface FAQHeaderProps {
  title: React.ReactNode;
  subtitle: string;
  headingId: string;
}

const FAQHeader: React.FC<FAQHeaderProps> = ({
  title,
  subtitle,
  headingId,
}) => (
  <div className="relative z-10 flex flex-col items-center justify-center text-center">
    <span className="mb-3.5 inline-flex items-center gap-2.5 text-[10.5px] font-semibold uppercase tracking-[0.24em] text-[#DFB96F]">
      <span className="h-px w-6 bg-[#DFB96F]/55" aria-hidden="true" />
      <span>{subtitle}</span>
      <span className="h-px w-6 bg-[#DFB96F]/55" aria-hidden="true" />
    </span>
    <h2
      id={headingId}
      className="mb-7 font-serif text-[2rem] font-semibold leading-[1.08] tracking-[-0.025em] text-[#FAF6EC] sm:text-[2.75rem]"
    >
      {title}
    </h2>
    <span
      aria-hidden="true"
      className="pointer-events-none absolute -top-[280px] left-1/2 z-0 h-[420px] w-[540px] -translate-x-1/2 rounded-full bg-gradient-to-r from-[#DFB96F]/14 via-[#DFB96F]/8 to-transparent blur-3xl"
    />
  </div>
);

interface FAQTabsProps {
  categories: Record<string, string>;
  selected: string;
  setSelected: (key: string) => void;
}

const FAQTabs: React.FC<FAQTabsProps> = ({
  categories,
  selected,
  setSelected,
}) => (
  <div
    role="tablist"
    aria-label="FAQ categories"
    className="relative z-10 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3"
  >
    {Object.entries(categories).map(([key, label]) => {
      const isSelected = selected === key;
      return (
        <button
          key={key}
          type="button"
          role="tab"
          aria-selected={isSelected}
          onClick={() => setSelected(key)}
          className={cn(
            "relative cursor-pointer overflow-hidden whitespace-nowrap rounded-full border px-4 py-2 text-xs font-medium tracking-[0.03em] transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB96F] sm:px-5 sm:text-[13px]",
            isSelected
              ? "border-[#DFB96F] font-semibold text-[#08130B]"
              : "border-[#DFB96F]/25 bg-[#0B1C11]/70 text-[#B4C6BA] hover:border-[#DFB96F]/55 hover:text-[#FAF6EC]"
          )}
        >
          <span className="relative z-10">{label}</span>
          <AnimatePresence>
            {isSelected && (
              <motion.span
                initial={{ y: "100%" }}
                animate={{ y: "0%" }}
                exit={{ y: "100%" }}
                transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-0 z-0 bg-gradient-to-r from-[#E6C57A] to-[#CCA050]"
              />
            )}
          </AnimatePresence>
        </button>
      );
    })}
  </div>
);

interface FAQListProps {
  faqData: Record<string, FAQEntry[]>;
  selected: string;
}

const FAQList: React.FC<FAQListProps> = ({ faqData, selected }) => (
  <div className="relative z-10 mx-auto mt-9 max-w-3xl sm:mt-11">
    <AnimatePresence mode="wait">
      {Object.entries(faqData).map(([category, questions]) => {
        if (selected === category) {
          return (
            <motion.div
              key={category}
              role="tabpanel"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-3.5"
            >
              {questions.map((faq, index) => (
                <FAQItem
                  key={faq.id ?? `${category}-${index}`}
                  question={faq.question}
                  answer={faq.answer}
                  defaultOpen={index === 0}
                />
              ))}
            </motion.div>
          );
        }
        return null;
      })}
    </AnimatePresence>
  </div>
);

interface FAQItemProps {
  question: string;
  answer: string;
  defaultOpen?: boolean;
}

const FAQItem: React.FC<FAQItemProps> = ({
  question,
  answer,
  defaultOpen = false,
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <motion.div
      animate={isOpen ? "open" : "closed"}
      className={cn(
        "rounded-2xl border transition-colors duration-300",
        isOpen
          ? "border-[#DFB96F]/42 bg-[#112618]/92 shadow-[0_14px_30px_-18px_rgba(0,0,0,0.75)]"
          : "border-[#DFB96F]/16 bg-[#0B1B11]/78 hover:border-[#DFB96F]/32 hover:bg-[#0E2115]/86"
      )}
    >
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex w-full cursor-pointer items-center justify-between gap-4 rounded-2xl px-5 py-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#DFB96F]/70 sm:px-6 sm:py-4.5"
      >
        <span
          className={cn(
            "font-serif text-[15px] font-medium leading-snug transition-colors sm:text-[17px]",
            isOpen ? "text-[#FAF6EC]" : "text-[#D4DFD7] hover:text-[#FAF6EC]"
          )}
        >
          {question}
        </span>
        <motion.span
          variants={{
            open: { rotate: "45deg" },
            closed: { rotate: "0deg" },
          }}
          transition={{ duration: 0.2 }}
          className={cn(
            "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-colors",
            isOpen
              ? "border-[#DFB96F]/60 bg-[#DFB96F]/18 text-[#DFB96F]"
              : "border-[#DFB96F]/24 bg-[#DFB96F]/6 text-[#DFB96F]/85"
          )}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </motion.span>
      </button>
      <motion.div
        initial={false}
        animate={{
          height: isOpen ? "auto" : "0px",
          opacity: isOpen ? 1 : 0,
        }}
        transition={{ duration: 0.28, ease: "easeInOut" }}
        className="overflow-hidden px-5 sm:px-6"
      >
        <p className="pb-4.5 pr-6 text-xs leading-[1.72] text-[#C4D5CA] sm:pb-5 sm:text-[14px]">
          {answer}
        </p>
      </motion.div>
    </motion.div>
  );
};

export default FAQ;
