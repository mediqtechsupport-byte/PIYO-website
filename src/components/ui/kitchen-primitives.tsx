import React from "react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";

/* ────────────────────────────────────────────────────────────────────────────
 * 21st.dev-inspired UI Primitives — strictly themed to PIYO's signature
 * deep Tagaytay forest green (#061009 / #0A160E / #0D1C11) & antique gold (#DFB96F)
 * ──────────────────────────────────────────────────────────────────────────── */

type KitchenSwitchTone = "available" | "pause" | "chime";

export function KitchenSwitch({
  checked,
  onToggle,
  disabled = false,
  tone = "available",
  ariaLabel,
  size = "md",
}: {
  checked: boolean;
  onToggle: () => void;
  disabled?: boolean;
  tone?: KitchenSwitchTone;
  ariaLabel: string;
  size?: "sm" | "md";
}) {
  const isSm = size === "sm";

  const trackClass =
    tone === "pause"
      ? checked
        ? "bg-amber-400/90 border-amber-300/80 shadow-[0_0_16px_-4px_rgba(251,191,36,0.55)]"
        : "bg-emerald-500/20 border-emerald-400/35"
      : tone === "chime"
        ? checked
          ? "bg-emerald-500/85 border-emerald-400/70"
          : "bg-white/[0.08] border-white/15"
        : checked
          ? "bg-emerald-500/85 border-emerald-400/70 shadow-[0_0_14px_-4px_rgba(16,185,129,0.5)]"
          : "bg-rose-500/30 border-rose-400/50";

  const thumbClass =
    tone === "pause"
      ? checked
        ? "bg-[#1A1205]"
        : "bg-emerald-300"
      : tone === "chime"
        ? checked
          ? "bg-[#061009]"
          : "bg-[#8EA395]"
        : checked
          ? "bg-[#061009]"
          : "bg-rose-300";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={onToggle}
      className={cn(
        "relative inline-flex shrink-0 cursor-pointer items-center rounded-full border p-0.5 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB96F]/60 disabled:cursor-not-allowed disabled:opacity-50",
        isSm ? "h-5 w-9" : "h-6 w-11",
        trackClass,
      )}
    >
      <motion.span
        layout
        transition={{ type: "spring", stiffness: 520, damping: 34 }}
        className={cn(
          "pointer-events-none block rounded-full shadow-sm",
          isSm ? "h-3.5 w-3.5" : "h-4.5 w-4.5",
          checked ? "ml-auto" : "mr-auto",
          thumbClass,
        )}
      />
    </button>
  );
}

type KpiAccent = "emerald" | "gold" | "amber";

export function KitchenKpiCard({
  label,
  value,
  subtext,
  icon,
  accent = "gold",
  progressRatio = 0,
  badge,
}: {
  label: string;
  value: string;
  subtext: React.ReactNode;
  icon: React.ReactNode;
  accent?: KpiAccent;
  progressRatio?: number;
  badge?: string;
}) {
  const accentStyles = {
    emerald: {
      ring: "border-emerald-400/20 hover:border-emerald-400/35",
      topLine: "via-emerald-400/45",
      iconWrap: "bg-emerald-500/12 text-emerald-300 ring-1 ring-emerald-400/25",
      label: "text-emerald-300/90",
      bar: "bg-emerald-400/80",
      badge: "bg-emerald-500/12 text-emerald-300 border-emerald-400/25",
    },
    gold: {
      ring: "border-[#DFB96F]/20 hover:border-[#DFB96F]/40",
      topLine: "via-[#DFB96F]/55",
      iconWrap: "bg-[#DFB96F]/12 text-[#DFB96F] ring-1 ring-[#DFB96F]/25",
      label: "text-[#DFB96F]",
      bar: "bg-[#DFB96F]",
      badge: "bg-[#DFB96F]/12 text-[#DFB96F] border-[#DFB96F]/25",
    },
    amber: {
      ring: "border-amber-400/20 hover:border-amber-400/38",
      topLine: "via-amber-400/50",
      iconWrap: "bg-amber-400/12 text-amber-300 ring-1 ring-amber-400/25",
      label: "text-amber-300/95",
      bar: "bg-amber-400/85",
      badge: "bg-amber-400/12 text-amber-200 border-amber-400/25",
    },
  }[accent];

  const clampedPct = Math.max(0, Math.min(100, Math.round(progressRatio * 100)));

  return (
    <div
      className={cn(
        "group relative overflow-hidden rounded-2xl border bg-[#0A160E]/95 p-4 transition-colors duration-200",
        accentStyles.ring,
      )}
    >
      {/* Subtle 21st.dev top hairline shimmer */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent to-transparent opacity-70",
          accentStyles.topLine,
        )}
      />

      <div className="flex items-start justify-between gap-2">
        <span
          className={cn(
            "text-[10px] font-bold uppercase tracking-[0.14em]",
            accentStyles.label,
          )}
        >
          {label}
        </span>
        <span
          className={cn(
            "grid h-7 w-7 shrink-0 place-items-center rounded-lg",
            accentStyles.iconWrap,
          )}
        >
          {icon}
        </span>
      </div>

      <div className="mt-2.5 flex items-baseline justify-between gap-2">
        <p className="font-serif text-2xl font-semibold tracking-tight tabular-nums text-[#FAF6EC] sm:text-[26px]">
          {value}
        </p>
        {badge && (
          <span
            className={cn(
              "rounded-md border px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
              accentStyles.badge,
            )}
          >
            {badge}
          </span>
        )}
      </div>

      <p className="mt-1 text-[11px] text-[#8EA395]">{subtext}</p>

      {/* Subtle micro capacity bar */}
      <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-white/[0.06]">
        <div
          className={cn("h-full rounded-full transition-all duration-500", accentStyles.bar)}
          style={{ width: `${clampedPct > 0 ? Math.max(8, clampedPct) : 0}%` }}
        />
      </div>
    </div>
  );
}

export type SegmentedTabOption<T extends string> = {
  key: T;
  label: string;
  shortLabel?: string;
  count?: number;
  tone?: "default" | "danger";
};

export function KitchenSegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  layoutGroupId,
  wrap = false,
  className,
}: {
  options: ReadonlyArray<SegmentedTabOption<T>>;
  value: T;
  onChange: (next: T) => void;
  layoutGroupId: string;
  wrap?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "inline-flex max-w-full items-center gap-0.5 rounded-xl border border-white/[0.08] bg-[#09140C] p-1",
        wrap
          ? "flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap sm:overflow-visible"
          : "overflow-x-auto no-scrollbar",
        className,
      )}
    >
      {options.map((opt) => {
        const selected = value === opt.key;
        const isDanger = opt.tone === "danger";
        return (
          <button
            key={opt.key}
            type="button"
            onClick={() => onChange(opt.key)}
            className={cn(
              "relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
              selected
                ? isDanger
                  ? "text-white"
                  : "text-[#08130B]"
                : "text-[#9BB0A1] hover:text-[#FAF6EC]",
            )}
          >
            {selected && (
              <motion.span
                layoutId={layoutGroupId}
                transition={{ type: "spring", stiffness: 480, damping: 36 }}
                className={cn(
                  "absolute inset-0 rounded-lg shadow-sm",
                  isDanger ? "bg-rose-600" : "bg-[#DFB96F]",
                )}
              />
            )}
            <span className="relative z-10">
              {opt.shortLabel ? (
                <>
                  <span className="sm:hidden">{opt.shortLabel}</span>
                  <span className="hidden sm:inline">{opt.label}</span>
                </>
              ) : (
                opt.label
              )}
            </span>
            {typeof opt.count === "number" && (
              <span
                className={cn(
                  "relative z-10 rounded-md px-1.5 py-0.25 text-[10px] font-bold tabular-nums",
                  selected
                    ? isDanger
                      ? "bg-black/20 text-white"
                      : "bg-[#08130B]/15 text-[#08130B]"
                    : "bg-white/[0.07] text-[#C8D6CD]",
                )}
              >
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function KitchenEmptyState({
  icon,
  title,
  description,
  actions,
  accent = "gold",
}: {
  icon: React.ReactNode;
  title: string;
  description: React.ReactNode;
  actions?: React.ReactNode;
  accent?: "gold" | "emerald";
}) {
  return (
    <div className="relative flex flex-col items-center justify-center overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0A160E]/90 px-6 py-16 text-center">
      {/* Subtle 21st.dev dot matrix texture */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.18]"
        style={{
          backgroundImage:
            "radial-gradient(rgba(223,185,111,0.35) 1px, transparent 1px)",
          backgroundSize: "22px 22px",
          maskImage:
            "radial-gradient(ellipse 60% 60% at 50% 45%, #000 10%, transparent 100%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 60% 60% at 50% 45%, #000 10%, transparent 100%)",
        }}
      />

      <div
        className={cn(
          "relative mb-4 grid h-12 w-12 place-items-center rounded-2xl border shadow-inner",
          accent === "emerald"
            ? "border-emerald-400/30 bg-emerald-500/12 text-emerald-300"
            : "border-[#DFB96F]/30 bg-[#DFB96F]/12 text-[#DFB96F]",
        )}
      >
        {icon}
      </div>

      <h3 className="relative font-serif text-xl font-semibold text-[#FAF6EC] sm:text-2xl">
        {title}
      </h3>
      <p className="relative mt-2 max-w-md text-xs leading-relaxed text-[#9BB0A1] sm:text-[13px]">
        {description}
      </p>

      {actions && (
        <div className="relative mt-5 flex flex-wrap items-center justify-center gap-2.5">
          {actions}
        </div>
      )}
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
 * 21st.dev Clean Data Table Primitives (Shadcn / Linear / Dashral style)
 * ──────────────────────────────────────────────────────────────────────────── */

export function KitchenTableFrame({
  toolbar,
  footer,
  children,
  className,
}: {
  toolbar?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border border-white/[0.08] bg-[#0A160E]/95 shadow-lg",
        className,
      )}
    >
      {toolbar && (
        <div className="flex flex-col gap-2.5 border-b border-white/[0.07] bg-[#08130B]/90 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
          {toolbar}
        </div>
      )}
      <div className="w-full overflow-x-auto">{children}</div>
      {footer && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] bg-[#08130B]/70 px-4 py-2.5 text-[11px] text-[#7F9587]">
          {footer}
        </div>
      )}
    </div>
  );
}

export type StatusTone = "emerald" | "gold" | "amber" | "rose" | "neutral" | "blue";

export function KitchenStatusPill({
  label,
  tone = "neutral",
  pulse = false,
  className,
}: {
  label: string;
  tone?: StatusTone;
  pulse?: boolean;
  className?: string;
}) {
  const styles: Record<StatusTone, { pill: string; dot: string }> = {
    emerald: {
      pill: "border-emerald-400/25 bg-emerald-500/10 text-emerald-300",
      dot: "bg-emerald-400",
    },
    gold: {
      pill: "border-[#DFB96F]/30 bg-[#DFB96F]/12 text-[#DFB96F]",
      dot: "bg-[#DFB96F]",
    },
    amber: {
      pill: "border-amber-400/30 bg-amber-400/12 text-amber-200",
      dot: "bg-amber-400",
    },
    rose: {
      pill: "border-rose-400/30 bg-rose-500/12 text-rose-200",
      dot: "bg-rose-400",
    },
    blue: {
      pill: "border-sky-400/30 bg-sky-500/12 text-sky-200",
      dot: "bg-sky-400",
    },
    neutral: {
      pill: "border-white/[0.1] bg-white/[0.04] text-[#B7C7BD]",
      dot: "bg-[#8EA395]",
    },
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-0.5 text-[10.5px] font-semibold",
        styles[tone].pill,
        className,
      )}
    >
      <span
        className={cn(
          "h-1.5 w-1.5 shrink-0 rounded-full",
          styles[tone].dot,
          pulse && "animate-pulse",
        )}
      />
      <span>{label}</span>
    </span>
  );
}

