import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Pencil,
  RotateCcw,
  Search,
  Store,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { MENU_CATEGORIES, MENU_ITEMS } from "@/data/menuData";
import {
  DEFAULT_PICKUP_PAUSE_MESSAGE,
  DEFAULT_RESERVATIONS_PAUSE_MESSAGE,
  type StoreControlState,
} from "@/services/storeControlService";
import {
  KitchenSegmentedTabs,
  KitchenStatusPill,
  KitchenSwitch,
  KitchenTableFrame,
} from "@/components/ui/kitchen-primitives";
import { cn } from "@/lib/utils";

type KitchenStoreControlsProps = {
  storeControls: StoreControlState;
  saving: boolean;
  error: string;
  notice: string;
  onUpdate: (
    patch: Partial<
      Pick<
        StoreControlState,
        | "soldOutDishIds"
        | "pickupPaused"
        | "pickupPauseMessage"
        | "reservationsPaused"
        | "reservationsPauseMessage"
      >
    >,
    successMsg?: string,
  ) => Promise<void>;
};

const CATEGORY_LABELS = new Map<string, string>(
  MENU_CATEGORIES.map((c) => [c.id, c.label]),
);

function formatPeso(amount: number) {
  return `₱${Math.round(amount).toLocaleString("en-US")}`;
}

function resolveDishImageCandidates(imagePath: string): string[] {
  if (!imagePath) return [];
  if (/^https?:\/\//i.test(imagePath)) return [imagePath];

  const clean = imagePath.replace(/^\.?\//, "");
  const candidates: string[] = [];

  if (import.meta.env.DEV) {
    candidates.push(`/${clean}`);
  } else {
    try {
      // Production chunks live in <siteRoot>/assets/*.js, so ".." resolves cleanly to <siteRoot>/
      const bundleRoot = new URL(/* @vite-ignore */ "..", import.meta.url).href;
      candidates.push(`${bundleRoot}${clean}`);
    } catch {
      // Fallback below
    }
  }

  if (typeof window !== "undefined") {
    const siteRoot = window.location.pathname
      .replace(/\/kitchen(?:\/.*)?$/i, "/")
      .replace(/\/index\.html$/i, "/")
      .replace(/\/?$/, "/");
    candidates.push(`${siteRoot}${clean}`);
  }

  candidates.push(`./${clean}`, `/${clean}`);
  return Array.from(new Set(candidates));
}

function DishThumb({
  image,
  name,
  isSoldOut,
}: {
  image: string;
  name: string;
  isSoldOut: boolean;
}) {
  const candidates = useMemo(() => resolveDishImageCandidates(image), [image]);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setAttempt(0);
  }, [image]);

  const src = candidates[attempt];

  if (!src) {
    return (
      <span
        aria-hidden="true"
        className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-white/10 bg-[#061009] text-[#DFB96F]/70"
      >
        <UtensilsCrossed className="h-4 w-4" />
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      decoding="async"
      onError={() => setAttempt((prev) => prev + 1)}
      className={cn(
        "h-9 w-9 shrink-0 rounded-lg bg-[#061009] object-cover ring-1 ring-white/10",
        isSoldOut && "opacity-50 grayscale",
      )}
    />
  );
}

export function KitchenStoreControls({
  storeControls,
  saving,
  error,
  notice,
  onUpdate,
}: KitchenStoreControlsProps) {
  const [dishSearch, setDishSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [pageSize, setPageSize] = useState<number>(12);
  const [page, setPage] = useState<number>(1);
  const [pickupMsgDraft, setPickupMsgDraft] = useState(
    storeControls.pickupPauseMessage || DEFAULT_PICKUP_PAUSE_MESSAGE,
  );
  const [resMsgDraft, setResMsgDraft] = useState(
    storeControls.reservationsPauseMessage || DEFAULT_RESERVATIONS_PAUSE_MESSAGE,
  );
  const [editingMsgKind, setEditingMsgKind] = useState<"pickup" | "reservations" | null>(
    null,
  );

  const soldOutSet = useMemo(
    () => new Set(storeControls.soldOutDishIds || []),
    [storeControls.soldOutDishIds],
  );
  const soldOutCount = soldOutSet.size;

  const filteredDishes = useMemo(() => {
    const q = dishSearch.trim().toLowerCase();
    return MENU_ITEMS.filter((dish) => {
      if (categoryFilter === "sold_out" && !soldOutSet.has(dish.id)) return false;
      if (
        categoryFilter !== "all" &&
        categoryFilter !== "sold_out" &&
        dish.category !== categoryFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        dish.name.toLowerCase().includes(q) ||
        dish.category.toLowerCase().includes(q) ||
        (CATEGORY_LABELS.get(dish.category) || "").toLowerCase().includes(q) ||
        (dish.badge || "").toLowerCase().includes(q)
      );
    });
  }, [dishSearch, categoryFilter, soldOutSet]);

  useEffect(() => {
    setPage(1);
  }, [dishSearch, categoryFilter, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filteredDishes.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedDishes = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredDishes.slice(start, start + pageSize);
  }, [filteredDishes, safePage, pageSize]);

  const categoryOptions = useMemo(
    () => [
      { key: "all", label: "All", count: MENU_ITEMS.length },
      {
        key: "sold_out",
        label: "Sold Out",
        count: soldOutCount,
        tone: soldOutCount > 0 ? ("danger" as const) : ("default" as const),
      },
      ...MENU_CATEGORIES.filter((c) => c.id !== "bestsellers").map((c) => ({
        key: c.id,
        label: c.label,
      })),
    ],
    [soldOutCount],
  );

  const handleToggleDish = async (dishId: string, dishName: string) => {
    const next = new Set(soldOutSet);
    const becomingSoldOut = !next.has(dishId);
    if (becomingSoldOut) {
      next.add(dishId);
    } else {
      next.delete(dishId);
    }
    await onUpdate(
      { soldOutDishIds: Array.from(next) },
      becomingSoldOut
        ? `${dishName} marked SOLD OUT across menu, tray & reservations.`
        : `${dishName} restored to AVAILABLE.`,
    );
  };

  const handleResetAllAvailable = async () => {
    if (soldOutCount === 0) return;
    await onUpdate(
      { soldOutDishIds: [] },
      "All 59 PIYO dishes restored to Available for service.",
    );
  };

  const handleTogglePickupPause = async () => {
    const nextPaused = !storeControls.pickupPaused;
    await onUpdate(
      { pickupPaused: nextPaused },
      nextPaused
        ? "Online Pick-up Orders PAUSED — polite rush-hour notice is now live."
        : "Online Pick-up Orders RESUMED — accepting orders again.",
    );
  };

  const handleToggleReservationsPause = async () => {
    const nextPaused = !storeControls.reservationsPaused;
    await onUpdate(
      { reservationsPaused: nextPaused },
      nextPaused
        ? "Table Reservations PAUSED — polite peak-service notice is now live."
        : "Table Reservations RESUMED — accepting bookings again.",
    );
  };

  const handleSaveMessage = async (kind: "pickup" | "reservations") => {
    if (kind === "pickup") {
      await onUpdate(
        { pickupPauseMessage: pickupMsgDraft.trim() || DEFAULT_PICKUP_PAUSE_MESSAGE },
        "Pick-up rush-hour notice message saved.",
      );
    } else {
      await onUpdate(
        {
          reservationsPauseMessage:
            resMsgDraft.trim() || DEFAULT_RESERVATIONS_PAUSE_MESSAGE,
        },
        "Table Reservations rush-hour notice message saved.",
      );
    }
    setEditingMsgKind(null);
  };

  const serviceRows = [
    {
      kind: "pickup" as const,
      title: "Online Pick-up Orders",
      subtitle: "Km. 64 Pick-up checkout · Dine-In QR & Foodpanda stay active",
      icon: Store,
      paused: storeControls.pickupPaused,
      message: storeControls.pickupPauseMessage,
      draft: pickupMsgDraft,
      setDraft: setPickupMsgDraft,
      onToggle: handleTogglePickupPause,
    },
    {
      kind: "reservations" as const,
      title: "Table Reservations (50% DP)",
      subtitle: "New table bookings · Existing guests can still check booking status",
      icon: Calendar,
      paused: storeControls.reservationsPaused,
      message: storeControls.reservationsPauseMessage,
      draft: resMsgDraft,
      setDraft: setResMsgDraft,
      onToggle: handleToggleReservationsPause,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Feedback Toasts */}
      {error && (
        <div className="flex items-center gap-2.5 rounded-xl border border-rose-400/35 bg-rose-500/12 px-4 py-2.5 text-xs font-medium text-rose-200">
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-300" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-100">
          <Check className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{notice}</span>
        </div>
      )}

      {/* Table 1: Rush-Hour Service Channels Table */}
      <KitchenTableFrame
        toolbar={
          <>
            <div className="flex items-center gap-2.5">
              <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-[#DFB96F]">
                Rush-Hour Service Channels
              </h2>
              <span className="hidden text-xs text-[#7F9587] sm:inline">
                Pause online submissions during peak Tagaytay service without taking the site offline
              </span>
            </div>
            {saving && (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#DFB96F]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Syncing…</span>
              </span>
            )}
          </>
        }
      >
        <table className="w-full min-w-[720px] border-collapse text-left">
          <thead>
            <tr className="border-b border-white/[0.07] bg-[#08130B]/60 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#7F9587]">
              <th className="px-4 py-2.5 w-[260px]">Channel</th>
              <th className="px-4 py-2.5 w-[110px]">Status</th>
              <th className="px-4 py-2.5">Customer Rush-Hour Notice</th>
              <th className="px-4 py-2.5 w-[130px] text-right">Pause Rush</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06] text-xs">
            {serviceRows.map((row) => {
              const Icon = row.icon;
              const isEditing = editingMsgKind === row.kind;
              return (
                <tr
                  key={row.kind}
                  className={cn(
                    "transition-colors hover:bg-[#0E1F13]/75",
                    row.paused && "bg-amber-950/20",
                  )}
                >
                  <td className="px-4 py-3 align-middle">
                    <div className="flex items-center gap-3">
                      <span
                        className={cn(
                          "grid h-8 w-8 shrink-0 place-items-center rounded-lg border",
                          row.paused
                            ? "border-amber-400/35 bg-amber-400/12 text-amber-300"
                            : "border-[#DFB96F]/25 bg-[#DFB96F]/10 text-[#DFB96F]",
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-[#FAF6EC]">{row.title}</p>
                        <p className="text-[11px] text-[#7F9587]">{row.subtitle}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 align-middle">
                    <KitchenStatusPill
                      label={row.paused ? "Paused" : "Open"}
                      tone={row.paused ? "amber" : "emerald"}
                    />
                  </td>
                  <td className="px-4 py-3 align-middle">
                    {isEditing ? (
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                        <input
                          type="text"
                          maxLength={260}
                          value={row.draft}
                          onChange={(e) => row.setDraft(e.target.value)}
                          className="h-8 flex-1 rounded-lg border border-[#DFB96F]/40 bg-[#061009] px-2.5 text-xs text-[#FAF6EC] focus:border-[#DFB96F] focus:outline-none"
                        />
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingMsgKind(null)}
                            className="h-8 rounded-lg border border-white/10 px-2.5 text-[11px] font-medium text-[#9BB0A1] hover:text-white"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => void handleSaveMessage(row.kind)}
                            className="h-8 rounded-lg bg-[#DFB96F] px-3 text-[11px] font-bold text-[#08130B] hover:bg-[#E7C88B]"
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-3">
                        <p className="line-clamp-1 text-xs text-[#C8D6CD]">{row.message}</p>
                        <button
                          type="button"
                          onClick={() => {
                            row.setDraft(row.message);
                            setEditingMsgKind(row.kind);
                          }}
                          className="inline-flex shrink-0 items-center gap-1 rounded-md border border-white/[0.08] bg-[#061009] px-2 py-1 text-[11px] font-medium text-[#DFB96F] transition hover:border-[#DFB96F]/40"
                        >
                          <Pencil className="h-3 w-3" />
                          <span>Edit</span>
                        </button>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right align-middle">
                    <div className="inline-flex items-center justify-end gap-2">
                      <span className="text-[11px] font-medium text-[#8EA395]">
                        {row.paused ? "Paused" : "Active"}
                      </span>
                      <KitchenSwitch
                        checked={row.paused}
                        disabled={saving}
                        tone="pause"
                        ariaLabel={
                          row.paused ? `Resume ${row.title}` : `Pause ${row.title}`
                        }
                        onToggle={() => void row.onToggle()}
                      />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </KitchenTableFrame>

      {/* Table 2: 59-Dish Availability Data Table */}
      <KitchenTableFrame
        toolbar={
          <>
            <div className="flex flex-wrap items-center gap-2.5">
              <KitchenSegmentedTabs
                options={categoryOptions}
                value={categoryFilter}
                onChange={setCategoryFilter}
                layoutGroupId="kitchen-dish-cat-tab"
                wrap
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {soldOutCount > 0 && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleResetAllAvailable()}
                  className="inline-flex h-8.5 items-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-400/30 bg-emerald-500/12 px-3 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/20 disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset All ({soldOutCount})</span>
                </button>
              )}

              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#DFB96F]/80" />
                <input
                  type="text"
                  value={dishSearch}
                  onChange={(e) => setDishSearch(e.target.value)}
                  placeholder="Search Crispy Pata, Cansi…"
                  className="h-8.5 w-full rounded-lg border border-white/[0.1] bg-[#061009] pr-8 pl-8 text-xs text-[#FAF6EC] placeholder-[#6E8275] transition focus:border-[#DFB96F]/60 focus:outline-none"
                />
                {dishSearch && (
                  <button
                    type="button"
                    onClick={() => setDishSearch("")}
                    aria-label="Clear dish search"
                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-[#8EA395] hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </>
        }
        footer={
          <>
            <div className="flex flex-wrap items-center gap-3">
              <span>
                Showing{" "}
                <strong className="font-mono text-[#FAF6EC]">
                  {filteredDishes.length === 0
                    ? 0
                    : (safePage - 1) * pageSize + 1}
                  –{Math.min(safePage * pageSize, filteredDishes.length)}
                </strong>{" "}
                of{" "}
                <strong className="font-mono text-[#FAF6EC]">
                  {filteredDishes.length}
                </strong>{" "}
                dishes ·{" "}
                <span className={soldOutCount > 0 ? "text-rose-300" : "text-emerald-300"}>
                  {soldOutCount} / {MENU_ITEMS.length} Sold Out
                </span>
              </span>

              <div className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#061009] p-0.5 text-[10.5px]">
                {[
                  { label: "12", value: 12 },
                  { label: "25", value: 25 },
                  { label: "All", value: MENU_ITEMS.length },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => setPageSize(opt.value)}
                    className={cn(
                      "rounded-md px-2 py-0.5 font-semibold transition",
                      pageSize === opt.value
                        ? "bg-[#DFB96F] text-[#08130B]"
                        : "text-[#8EA395] hover:text-white",
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex h-7 items-center gap-1 rounded-lg border border-white/[0.1] bg-[#061009] px-2.5 text-[11px] font-medium text-[#C8D6CD] transition hover:border-[#DFB96F]/40 hover:text-white disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Prev</span>
              </button>
              <span className="px-2 font-mono text-[11px] text-[#C8D6CD]">
                {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex h-7 items-center gap-1 rounded-lg border border-white/[0.1] bg-[#061009] px-2.5 text-[11px] font-medium text-[#C8D6CD] transition hover:border-[#DFB96F]/40 hover:text-white disabled:opacity-40"
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </>
        }
      >
        <table className="w-full min-w-[680px] border-collapse text-left">
          <thead>
            <tr className="border-b border-white/[0.07] bg-[#08130B]/60 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#7F9587]">
              <th className="px-4 py-2.5">Dish</th>
              <th className="px-4 py-2.5 w-[180px]">Category</th>
              <th className="px-4 py-2.5 w-[110px] text-right">Price</th>
              <th className="px-4 py-2.5 w-[130px]">Status</th>
              <th className="px-4 py-2.5 w-[130px] text-right">Availability</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06] text-xs">
            {pagedDishes.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-[#8EA395]">
                  {categoryFilter === "sold_out"
                    ? "All 59 PIYO dishes are currently Available."
                    : `No dishes matched "${dishSearch}".`}
                </td>
              </tr>
            ) : (
              pagedDishes.map((dish) => {
                const isSoldOut = soldOutSet.has(dish.id);
                const categoryLabel =
                  CATEGORY_LABELS.get(dish.category) || dish.category;
                return (
                  <tr
                    key={dish.id}
                    className={cn(
                      "transition-colors hover:bg-[#0E1F13]/80",
                      isSoldOut && "bg-rose-950/20",
                    )}
                  >
                    <td className="px-4 py-2.5 align-middle">
                      <div className="flex items-center gap-3">
                        <DishThumb
                          image={dish.image}
                          name={dish.name}
                          isSoldOut={isSoldOut}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={cn(
                                "truncate font-semibold",
                                isSoldOut
                                  ? "text-[#C7B4B8] line-through"
                                  : "text-[#FAF6EC]",
                              )}
                            >
                              {dish.name}
                            </span>
                            {dish.badge && (
                              <span className="hidden rounded border border-[#DFB96F]/25 bg-[#DFB96F]/10 px-1.5 py-0.25 text-[9.5px] font-semibold text-[#DFB96F] sm:inline">
                                {dish.badge}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 align-middle text-[#9BB0A1]">
                      {categoryLabel}
                    </td>
                    <td className="px-4 py-2.5 text-right align-middle font-mono font-semibold tabular-nums text-[#DFB96F]">
                      {formatPeso(dish.price)}
                    </td>
                    <td className="px-4 py-2.5 align-middle">
                      <KitchenStatusPill
                        label={isSoldOut ? "Sold Out" : "Available"}
                        tone={isSoldOut ? "rose" : "emerald"}
                      />
                    </td>
                    <td className="px-4 py-2.5 text-right align-middle">
                      <KitchenSwitch
                        size="sm"
                        checked={!isSoldOut}
                        disabled={saving}
                        tone="available"
                        ariaLabel={`${dish.name}: ${
                          isSoldOut
                            ? "Sold Out — tap to mark Available"
                            : "Available — tap to mark Sold Out"
                        }`}
                        onToggle={() => void handleToggleDish(dish.id, dish.name)}
                      />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </KitchenTableFrame>
    </div>
  );
}
