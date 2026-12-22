"use client";

import * as React from "react";
import { motion } from "motion/react";
import {
  KineticTestimonial,
  type KineticTestimonialItem,
} from "@/components/ui/testimonials-with-verticalmarquee-utils/kinetic-testimonials";
import { cn } from "@/lib/utils";

export type TestimonialsVerticalMarqueeProps = {
  testimonials: KineticTestimonialItem[];
  eyebrow?: string;
  title?: string;
  accentWord?: string;
  subtitle?: string;
  headerExtra?: React.ReactNode;
  desktopColumns?: number;
  tabletColumns?: number;
  mobileColumns?: number;
  speed?: number;
  onSelectDishById?: (dishId: string) => void;
  cardVariant?: "parchment" | "minimal";
  className?: string;
};

export function TestimonialsVerticalMarquee({
  testimonials,
  eyebrow,
  title = "Loved by",
  accentWord = "Tagaytay Diners",
  subtitle,
  headerExtra,
  desktopColumns = 3,
  tabletColumns = 2,
  mobileColumns = 1,
  speed = 1,
  onSelectDishById,
  cardVariant = "parchment",
  className,
}: TestimonialsVerticalMarqueeProps) {
  const titleWords = title.split(" ").filter(Boolean);

  return (
    <div className={cn("relative z-10 flex w-full flex-col items-center", className)}>
      <div className="reviews-header flex flex-col items-center text-center">
        {eyebrow && (
          <p className="text-[10.5px] font-bold uppercase tracking-[0.24em] text-[#DFB96F]">
            {eyebrow}
          </p>
        )}

        <h2 className="reviews-title mt-2 font-serif text-3xl font-semibold tracking-[-0.02em] text-[#FAF6EC] sm:text-4xl">
          {titleWords.map((word, index) => (
            <motion.span
              key={`title-${word}-${index}`}
              initial={{ opacity: 0, filter: "blur(6px)", y: 12 }}
              whileInView={{ opacity: 1, filter: "blur(0px)", y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{
                duration: 0.4,
                delay: index * 0.08,
                ease: "easeOut",
              }}
              className="mr-2 inline-block"
            >
              {word}
            </motion.span>
          ))}
          {accentWord && (
            <motion.span
              initial={{ opacity: 0, filter: "blur(6px)", y: 12 }}
              whileInView={{ opacity: 1, filter: "blur(0px)", y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{
                duration: 0.45,
                delay: titleWords.length * 0.08,
                ease: "easeOut",
              }}
              className="inline-block italic font-medium text-[#DFB96F]"
            >
              {accentWord}
            </motion.span>
          )}
        </h2>

        {subtitle && (
          <motion.p
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.45, delay: 0.25 }}
            className="mt-2 max-w-2xl px-4 text-xs text-[#C4D5C9] sm:text-sm"
          >
            {subtitle}
          </motion.p>
        )}

        {headerExtra && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.45, delay: 0.22 }}
          >
            {headerExtra}
          </motion.div>
        )}
      </div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.12 }}
        transition={{ duration: 0.55, delay: 0.28 }}
        className="reviews-marquee-wrap mt-6 w-full sm:mt-7"
      >
        <KineticTestimonial
          testimonials={testimonials}
          title=""
          subtitle=""
          desktopColumns={desktopColumns}
          tabletColumns={tabletColumns}
          mobileColumns={mobileColumns}
          speed={speed}
          onSelectDishById={onSelectDishById}
          cardVariant={cardVariant}
        />
      </motion.div>
    </div>
  );
}

export default TestimonialsVerticalMarquee;
