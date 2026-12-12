import React, { useMemo, useState } from "react";
import {
  Check,
  PauseCircle,
  PlayCircle,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Store,
  Calendar,
  AlertTriangle,
  Loader2,
} from "lucide-react";
import { MENU_CATEGORIES, MENU_ITEMS } from "@/data/menuData";
import {
  DEFAULT_PICKUP_PAUSE_MESSAGE,
  DEFAULT_RESERVATIONS_PAUSE_MESSAGE,
  type StoreControlState,
} from "@/services/storeControlService";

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
      "All 59 PIYO dishes restored to Available for service!",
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
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="flex flex-col gap-3 rounded-3xl border border-[#DFB96F]/25 bg-[#0D1C11] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DFB96F]/35 bg-[#DFB96F]/12 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#DFB96F]">
              <SlidersHorizontal className="h-3 w-3" />
              <span>Live Store Controls</span>
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                soldOutCount > 0
                  ? "bg-rose-500/20 text-rose-200 ring-1 ring-rose-400/35"
                  : "bg-emerald-500/15 text-emerald-200 ring-1 ring-emerald-400/30"
              }`}
            >
              {soldOutCount} / {MENU_ITEMS.length} Sold Out
            </span>
          </div>
          <h2 className="font-serif text-xl font-semibold text-[#FAF6EC] sm:text-2xl">
            Rush-Hour Switches &amp; 1-Tap Sold Out Menu
          </h2>
          <p className="max-w-2xl text-xs leading-relaxed text-[#9BB0A1]">
            Updates propagate live across the customer menu, Order Tray, and Reservation Pre-Order
            in real time — preventing guests from paying for unavailable dishes during Tagaytay weekends.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {saving && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DFB96F]/35 bg-[#061009] px-3 py-1.5 text-[11px] font-semibold text-[#DFB96F]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Syncing…</span>
            </span>
          )}
          {soldOutCount > 0 && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleResetAllAvailable()}
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3.5 py-2 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/25 disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset All Available</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-2xl border border-rose-400/35 bg-rose-500/15 px-4 py-3 text-xs font-semibold text-rose-200">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-400/35 bg-emerald-950/90 px-4 py-2.5 text-xs font-semibold text-emerald-100">
          <Check className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{notice}</span>
        </div>
      )}

      {/* Section A: Rush-Hour Pause Switches */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Card 1: Online Pick-up Orders Switch */}
        <div
          className={`rounded-3xl border p-4 sm:p-5 transition ${
            storeControls.pickupPaused
              ? "border-amber-400/55 bg-amber-950/35"
              : "border-white/10 bg-[#0D1C11]"
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Store
                  className={`h-4 w-4 shrink-0 ${
                    storeControls.pickupPaused ? "text-amber-300" : "text-[#DFB96F]"
                  }`}
                />
                <h3 className="font-serif text-lg font-semibold text-[#FAF6EC]">
                  Online Pick-up Orders
                </h3>
                <span
                  className={`rounded-full px-2 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wider ${
                    storeControls.pickupPaused
                      ? "bg-amber-400 text-[#1C1408]"
                      : "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/35"
                  }`}
                >
                  {storeControls.pickupPaused ? "Paused" : "Open"}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#A3B8AC]">
                Temporarily pause new Km. 64 Pick-up orders during peak rush while keeping browsing,
                Dine-In Table QR, and Foodpanda live.
              </p>
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={() => void handleTogglePickupPause()}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold transition disabled:opacity-50 ${
                storeControls.pickupPaused
                  ? "bg-emerald-500 text-[#061009] hover:bg-emerald-400"
                  : "border border-amber-400/45 bg-amber-400/15 text-amber-200 hover:bg-amber-400 hover:text-[#08130B]"
              }`}
            >
              {storeControls.pickupPaused ? (
                <>
                  <PlayCircle className="h-4 w-4" />
                  <span>Resume</span>
                </>
              ) : (
                <>
                  <PauseCircle className="h-4 w-4" />
                  <span>Pause Rush</span>
                </>
              )}
            </button>
          </div>

          <div className="mt-3 rounded-2xl border border-white/10 bg-[#061009]/80 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#8EA395]">
                Customer Rush-Hour Notice
              </span>
              {editingMsgKind !== "pickup" && (
                <button
                  type="button"
                  onClick={() => {
                    setPickupMsgDraft(storeControls.pickupPauseMessage);
                    setEditingMsgKind("pickup");
                  }}
                  className="text-[10.5px] font-bold text-[#DFB96F] hover:underline"
                >
                  Edit Message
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
                  className="w-full rounded-xl border border-[#DFB96F]/35 bg-[#0B190F] px-3 py-2 text-xs text-[#FAF6EC] focus:border-[#DFB96F] focus:outline-none"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingMsgKind(null)}
                    className="rounded-full border border-white/15 px-3 py-1 text-[11px] font-semibold text-[#B7C7BD] hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSaveMessage("pickup")}
                    className="rounded-full bg-[#DFB96F] px-3.5 py-1 text-[11px] font-extrabold text-[#08130B] hover:bg-[#E7C88B]"
                  >
                    Save Notice
                  </button>
                </div>
              </div>
            ) : (
              <p className="mt-1 text-[11.5px] leading-relaxed text-[#D5E1D9]">
                {storeControls.pickupPauseMessage}
              </p>
            )}
          </div>
        </div>

        {/* Card 2: Table Reservations Switch */}
        <div
          className={`rounded-3xl border p-4 sm:p-5 transition ${
            storeControls.reservationsPaused
              ? "border-amber-400/55 bg-amber-950/35"
              : "border-white/10 bg-[#0D1C11]"
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Calendar
                  className={`h-4 w-4 shrink-0 ${
                    storeControls.reservationsPaused ? "text-amber-300" : "text-[#DFB96F]"
                  }`}
                />
                <h3 className="font-serif text-lg font-semibold text-[#FAF6EC]">
                  Table Reservations (50% DP)
                </h3>
                <span
                  className={`rounded-full px-2 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wider ${
                    storeControls.reservationsPaused
                      ? "bg-amber-400 text-[#1C1408]"
                      : "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/35"
                  }`}
                >
                  {storeControls.reservationsPaused ? "Paused" : "Open"}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#A3B8AC]">
                Temporarily pause new online table bookings when Tagaytay seating is fully packed
                (existing guests can still check booking status).
              </p>
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={() => void handleToggleReservationsPause()}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold transition disabled:opacity-50 ${
                storeControls.reservationsPaused
                  ? "bg-emerald-500 text-[#061009] hover:bg-emerald-400"
                  : "border border-amber-400/45 bg-amber-400/15 text-amber-200 hover:bg-amber-400 hover:text-[#08130B]"
              }`}
            >
              {storeControls.reservationsPaused ? (
                <>
                  <PlayCircle className="h-4 w-4" />
                  <span>Resume</span>
                </>
              ) : (
                <>
                  <PauseCircle className="h-4 w-4" />
                  <span>Pause Rush</span>
                </>
              )}
            </button>
          </div>

          <div className="mt-3 rounded-2xl border border-white/10 bg-[#061009]/80 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#8EA395]">
                Customer Rush-Hour Notice
              </span>
              {editingMsgKind !== "reservations" && (
                <button
                  type="button"
                  onClick={() => {
                    setResMsgDraft(storeControls.reservationsPauseMessage);
                    setEditingMsgKind("reservations");
                  }}
                  className="text-[10.5px] font-bold text-[#DFB96F] hover:underline"
                >
                  Edit Message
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
                  className="w-full rounded-xl border border-[#DFB96F]/35 bg-[#0B190F] px-3 py-2 text-xs text-[#FAF6EC] focus:border-[#DFB96F] focus:outline-none"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingMsgKind(null)}
                    className="rounded-full border border-white/15 px-3 py-1 text-[11px] font-semibold text-[#B7C7BD] hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSaveMessage("reservations")}
                    className="rounded-full bg-[#DFB96F] px-3.5 py-1 text-[11px] font-extrabold text-[#08130B] hover:bg-[#E7C88B]"
                  >
                    Save Notice
                  </button>
                </div>
              </div>
            ) : (
              <p className="mt-1 text-[11.5px] leading-relaxed text-[#D5E1D9]">
                {storeControls.reservationsPauseMessage}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Section B: 1-Tap Sold Out / Available Menu Toggle (All 59 Dishes) */}
      <div className="space-y-3.5 rounded-3xl border border-[#DFB96F]/20 bg-[#0D1C11] p-4 sm:p-5">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-serif text-lg font-semibold text-[#FAF6EC] sm:text-xl">
              1-Tap Dish Availability ({MENU_ITEMS.length} PIYO Dishes)
            </h3>
            <p className="text-xs text-[#9BB0A1]">
              Tap any dish switch to mark it <strong className="text-rose-300">Sold Out</strong> or{" "}
              <strong className="text-emerald-300">Available</strong> immediately.
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#DFB96F]" />
            <input
              type="search"
              value={dishSearch}
              onChange={(e) => setDishSearch(e.target.value)}
              placeholder="Search Crispy Pata, Cansi…"
              className="w-full rounded-full border border-white/15 bg-[#061009] py-2 pl-8.5 pr-3.5 text-xs text-[#FAF6EC] placeholder-[#6E8275] focus:border-[#DFB96F] focus:outline-none"
            />
          </div>
        </div>

        {/* Category Filter Strip */}
        <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar lg:flex-wrap">
          {[
            { id: "all", label: `All (${MENU_ITEMS.length})` },
            { id: "sold_out", label: `Sold Out (${soldOutCount})` },
            ...MENU_CATEGORIES.filter((c) => c.id !== "bestsellers").map((c) => ({
              id: c.id,
              label: c.label,
            })),
          ].map((cat) => {
            const active = categoryFilter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                  active
                    ? cat.id === "sold_out"
                      ? "bg-rose-500 text-white"
                      : "bg-[#DFB96F] text-[#08130B]"
                    : "border border-white/10 bg-[#061009] text-[#B7C7BD] hover:border-[#DFB96F]/45 hover:text-white"
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* 59-Dish Instant Availability Grid */}
        {filteredDishes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/12 bg-[#061009]/60 px-4 py-8 text-center text-xs text-[#9BB0A1]">
            {categoryFilter === "sold_out"
              ? "Every dish on the PIYO menu is currently Available."
              : `No dishes matched "${dishSearch}".`}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredDishes.map((dish) => {
              const isSoldOut = soldOutSet.has(dish.id);
              return (
                <div
                  key={dish.id}
                  className={`flex items-center justify-between gap-3 rounded-2xl border p-2.5 transition ${
                    isSoldOut
                      ? "border-rose-400/45 bg-rose-950/35"
                      : "border-white/10 bg-[#061009]/85 hover:border-[#DFB96F]/30"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <img
                      src={dish.image}
                      alt={dish.name}
                      loading="lazy"
                      className={`h-11 w-11 shrink-0 rounded-xl object-cover ${
                        isSoldOut ? "grayscale opacity-60" : ""
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#FAF6EC]">
                        {dish.name}
                      </p>
                      <p className="font-mono text-[11px] font-semibold text-[#DFB96F]">
                        {formatPeso(dish.price)}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleToggleDish(dish.id, dish.name)}
                    aria-pressed={isSoldOut}
                    className={`shrink-0 rounded-full px-3 py-1.5 text-[10.5px] font-extrabold uppercase tracking-wider transition disabled:opacity-50 ${
                      isSoldOut
                        ? "bg-rose-600 text-white shadow-sm hover:bg-rose-500"
                        : "border border-emerald-400/35 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25"
                    }`}
                  >
                    {isSoldOut ? "Sold Out" : "Available"}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
