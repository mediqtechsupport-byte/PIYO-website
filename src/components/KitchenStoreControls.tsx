import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  Check,
  Loader2,
  Pencil,
  RotateCcw,
  Search,
  Store,
  X,
} from "lucide-react";
import { MENU_CATEGORIES, MENU_ITEMS } from "@/data/menuData";
import {
  DEFAULT_PICKUP_PAUSE_MESSAGE,
  DEFAULT_RESERVATIONS_PAUSE_MESSAGE,
  type StoreControlState,
} from "@/services/storeControlService";
import {
  KitchenEmptyState,
  KitchenSegmentedTabs,
  KitchenSwitch,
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

function formatPeso(amount: number) {
  return `₱${Math.round(amount).toLocaleString("en-US")}`;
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
        (dish.badge || "").toLowerCase().includes(q)
      );
    });
  }, [dishSearch, categoryFilter, soldOutSet]);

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

  return (
    <div className="space-y-6">
      {/* Feedback Toasts */}
      {error && (
        <div className="flex items-center gap-2.5 rounded-xl border border-rose-400/35 bg-rose-500/12 px-4 py-3 text-xs font-medium text-rose-200">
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

      {/* Section 1: Rush-Hour Service Switches */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#8EA395]">
              Rush-Hour Service Switches
            </h2>
            <p className="mt-0.5 text-xs text-[#7F9587]">
              Temporarily pause new submissions during peak Tagaytay weekends while keeping browsing &amp; Dine-In QR live.
            </p>
          </div>
          {saving && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#DFB96F]/30 bg-[#0A160E] px-2.5 py-1 text-[11px] font-medium text-[#DFB96F]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Syncing live…</span>
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Card 1: Online Pick-up Orders */}
          <div
            className={cn(
              "relative overflow-hidden rounded-2xl border p-5 transition-colors duration-200",
              storeControls.pickupPaused
                ? "border-amber-400/45 bg-amber-950/25"
                : "border-white/[0.08] bg-[#0A160E]/95",
            )}
          >
            <div
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute inset-x-5 top-0 h-px bg-gradient-to-r from-transparent to-transparent",
                storeControls.pickupPaused ? "via-amber-400/55" : "via-[#DFB96F]/35",
              )}
            />

            <div className="flex items-start justify-between gap-4">
              <div className="flex min-w-0 items-start gap-3">
                <span
                  className={cn(
                    "grid h-9 w-9 shrink-0 place-items-center rounded-xl border",
                    storeControls.pickupPaused
                      ? "border-amber-400/35 bg-amber-400/15 text-amber-300"
                      : "border-[#DFB96F]/25 bg-[#DFB96F]/10 text-[#DFB96F]",
                  )}
                >
                  <Store className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-serif text-base font-semibold text-[#FAF6EC]">
                      Online Pick-up Orders
                    </h3>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider",
                        storeControls.pickupPaused
                          ? "border-amber-400/40 bg-amber-400/15 text-amber-200"
                          : "border-emerald-400/25 bg-emerald-500/10 text-emerald-300",
                      )}
                    >
                      <span
                        className={cn(
                          "h-1.5 w-1.5 rounded-full",
                          storeControls.pickupPaused ? "bg-amber-400" : "bg-emerald-400",
                        )}
                      />
                      {storeControls.pickupPaused ? "Paused" : "Open"}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#8EA395]">
                    Pauses new Km. 64 Pick-up checkout; Dine-In QR &amp; Foodpanda stay active.
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 flex-col items-end gap-1">
                <KitchenSwitch
                  checked={storeControls.pickupPaused}
                  disabled={saving}
                  tone="pause"
                  ariaLabel={
                    storeControls.pickupPaused
                      ? "Resume Online Pick-up Orders"
                      : "Pause Online Pick-up Orders"
                  }
                  onToggle={() => void handleTogglePickupPause()}
                />
                <span className="text-[10px] font-medium text-[#7F9587]">
                  {storeControls.pickupPaused ? "Tap to resume" : "Pause rush"}
                </span>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-white/[0.06] bg-[#061009]/90 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7F9587]">
                  Customer Rush-Hour Notice
                </span>
                {editingMsgKind !== "pickup" && (
                  <button
                    type="button"
                    onClick={() => {
                      setPickupMsgDraft(storeControls.pickupPauseMessage);
                      setEditingMsgKind("pickup");
                    }}
                    className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-[#DFB96F] transition hover:bg-[#DFB96F]/10"
                  >
                    <Pencil className="h-3 w-3" />
                    <span>Edit</span>
                  </button>
                )}
              </div>

              {editingMsgKind === "pickup" ? (
                <div className="mt-2 space-y-2">
                  <textarea
                    rows={2}
                    maxLength={260}
                    value={pickupMsgDraft}
                    onChange={(e) => setPickupMsgDraft(e.target.value)}
                    className="w-full rounded-lg border border-[#DFB96F]/35 bg-[#0A160E] px-3 py-2 text-xs text-[#FAF6EC] focus:border-[#DFB96F] focus:outline-none"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingMsgKind(null)}
                      className="rounded-lg border border-white/10 px-2.5 py-1 text-[11px] font-medium text-[#9BB0A1] transition hover:text-white"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSaveMessage("pickup")}
                      className="rounded-lg bg-[#DFB96F] px-3 py-1 text-[11px] font-bold text-[#08130B] transition hover:bg-[#E7C88B]"
                    >
                      Save Notice
                    </button>
                  </div>
                </div>
              ) : (
                <p className="mt-1.5 text-xs leading-relaxed text-[#C8D6CD]">
                  {storeControls.pickupPauseMessage}
                </p>
              )}
            </div>
          </div>

          {/* Card 2: Table Reservations (50% DP) */}
          <div
            className={cn(
              "relative overflow-hidden rounded-2xl border p-5 transition-colors duration-200",
              storeControls.reservationsPaused
                ? "border-amber-400/45 bg-amber-950/25"
                : "border-white/[0.08] bg-[#0A160E]/95",
            )}
          >
            <div
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute inset-x-5 top-0 h-px bg-gradient-to-r from-transparent to-transparent",
                storeControls.reservationsPaused ? "via-amber-400/55" : "via-[#DFB96F]/35",
              )}
            />

            <div className="flex items-start justify-between gap-4">
              <div className="flex min-w-0 items-start gap-3">
                <span
                  className={cn(
                    "grid h-9 w-9 shrink-0 place-items-center rounded-xl border",
                    storeControls.reservationsPaused
                      ? "border-amber-400/35 bg-amber-400/15 text-amber-300"
                      : "border-[#DFB96F]/25 bg-[#DFB96F]/10 text-[#DFB96F]",
                  )}
                >
                  <Calendar className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-serif text-base font-semibold text-[#FAF6EC]">
                      Table Reservations (50% DP)
                    </h3>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider",
                        storeControls.reservationsPaused
                          ? "border-amber-400/40 bg-amber-400/15 text-amber-200"
                          : "border-emerald-400/25 bg-emerald-500/10 text-emerald-300",
                      )}
                    >
                      <span
                        className={cn(
                          "h-1.5 w-1.5 rounded-full",
                          storeControls.reservationsPaused
                            ? "bg-amber-400"
                            : "bg-emerald-400",
                        )}
                      />
                      {storeControls.reservationsPaused ? "Paused" : "Open"}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#8EA395]">
                    Pauses new online table bookings; guests can still check existing booking status.
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 flex-col items-end gap-1">
                <KitchenSwitch
                  checked={storeControls.reservationsPaused}
                  disabled={saving}
                  tone="pause"
                  ariaLabel={
                    storeControls.reservationsPaused
                      ? "Resume Table Reservations"
                      : "Pause Table Reservations"
                  }
                  onToggle={() => void handleToggleReservationsPause()}
                />
                <span className="text-[10px] font-medium text-[#7F9587]">
                  {storeControls.reservationsPaused ? "Tap to resume" : "Pause rush"}
                </span>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-white/[0.06] bg-[#061009]/90 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7F9587]">
                  Customer Rush-Hour Notice
                </span>
                {editingMsgKind !== "reservations" && (
                  <button
                    type="button"
                    onClick={() => {
                      setResMsgDraft(storeControls.reservationsPauseMessage);
                      setEditingMsgKind("reservations");
                    }}
                    className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-[#DFB96F] transition hover:bg-[#DFB96F]/10"
                  >
                    <Pencil className="h-3 w-3" />
                    <span>Edit</span>
                  </button>
                )}
              </div>

              {editingMsgKind === "reservations" ? (
                <div className="mt-2 space-y-2">
                  <textarea
                    rows={2}
                    maxLength={260}
                    value={resMsgDraft}
                    onChange={(e) => setResMsgDraft(e.target.value)}
                    className="w-full rounded-lg border border-[#DFB96F]/35 bg-[#0A160E] px-3 py-2 text-xs text-[#FAF6EC] focus:border-[#DFB96F] focus:outline-none"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingMsgKind(null)}
                      className="rounded-lg border border-white/10 px-2.5 py-1 text-[11px] font-medium text-[#9BB0A1] transition hover:text-white"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSaveMessage("reservations")}
                      className="rounded-lg bg-[#DFB96F] px-3 py-1 text-[11px] font-bold text-[#08130B] transition hover:bg-[#E7C88B]"
                    >
                      Save Notice
                    </button>
                  </div>
                </div>
              ) : (
                <p className="mt-1.5 text-xs leading-relaxed text-[#C8D6CD]">
                  {storeControls.reservationsPauseMessage}
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: 1-Tap Dish Availability Directory (59 PIYO Dishes) */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#0A160E]/95 p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2.5">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-serif text-lg font-semibold text-[#FAF6EC]">
                  1-Tap Dish Availability
                </h2>
                <span
                  className={cn(
                    "rounded-md border px-2 py-0.5 text-[10.5px] font-semibold tabular-nums",
                    soldOutCount > 0
                      ? "border-rose-400/35 bg-rose-500/15 text-rose-200"
                      : "border-emerald-400/25 bg-emerald-500/10 text-emerald-300",
                  )}
                >
                  {soldOutCount} / {MENU_ITEMS.length} Sold Out
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#8EA395]">
                Flip any dish switch to immediately update the live menu, Order Tray, and Reservation Pre-Order.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {soldOutCount > 0 && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleResetAllAvailable()}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-emerald-400/30 bg-emerald-500/12 px-3 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/20 disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset All Available</span>
              </button>
            )}

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#DFB96F]/80" />
              <input
                type="text"
                value={dishSearch}
                onChange={(e) => setDishSearch(e.target.value)}
                placeholder="Search Crispy Pata, Cansi…"
                className="h-9 w-full rounded-xl border border-white/[0.1] bg-[#061009] pr-8 pl-8.5 text-xs text-[#FAF6EC] placeholder-[#6E8275] transition focus:border-[#DFB96F]/60 focus:outline-none"
              />
              {dishSearch && (
                <button
                  type="button"
                  onClick={() => setDishSearch("")}
                  aria-label="Clear dish search"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-0.5 text-[#8EA395] hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Animated Category Filter Tabs */}
        <div className="mt-4">
          <KitchenSegmentedTabs
            options={categoryOptions}
            value={categoryFilter}
            onChange={setCategoryFilter}
            layoutGroupId="kitchen-dish-cat-tab"
            wrap
            className="w-full sm:w-auto"
          />
        </div>

        {/* 59-Dish Switch Grid */}
        <div className="mt-4">
          {filteredDishes.length === 0 ? (
            <KitchenEmptyState
              accent="emerald"
              icon={<Check className="h-5 w-5" />}
              title={
                categoryFilter === "sold_out"
                  ? "All 59 Dishes Are Available"
                  : "No Matching Dishes"
              }
              description={
                categoryFilter === "sold_out"
                  ? "Every item on the PIYO menu is currently open for ordering and pre-order."
                  : `No PIYO dishes matched "${dishSearch}". Clear the search to view the full menu.`
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
              {filteredDishes.map((dish) => {
                const isSoldOut = soldOutSet.has(dish.id);
                return (
                  <div
                    key={dish.id}
                    className={cn(
                      "group flex items-center justify-between gap-3 rounded-xl border p-2.5 transition-colors duration-150",
                      isSoldOut
                        ? "border-rose-400/35 bg-rose-950/25"
                        : "border-white/[0.07] bg-[#061009]/85 hover:border-[#DFB96F]/25",
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <img
                        src={dish.image}
                        alt={dish.name}
                        loading="lazy"
                        className={cn(
                          "h-10 w-10 shrink-0 rounded-lg object-cover ring-1 ring-white/10 transition",
                          isSoldOut && "opacity-55 grayscale",
                        )}
                      />
                      <div className="min-w-0">
                        <p
                          className={cn(
                            "truncate text-xs font-semibold",
                            isSoldOut ? "text-[#C7B4B8] line-through" : "text-[#FAF6EC]",
                          )}
                        >
                          {dish.name}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] text-[#DFB96F]">
                          <span>{formatPeso(dish.price)}</span>
                          <span className="text-white/20">·</span>
                          <span
                            className={cn(
                              "font-sans text-[10px] font-semibold",
                              isSoldOut ? "text-rose-300" : "text-emerald-400/85",
                            )}
                          >
                            {isSoldOut ? "Sold Out" : "Available"}
                          </span>
                        </p>
                      </div>
                    </div>

                    <KitchenSwitch
                      size="sm"
                      checked={!isSoldOut}
                      disabled={saving}
                      tone="available"
                      ariaLabel={`${dish.name}: ${isSoldOut ? "Sold Out — tap to mark Available" : "Available — tap to mark Sold Out"}`}
                      onToggle={() => void handleToggleDish(dish.id, dish.name)}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
