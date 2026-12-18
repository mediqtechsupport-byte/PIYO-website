import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Navigation,
  Compass,
  MessageSquare,
  Copy,
  Check,
  CheckCircle2,
  Calendar,
  Search,
  Users,
  Sparkles,
  ChevronDown,
  Clock,
  Phone,
  MapPin,
  Plus,
  Minus,
  UtensilsCrossed,
  ShieldCheck,
  QrCode,
  ArrowLeft,
  ArrowRight,
  ShoppingBag,
  Smartphone,
  Wallet,
  Building2,
  Upload,
  Loader2,
  PauseCircle,
  AlertTriangle,
} from 'lucide-react';
import { MENU_CATEGORIES, MENU_ITEMS, RESTAURANT_INFO } from '../data/menuData';
import { formatPeso } from '../utils/hours';
import { useSectionReveal } from '../hooks/useSectionReveal';
import { uploadPaymentReceipt } from '@/services/storeControlService';
import {
  ONLINE_PAYMENT_METHODS,
  getPaymentMethodConfig,
  getPaymentMethodLabel,
  normalizePhMobile,
} from '@/services/orderService';
import {
  calculateReservationDownpayment,
  createReservation,
  findReservationByCodeOrPhone,
  formatReservationDate,
  getBookingCodeFromUrl,
  getReservationById,
  getReservationStatusDisplay,
  getSavedCustomerReservationId,
  saveCustomerReservationId,
  subscribeToReservationUpdates,
} from '@/services/reservationService';
import { trackEvent } from '@/services/analyticsService';

const SOLIHIYA_GOLD_BG =
  "url(\"data:image/svg+xml,%3Csvg width='52' height='52' viewBox='0 0 52 52' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' stroke='%23DFB96F' stroke-width='0.8'%3E%3Cpath d='M0 26H52M26 0V52M0 0L52 52M52 0L0 52' opacity='0.35'/%3E%3Crect x='13' y='13' width='26' height='26' rx='3'/%3E%3C/g%3E%3C/svg%3E\")";

const PAYMENT_ICONS = {
  GCash: Smartphone,
  Maya: Wallet,
  QRPh: QrCode,
  Bank: Building2,
};

export function VisitAndReserveSection({ openStatus, trayItems = [], storeControls = null }) {
  const soldOutSet = useMemo(
    () => new Set(storeControls?.soldOutDishIds || []),
    [storeControls?.soldOutDishIds],
  );
  const reservationsPaused = Boolean(storeControls?.reservationsPaused);
  const [infoRef, infoRevealed] = useSectionReveal(0.06);
  const [bookRef, bookRevealed] = useSectionReveal(0.06);
  const todayIso = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, []);

  const [bookingStep, setBookingStep] = useState(1);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [date, setDate] = useState(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  });
  const [timeSlot, setTimeSlot] = useState('Lunch (12:00 PM)');
  const [partySize, setPartySize] = useState('1–2 Guests');
  const [occasion, setOccasion] = useState('General Dining');
  const [notes, setNotes] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const formStartedAtRef = useRef(Date.now());

  // Pre-order menu selection (basis for 50% downpayment)
  const [preorderCategory, setPreorderCategory] = useState('bestsellers');
  const [preorderSearch, setPreorderSearch] = useState('');
  const [preorderSelections, setPreorderSelections] = useState({});

  // Step 3: 50% Downpayment online transfer, Ref # & optional receipt screenshot
  const [paymentMethod, setPaymentMethod] = useState('GCash');
  const [paymentRef, setPaymentRef] = useState('');
  const [receiptPath, setReceiptPath] = useState('');
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState('');
  const [receiptUploading, setReceiptUploading] = useState(false);
  const [receiptError, setReceiptError] = useState('');
  const [paymentQrDataUrl, setPaymentQrDataUrl] = useState('');
  const [copiedAccount, setCopiedAccount] = useState(false);

  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [activeReservation, setActiveReservation] = useState(null);
  const [lookupOpen, setLookupOpen] = useState(false);
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupError, setLookupError] = useState('');
  const [copied, setCopied] = useState(false);

  const preorderList = useMemo(
    () => Object.values(preorderSelections).filter((it) => it && it.qty > 0),
    [preorderSelections],
  );

  const soldOutPreorderItems = useMemo(
    () => preorderList.filter((it) => soldOutSet.has(it.dishId)),
    [preorderList, soldOutSet],
  );
  const hasSoldOutPreorder = soldOutPreorderItems.length > 0;

  const preorderItemCount = useMemo(
    () => preorderList.reduce((sum, it) => sum + it.qty, 0),
    [preorderList],
  );

  const { preorderTotal, downpaymentAmount, remainingBalance } = useMemo(
    () => calculateReservationDownpayment(preorderList),
    [preorderList],
  );

  const activePayment = useMemo(
    () => getPaymentMethodConfig(paymentMethod),
    [paymentMethod],
  );

  const filteredMenuDishes = useMemo(() => {
    const q = preorderSearch.trim().toLowerCase();
    if (q) {
      return MENU_ITEMS.filter(
        (d) =>
          d.name.toLowerCase().includes(q) ||
          (d.shortDesc || '').toLowerCase().includes(q),
      );
    }
    if (preorderCategory === 'bestsellers') {
      return MENU_ITEMS.filter((d) => d.tags?.includes('bestseller'));
    }
    return MENU_ITEMS.filter((d) => d.category === preorderCategory);
  }, [preorderCategory, preorderSearch]);

  const adjustPreorderDish = (dish, delta) => {
    setFormError('');
    if (delta > 0 && soldOutSet.has(dish.id)) {
      setFormError(`Sorry, ${dish.name} is currently sold out today.`);
      return;
    }
    setPreorderSelections((prev) => {
      const current = prev[dish.id];
      const nextQty = Math.min(15, Math.max(0, (current?.qty || 0) + delta));
      if (nextQty <= 0) {
        const copy = { ...prev };
        delete copy[dish.id];
        return copy;
      }
      return {
        ...prev,
        [dish.id]: {
          dishId: dish.id,
          name: dish.name,
          qty: nextQty,
          price: dish.price,
          image: dish.image,
        },
      };
    });
  };

  const handleImportFromTray = () => {
    if (!Array.isArray(trayItems) || trayItems.length === 0) return;
    setFormError('');
    setPreorderSelections((prev) => {
      const next = { ...prev };
      for (const entry of trayItems) {
        if (!entry?.dish?.id || !entry.quantity) continue;
        if (soldOutSet.has(entry.dish.id)) continue;
        const metaParts = [];
        if (entry.variantLabel && entry.variantLabel !== 'Standard') {
          metaParts.push(entry.variantLabel);
        }
        if (entry.addons?.length > 0) {
          metaParts.push(`+ ${entry.addons.map((a) => a.label).join(', ')}`);
        }
        const key = entry.key || entry.dish.id;
        next[key] = {
          dishId: entry.dish.id,
          name: entry.dish.name,
          qty: Math.min(15, entry.quantity),
          price: entry.unitPrice || entry.dish.price,
          variantLabel: entry.variantLabel,
          addonIds: (entry.addons || []).map((a) => a.id),
          meta: metaParts.length > 0 ? metaParts.join(' · ') : undefined,
          image: entry.dish.image,
        };
      }
      return next;
    });
  };

  // Generate crisp scannable merchant QR code encoded with exact 50% downpayment amount
  useEffect(() => {
    if (bookingStep !== 3 || downpaymentAmount <= 0) return undefined;
    let alive = true;
    const qrPayload = [
      'PIYO-RESERVATION-DP50',
      `METHOD:${activePayment.id.toUpperCase()}`,
      `MERCHANT:${activePayment.accountName}`,
      `ACCT:${activePayment.accountNumber.replace(/\s+/g, '')}`,
      `AMOUNT:PHP${downpaymentAmount}`,
      `TOTAL:PHP${preorderTotal}`,
      'BRANCH:TAGAYTAY-KM64',
    ].join('|');

    QRCode.toDataURL(qrPayload, {
      width: 220,
      margin: 1,
      color: { dark: '#08130B', light: '#FFFFFF' },
    })
      .then((url) => {
        if (alive) setPaymentQrDataUrl(url);
      })
      .catch(() => {
        if (alive) setPaymentQrDataUrl('');
      });

    return () => {
      alive = false;
    };
  }, [bookingStep, downpaymentAmount, preorderTotal, activePayment]);

  // Restore & live-sync customer's active table reservation (supports ?booking=RES-xxxx deep-link + local saved booking)
  useEffect(() => {
    let mounted = true;
    const syncSaved = async () => {
      const urlCode = getBookingCodeFromUrl();
      if (urlCode) {
        const matched = await findReservationByCodeOrPhone(urlCode);
        if (mounted && matched) {
          saveCustomerReservationId(matched.id);
          setActiveReservation(matched);
          return;
        }
      }
      const savedId = getSavedCustomerReservationId();
      if (!savedId) return;
      const found = await getReservationById(savedId);
      if (!mounted) return;
      if (found && found.status !== 'completed') {
        setActiveReservation(found);
      }
    };
    void syncSaved();
    return subscribeToReservationUpdates(() => {
      void syncSaved();
    }, 3000);
  }, []);

  const handleLookupReservation = async (e) => {
    e.preventDefault();
    setLookupError('');
    const found = await findReservationByCodeOrPhone(lookupQuery);
    if (!found) {
      setLookupError('No booking found for that code or mobile number.');
      return;
    }
    saveCustomerReservationId(found.id);
    setActiveReservation(found);
    setLookupOpen(false);
    setLookupQuery('');
  };

  const buildBookingText = (res) => {
    const rName = res?.guestName || name.trim() || 'Guest';
    const rPhone = res?.phone || phone.trim();
    const rEmail = res?.email || email.trim();
    const rDate = res?.visitDate ? formatReservationDate(res.visitDate) : date || 'Upcoming visit';
    const rTime = res?.timeSlot || timeSlot;
    const rParty = res?.partySize || partySize;
    const rOccasion = res?.occasion || occasion;
    const rNotes = res?.notes ?? notes.trim();
    const rItems = res?.preorderItems || preorderList;
    const rTotal = res?.preorderTotal ?? preorderTotal;
    const rDp = res?.downpaymentAmount ?? downpaymentAmount;
    const rBal = res?.remainingBalance ?? remainingBalance;
    const rMethod = res?.paymentMethod || paymentMethod;
    const rRef = res?.paymentRef || paymentRef;
    const lines = [
      `PIYO Grill & Restaurant — Table Reservation${res?.bookingCode ? ` (${res.bookingCode})` : ''}`,
      `Guest Name: ${rName}`,
      rPhone ? `Mobile: ${rPhone}` : null,
      rEmail ? `Email: ${rEmail}` : null,
      `Date: ${rDate}`,
      `Time: ${rTime}`,
      `Party Size: ${rParty}`,
      `Occasion: ${rOccasion}`,
      rItems?.length > 0
        ? `Pre-Order: ${rItems.map((it) => `${it.qty}x ${it.name}`).join(', ')} (${formatPeso(rTotal)})`
        : null,
      rDp > 0
        ? `50% Downpayment: ${formatPeso(rDp)} via ${getPaymentMethodLabel(rMethod)}${rRef ? ` (Ref #${rRef})` : ''}`
        : null,
      rBal > 0 ? `Remaining 50% Balance at Table: ${formatPeso(rBal)}` : null,
      rNotes ? `Special Request: ${rNotes}` : null,
    ].filter(Boolean);
    return lines.join('\n');
  };

  const handleProceedToPreorder = (e) => {
    e.preventDefault();
    setFormError('');
    if (!name.trim() || name.trim().length < 2) {
      setFormError('Please enter your full name.');
      return;
    }
    if (!normalizePhMobile(phone)) {
      setFormError(
        'Please enter a valid 11-digit Philippine mobile number (09XX XXX XXXX) for booking updates.',
      );
      return;
    }
    if (!date) {
      setFormError('Please select your date of visit.');
      return;
    }
    setBookingStep(2);
  };

  const handleProceedToDownpayment = (e) => {
    e.preventDefault();
    setFormError('');
    if (preorderList.length === 0) {
      setFormError(
        'Please select at least 1 PIYO dish to pre-order — a 50% downpayment is required to reserve your table.',
      );
      return;
    }
    if (hasSoldOutPreorder) {
      setFormError(
        `Please remove sold-out dish(es) before continuing: ${soldOutPreorderItems
          .map((i) => i.name)
          .join(', ')}.`,
      );
      return;
    }
    setBookingStep(3);
  };

  const handleReceiptFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setReceiptError('');
    setReceiptUploading(true);
    try {
      const uploaded = await uploadPaymentReceipt(file, 'reservation');
      setReceiptPath(uploaded.receiptPath);
      setReceiptPreviewUrl(uploaded.previewUrl);
    } catch (err) {
      setReceiptError(
        err instanceof Error ? err.message : 'Could not upload receipt screenshot.',
      );
    } finally {
      setReceiptUploading(false);
    }
  };

  const handleSubmitReservation = async (e) => {
    e.preventDefault();
    setFormError('');

    if (reservationsPaused) {
      setFormError(
        storeControls?.reservationsPauseMessage ||
          'Table reservations are temporarily paused during peak service.',
      );
      return;
    }

    if (preorderList.length === 0) {
      setBookingStep(2);
      setFormError('Please select at least 1 PIYO dish to pre-order.');
      return;
    }

    if (hasSoldOutPreorder) {
      setBookingStep(2);
      setFormError(
        `Sorry, ${soldOutPreorderItems.map((i) => i.name).join(', ')} just sold out today. Please remove or swap before submitting.`,
      );
      return;
    }

    if (receiptUploading) return;

    const cleanedRef = paymentRef.trim().toUpperCase().replace(/\s+/g, ' ');
    const refAlnumLen = cleanedRef.replace(/[^A-Z0-9]/g, '').length;
    if (refAlnumLen < 6) {
      setFormError(
        `Please enter your ${activePayment.label} 50% downpayment Reference # (at least 6 characters) to submit your reservation.`,
      );
      return;
    }

    try {
      setSubmitting(true);
      const created = await createReservation({
        guestName: name,
        phone,
        email,
        visitDate: date,
        timeSlot,
        partySize,
        occasion,
        notes,
        preorderItems: preorderList.map((it) => ({
          dishId: it.dishId,
          name: it.name,
          qty: it.qty,
          price: it.price,
          variantLabel: it.variantLabel,
          addonIds: it.addonIds,
          meta: it.meta,
        })),
        paymentMethod,
        paymentProvider: 'manual_ref',
        paymentRef: cleanedRef,
        paymentReceiptPath: receiptPath || undefined,
        websiteUrl,
        formFillMs: Date.now() - formStartedAtRef.current,
      });
      setActiveReservation(created);
      trackEvent('reserve_table', {
        currency: 'PHP',
        value: created.preorderTotal || 0,
        downpayment: created.downpaymentAmount || 0,
        party_size: partySize,
        occasion,
      });
      setLookupOpen(false);
      setBookingStep(1);
      setPaymentRef('');
      setReceiptPath('');
      setReceiptPreviewUrl('');
      setReceiptError('');
      setPreorderSelections({});
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Could not submit reservation right now. Please try again or call 0939 637 4163.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyAccount = async () => {
    const numberToCopy = activePayment.accountNumber.replace(/\s+/g, '');
    try {
      await navigator.clipboard.writeText(numberToCopy);
      setCopiedAccount(true);
      setTimeout(() => setCopiedAccount(false), 2000);
    } catch {
      setCopiedAccount(false);
    }
  };

  const handleCopyBooking = async (res) => {
    try {
      await navigator.clipboard.writeText(buildBookingText(res));
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(false);
    }
  };

  const smsHref = `sms:${RESTAURANT_INFO.mobileTel}?body=${encodeURIComponent(
    buildBookingText(activeReservation),
  )}`;

  return (
    <section
      id="visit"
      className="piyo-visit-section relative overflow-x-clip border-t border-[#DFB96F]/15 bg-[#08130B]/58 py-0 text-[#FAF6EC] lg:flex lg:min-h-[var(--page-stage-h,var(--stage-h))] lg:items-center lg:py-8 xl:py-14"
    >
      {/* Expanding Champagne-Gold Page Transition Seam */}
      <div aria-hidden="true" data-page-seam className="piyo-page-seam" />

      {/* Subtle Ambient Warm Gold & Deep Emerald Radial Atmosphere */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 46% 52% at 18% 22%, rgba(223,185,111,0.08) 0%, transparent 68%), radial-gradient(ellipse 52% 58% at 84% 78%, rgba(19,35,22,0.34) 0%, transparent 72%)',
        }}
      />

      <div data-page-stage="visit" className="relative z-10 mx-auto w-full max-w-7xl px-4 sm:px-8 xl:px-14 2xl:px-8">
        <div className="grid items-stretch gap-0 lg:grid-cols-12 lg:items-center lg:gap-10 xl:gap-12">
          {/* Left Column (Desktop) / Second Own Full-Screen Page (Mobile): Unified Premier Location, Hours, Directions & Direct Contacts */}
          <div
            ref={infoRef}
            id="visit-info"
            className="order-2 flex min-h-[var(--page-stage-h,var(--stage-h))] flex-col justify-center py-5 sm:py-8 lg:order-1 lg:col-span-5 lg:min-h-0 lg:py-0"
          >
            <div className="piyo-visit-stack flex flex-col gap-4 sm:gap-5">
              {/* Top Heading Block */}
              <div
                data-revealed={infoRevealed ? 'true' : 'false'}
                style={{ transitionDelay: '0ms' }}
                className="piyo-reveal"
              >
                <span className="inline-flex items-center gap-2 rounded-full border border-[#DFB96F]/30 bg-[#0B190F]/90 px-3 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.2em] text-[#DFB96F] sm:px-3.5 sm:py-1 sm:text-[10px] sm:tracking-[0.22em]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#DFB96F]" aria-hidden="true" />
                  Premier Location · Km. 64
                </span>

                <h2 className="piyo-visit-title mt-2.5 font-serif text-[2rem] font-semibold uppercase leading-[1.0] tracking-tight text-[#FAF6EC] sm:mt-3.5 sm:text-[2.65rem]">
                  PIYO
                  <span className="block text-[#DFB96F]">Tagaytay</span>
                </h2>

                <p className="piyo-visit-subtitle mt-2 max-w-[40ch] text-xs leading-relaxed text-[#B7C9BE] sm:mt-3 sm:text-[13.5px]">
                  Elevated dining along the Tagaytay–Nasugbu Highway. Experience
                  misty mornings and cozy evening Cansi in a space designed for
                  warm hospitality.
                </p>
              </div>

              {/* Unified Dark-Forest Concierge Card: Operating Hours + Find Our Space */}
              <div
                data-revealed={infoRevealed ? 'true' : 'false'}
                style={{ transitionDelay: '90ms' }}
                className="piyo-visit-concierge piyo-reveal-scale relative overflow-hidden rounded-3xl border border-[#DFB96F]/24 bg-gradient-to-b from-[#112013]/95 via-[#0B190F]/95 to-[#0A170E]/95 p-4.5 shadow-[0_22px_50px_-20px_rgba(0,0,0,0.68)] sm:p-5.5"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-[#DFB96F]/55 to-transparent"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute right-0 top-0 h-32 w-36 opacity-[0.1]"
                  style={{
                    backgroundImage: SOLIHIYA_GOLD_BG,
                    backgroundSize: '42px 42px',
                    WebkitMaskImage:
                      'radial-gradient(ellipse 85% 85% at 100% 0%, black 0%, transparent 74%)',
                    maskImage:
                      'radial-gradient(ellipse 85% 85% at 100% 0%, black 0%, transparent 74%)',
                  }}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute right-3 top-3 h-3 w-3 rounded-tr-md border-r border-t border-[#DFB96F]/28"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-3 left-3 h-3 w-3 rounded-bl-md border-b border-l border-[#DFB96F]/20"
                />

                {/* Operating Hours Block */}
                <div className="relative">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.22em] text-[#DFB96F]">
                      <Clock className="h-3.5 w-3.5 text-[#DFB96F]/85" aria-hidden="true" />
                      <span>Operating Hours</span>
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] ${
                        openStatus.isOpen
                          ? 'border-emerald-400/30 bg-emerald-500/12 text-emerald-300'
                          : 'border-rose-400/30 bg-rose-500/12 text-rose-300'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          openStatus.isOpen ? 'bg-emerald-400' : 'bg-rose-400'
                        }`}
                      />
                      {openStatus.isOpen ? 'Open Now' : 'Closed Now'}
                    </span>
                  </div>

                  <div className="mt-2.5 divide-y divide-[#FAF6EC]/8">
                    {RESTAURANT_INFO.hours.map((slot, idx) => {
                      const isTodayBlock =
                        (idx === 1 && openStatus.isWeekendBlock) ||
                        (idx === 0 && !openStatus.isWeekendBlock);
                      return (
                        <div
                          key={slot.days}
                          className="piyo-visit-hour-row flex items-center justify-between gap-2 py-2 text-xs sm:text-[13px]"
                        >
                          <span
                            className={`inline-flex items-center gap-2 ${
                              isTodayBlock
                                ? 'font-semibold text-[#FAF6EC]'
                                : 'text-[#9EB3A6]'
                            }`}
                          >
                            <span>{slot.days}</span>
                            {isTodayBlock && (
                              <span className="rounded bg-[#DFB96F]/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.14em] text-[#DFB96F] ring-1 ring-[#DFB96F]/25">
                                Today
                              </span>
                            )}
                          </span>
                          <span className="font-semibold tabular-nums text-[#F5EFE2]">
                            {slot.time}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div
                  aria-hidden="true"
                  className="piyo-visit-divider my-3.5 h-px w-full bg-gradient-to-r from-[#DFB96F]/30 via-[#FAF6EC]/12 to-transparent"
                />

                {/* Find Our Space & Navigation Actions Block */}
                <div className="relative">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.22em] text-[#DFB96F]">
                      <MapPin className="h-3.5 w-3.5 text-[#DFB96F]/85" aria-hidden="true" />
                      <span>Find Our Space</span>
                    </h3>
                    <span className="rounded-full border border-[#DFB96F]/25 bg-[#061009]/80 px-2.5 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#DFB96F]">
                      Tagaytay Ridge
                    </span>
                  </div>

                  <p className="mt-2 text-xs leading-relaxed text-[#D2DFD6] sm:text-[13px]">
                    {RESTAURANT_INFO.address}
                  </p>

                  <div className="piyo-visit-dir-row mt-3.5 grid grid-cols-2 gap-2.5">
                    <a
                      href={RESTAURANT_INFO.googleMapsUrl}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => trackEvent('click_directions', { provider: 'google_maps' })}
                      className="piyo-visit-dir-btn inline-flex h-[40px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-gradient-to-r from-[#E8C983] via-[#DFB96F] to-[#C89B49] px-3 text-[11px] font-bold uppercase tracking-[0.1em] text-[#08130B] shadow-[0_10px_24px_-8px_rgba(223,185,111,0.45)] transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAF6EC] sm:h-[42px] sm:gap-2 sm:rounded-xl sm:px-4 sm:text-[11px] sm:tracking-[0.14em]"
                    >
                      <Navigation className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Google Maps</span>
                    </a>
                    <a
                      href={RESTAURANT_INFO.wazeUrl}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => trackEvent('click_directions', { provider: 'waze' })}
                      className="piyo-visit-dir-btn inline-flex h-[40px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[#FAF6EC]/16 bg-[#061009] px-3 text-[11px] font-bold uppercase tracking-[0.1em] text-[#F5EFE2] transition hover:border-[#DFB96F]/55 hover:bg-[#112013] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB96F] sm:h-[42px] sm:gap-2 sm:rounded-xl sm:px-4 sm:text-[11px] sm:tracking-[0.14em]"
                    >
                      <Compass className="h-3.5 w-3.5 shrink-0 text-[#DFB96F]" aria-hidden="true" />
                      <span>Waze</span>
                    </a>
                  </div>
                </div>
              </div>

              {/* Direct Phone Tiles */}
              <div
                data-revealed={infoRevealed ? 'true' : 'false'}
                style={{ transitionDelay: '180ms' }}
                className="piyo-reveal grid grid-cols-2 gap-2.5 sm:gap-3"
              >
                <a
                  href={`tel:${RESTAURANT_INFO.mobileTel}`}
                  onClick={() => trackEvent('click_call', { line: 'mobile' })}
                  className="piyo-visit-phone group relative flex items-center justify-between gap-1.5 overflow-hidden rounded-2xl border border-[#DFB96F]/20 bg-gradient-to-b from-[#112013]/95 to-[#0A170E]/95 px-3.5 py-3 transition hover:border-[#DFB96F]/50 hover:bg-[#112013] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB96F] sm:gap-2 sm:px-4 sm:py-3.5"
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-[#DFB96F]/35 to-transparent"
                  />
                  <div className="min-w-0">
                    <span className="block text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#8DA496] sm:text-[10px] sm:tracking-[0.2em]">
                      Inquiries
                    </span>
                    <span className="mt-1 block whitespace-nowrap text-[12px] font-bold tabular-nums text-[#FAF6EC] transition-colors group-hover:text-[#DFB96F] sm:text-sm">
                      {RESTAURANT_INFO.mobile}
                    </span>
                  </div>
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#DFB96F]/25 bg-[#DFB96F]/10 text-[#DFB96F] transition group-hover:bg-[#DFB96F]/20 sm:h-8 sm:w-8">
                    <Phone className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                  </span>
                </a>

                <a
                  href={`tel:${RESTAURANT_INFO.landlineTel}`}
                  onClick={() => trackEvent('click_call', { line: 'landline' })}
                  className="piyo-visit-phone group relative flex items-center justify-between gap-1.5 overflow-hidden rounded-2xl border border-[#DFB96F]/20 bg-gradient-to-b from-[#112013]/95 to-[#0A170E]/95 px-3.5 py-3 transition hover:border-[#DFB96F]/50 hover:bg-[#112013] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB96F] sm:gap-2 sm:px-4 sm:py-3.5"
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-[#DFB96F]/35 to-transparent"
                  />
                  <div className="min-w-0">
                    <span className="block text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#8DA496] sm:text-[10px] sm:tracking-[0.2em]">
                      Landline
                    </span>
                    <span className="mt-1 block whitespace-nowrap text-[12px] font-bold tabular-nums text-[#FAF6EC] transition-colors group-hover:text-[#DFB96F] sm:text-sm">
                      {RESTAURANT_INFO.landline}
                    </span>
                  </div>
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#DFB96F]/25 bg-[#DFB96F]/10 text-[#DFB96F] transition group-hover:bg-[#DFB96F]/20 sm:h-8 sm:w-8">
                    <Phone className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                  </span>
                </a>
              </div>
            </div>
          </div>

          {/* Right Column (Desktop) / First Dedicated Single-Screen Page (Mobile): Luxury Dark Forest Green "Book a Table" with 50% Pre-Order Downpayment */}
          <div
            ref={bookRef}
            id="book-table"
            className="order-1 flex min-h-[var(--page-stage-h,var(--stage-h))] flex-col justify-center py-3 sm:py-5 lg:order-2 lg:col-span-7 lg:min-h-0 lg:py-0"
          >
            <div
              data-revealed={bookRevealed ? 'true' : 'false'}
              style={{ transitionDelay: '70ms' }}
              className="piyo-book-card piyo-reveal-scale relative flex flex-col justify-between overflow-hidden rounded-3xl border border-[#DFB96F]/24 bg-gradient-to-b from-[#112013]/95 via-[#0B190F]/95 to-[#0A170E]/95 p-4 shadow-[0_28px_72px_-24px_rgba(0,0,0,0.72)] sm:p-6.5 lg:h-full lg:p-7"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-[#DFB96F]/55 to-transparent"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute right-0 top-0 h-44 w-48 opacity-[0.11] sm:h-52 sm:w-56"
                style={{
                  backgroundImage: SOLIHIYA_GOLD_BG,
                  backgroundSize: '48px 48px',
                  WebkitMaskImage:
                    'radial-gradient(ellipse 85% 85% at 100% 0%, black 0%, transparent 74%)',
                  maskImage:
                    'radial-gradient(ellipse 85% 85% at 100% 0%, black 0%, transparent 74%)',
                }}
              />
              <svg
                aria-hidden="true"
                viewBox="0 0 120 120"
                fill="none"
                className="pointer-events-none absolute right-2 top-2 h-20 w-20 text-[#DFB96F]/22 sm:right-3 sm:top-3 sm:h-24 sm:w-24"
              >
                <path
                  d="M28 92C48 68 72 44 102 18"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
                <path
                  d="M52 68C46 52 54 36 68 26M68 52C66 38 76 26 90 19M60 60C76 64 90 56 102 44"
                  stroke="currentColor"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />
              </svg>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-3 left-3 h-3 w-3 rounded-bl-md border-b border-l border-[#DFB96F]/20 sm:bottom-3.5 sm:left-3.5 sm:h-3.5 sm:w-3.5"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-3 right-3 h-3 w-3 rounded-br-md border-b border-r border-[#DFB96F]/20 sm:bottom-3.5 sm:right-3.5 sm:h-3.5 sm:w-3.5"
              />

              <div className="relative">
                {/* Top Header Row — Check Status pinned neatly top-right (never wraps below subtitle) */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <h3 className="piyo-book-title font-serif text-[1.6rem] font-semibold leading-tight tracking-tight text-[#FAF6EC] sm:text-[2rem]">
                      Book a Table
                    </h3>
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#DFB96F]/35 bg-[#DFB96F]/12 px-2.5 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#DFB96F]">
                      <ShieldCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>50% Deposit</span>
                    </span>
                  </div>

                  {!activeReservation && (
                    <button
                      type="button"
                      onClick={() => {
                        setLookupOpen((v) => !v);
                        setLookupError('');
                      }}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#DFB96F]/30 bg-[#061009]/85 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#DFB96F] transition hover:border-[#DFB96F]/60 hover:bg-[#0D1C11]"
                    >
                      <Search className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>{lookupOpen ? 'Back to Form' : 'Check Status'}</span>
                    </button>
                  )}
                </div>

                <p className="piyo-book-sub mt-1.5 text-[11.5px] leading-relaxed text-[#A3B8AC] sm:text-[13px]">
                  Reserve your Tagaytay table in 3 quick steps —{' '}
                  <strong className="text-[#FAF6EC]">50% pre-order deposit</strong> is fully deducted
                  from your final dine-in bill.
                </p>

                {/* Clean Single-Row 3-Step Guided Progress Bar */}
                {!lookupOpen && !activeReservation && !reservationsPaused && (
                  <div className="piyo-book-steps mt-2.5 flex items-center gap-1 sm:mt-3 sm:gap-2">
                    {[
                      { step: 1, shortLabel: '1. Details', label: '1. Details' },
                      { step: 2, shortLabel: '2. Pre-Order', label: '2. Pre-Order' },
                      { step: 3, shortLabel: '3. Deposit', label: '3. 50% Deposit' },
                    ].map((item, idx) => {
                      const isCurrent = bookingStep === item.step;
                      const isCompleted = bookingStep > item.step;
                      return (
                        <React.Fragment key={item.step}>
                          {idx > 0 && (
                            <span
                              className={`h-px w-2 shrink-0 sm:w-4 ${
                                bookingStep >= item.step ? 'bg-[#DFB96F]/60' : 'bg-white/12'
                              }`}
                              aria-hidden="true"
                            />
                          )}
                          <button
                            type="button"
                            disabled={item.step > bookingStep}
                            onClick={() => {
                              if (item.step < bookingStep) {
                                setBookingStep(item.step);
                                setFormError('');
                              }
                            }}
                            className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-1 text-[9.5px] font-bold uppercase tracking-[0.1em] transition sm:px-3 sm:text-[10px] sm:tracking-[0.13em] ${
                              isCurrent
                                ? 'bg-[#DFB96F] text-[#08130B]'
                                : isCompleted
                                ? 'border border-[#DFB96F]/40 bg-[#DFB96F]/12 text-[#DFB96F] hover:bg-[#DFB96F]/20'
                                : 'cursor-default border border-white/10 bg-[#061009]/60 text-[#7C9386]'
                            }`}
                          >
                            {isCompleted && <Check className="h-2.5 w-2.5 shrink-0" />}
                            <span className="sm:hidden">{item.shortLabel}</span>
                            <span className="hidden sm:inline">{item.label}</span>
                          </button>
                        </React.Fragment>
                      );
                    })}
                  </div>
                )}

                <div
                  className="piyo-book-divider my-2.5 h-px w-full bg-[#FAF6EC]/10 sm:my-4"
                  aria-hidden="true"
                />

                {lookupOpen && !activeReservation ? (
                  <form onSubmit={handleLookupReservation} className="space-y-3.5 py-2">
                    <div className="rounded-2xl border border-[#DFB96F]/25 bg-[#061009]/90 p-4 sm:p-5">
                      <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#DFB96F]">
                        Check Existing Table Reservation
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#B7C9BE]">
                        Closed the page earlier? Enter your booking reference (e.g.{' '}
                        <strong className="font-mono text-[#FAF6EC]">RES-0101</strong>) or mobile number to view your 50% downpayment status &amp; table assignment.
                      </p>

                      <div className="mt-3.5 flex flex-col gap-2 sm:flex-row">
                        <input
                          type="text"
                          value={lookupQuery}
                          onChange={(e) => {
                            setLookupQuery(e.target.value);
                            if (lookupError) setLookupError('');
                          }}
                          placeholder="RES-0101 or 09XX XXX XXXX"
                          className="min-h-[42px] flex-1 rounded-xl border border-[#FAF6EC]/15 bg-[#0B190F] px-3.5 py-2 text-xs text-[#FAF6EC] placeholder-[#6B8275] focus:border-[#DFB96F]/65 focus:outline-none sm:text-sm"
                        />
                        <button
                          type="submit"
                          className="inline-flex h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#E8C983] via-[#DFB96F] to-[#C89B49] px-5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#08130B] transition hover:brightness-105"
                        >
                          <Search className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Find Booking</span>
                        </button>
                      </div>

                      {lookupError && (
                        <p className="mt-2.5 text-xs font-medium text-rose-300">
                          {lookupError}
                        </p>
                      )}
                    </div>
                  </form>
                ) : activeReservation ? (() => {
                  const statusMeta = getReservationStatusDisplay(activeReservation.status);
                  const isPaid = activeReservation.paymentStatus === 'paid';
                  const hasPreorder =
                    Array.isArray(activeReservation.preorderItems) &&
                    activeReservation.preorderItems.length > 0;
                  return (
                    <div className="space-y-4">
                      <div className="rounded-2xl border border-[#DFB96F]/30 bg-[#061009]/90 p-4 sm:p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#DFB96F]">
                              Live Reservation Pass
                            </p>
                            <p className="mt-0.5 font-mono text-xl font-bold text-[#FAF6EC]">
                              #{activeReservation.bookingCode}
                            </p>
                          </div>
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10.5px] font-bold uppercase tracking-[0.14em] ${statusMeta.badgeClass}`}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{statusMeta.label}</span>
                          </span>
                        </div>

                        <p className="mt-2.5 text-xs leading-relaxed text-[#C2D2C8]">
                          {statusMeta.customerMessage}
                        </p>

                        {(activeReservation.status === 'pending_payment' ||
                          activeReservation.status === 'pending') && (
                          <div className="mt-3 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-[#E9DFC9]">
                            <strong className="text-amber-300">Payment-First Verification:</strong>{' '}
                            Your table is locked in automatically once our Tagaytay cashier confirms receipt of your{' '}
                            <strong className="text-[#FAF6EC]">
                              {formatPeso(activeReservation.downpaymentAmount || 0)}
                            </strong>{' '}
                            50% downpayment. Safe to close this page — we&apos;ll notify{' '}
                            <strong className="font-mono text-[#FAF6EC]">
                              {activeReservation.phone}
                            </strong>
                            .
                          </div>
                        )}

                        {activeReservation.assignedTable && (
                          <div className="mt-3 inline-flex items-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/12 px-3 py-1.5 text-xs font-semibold text-emerald-200">
                            <Sparkles className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                            <span>
                              Assigned Table: <strong>{activeReservation.assignedTable}</strong>
                            </span>
                          </div>
                        )}

                        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[#FAF6EC]/10 pt-3.5 text-xs">
                          <div>
                            <span className="block text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#8DA496]">
                              Guest
                            </span>
                            <span className="mt-0.5 block font-semibold text-[#FAF6EC]">
                              {activeReservation.guestName}
                            </span>
                            <span className="block font-mono text-[11px] text-[#DFB96F]">
                              {activeReservation.phone}
                            </span>
                            {activeReservation.email && (
                              <span className="block truncate text-[10.5px] text-[#9BB0A3]">
                                {activeReservation.email}
                              </span>
                            )}
                          </div>
                          <div>
                            <span className="block text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#8DA496]">
                              Date &amp; Time
                            </span>
                            <span className="mt-0.5 block font-semibold text-[#FAF6EC]">
                              {formatReservationDate(activeReservation.visitDate)}
                            </span>
                            <span className="text-[11px] text-[#B7C9BE]">
                              {activeReservation.timeSlot}
                            </span>
                          </div>
                          <div>
                            <span className="block text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#8DA496]">
                              Party Size
                            </span>
                            <span className="mt-0.5 block font-semibold text-[#FAF6EC]">
                              {activeReservation.partySize}
                            </span>
                          </div>
                          <div>
                            <span className="block text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#8DA496]">
                              Occasion
                            </span>
                            <span className="mt-0.5 block font-semibold text-[#FAF6EC]">
                              {activeReservation.occasion}
                            </span>
                          </div>
                        </div>

                        {/* Pre-Ordered Dishes & 50% Downpayment Breakdown */}
                        {(hasPreorder || activeReservation.downpaymentAmount > 0) && (
                          <div className="mt-3.5 space-y-2 rounded-2xl border border-[#DFB96F]/25 bg-[#0B190F]/95 p-3 text-xs">
                            {hasPreorder && (
                              <div className="space-y-1 border-b border-[#FAF6EC]/10 pb-2">
                                <span className="block text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#DFB96F]">
                                  Pre-Ordered Dishes
                                </span>
                                {activeReservation.preorderItems.map((it, idx) => (
                                  <div
                                    key={`${it.name}-${idx}`}
                                    className="flex items-center justify-between gap-2 text-[11.5px]"
                                  >
                                    <span className="truncate text-[#E5EFE8]">
                                      <strong className="text-[#DFB96F]">{it.qty}×</strong>{' '}
                                      {it.name}
                                    </span>
                                    <span className="shrink-0 font-mono text-[#B7C9BE]">
                                      {formatPeso(it.qty * it.price)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}

                            <div className="grid grid-cols-3 gap-2 pt-0.5 text-center">
                              <div className="rounded-xl border border-white/8 bg-[#061009] px-2 py-1.5">
                                <span className="block text-[9px] font-bold uppercase tracking-wider text-[#8DA496]">
                                  Pre-Order
                                </span>
                                <span className="font-mono text-xs font-bold text-[#FAF6EC]">
                                  {formatPeso(activeReservation.preorderTotal || 0)}
                                </span>
                              </div>
                              <div
                                className={`rounded-xl border px-2 py-1.5 ${
                                  isPaid
                                    ? 'border-emerald-400/35 bg-emerald-500/12'
                                    : 'border-amber-400/35 bg-amber-500/12'
                                }`}
                              >
                                <span
                                  className={`block text-[9px] font-bold uppercase tracking-wider ${
                                    isPaid ? 'text-emerald-300' : 'text-amber-300'
                                  }`}
                                >
                                  {isPaid ? '50% Paid ✓' : '50% Verifying'}
                                </span>
                                <span className="font-mono text-xs font-extrabold text-[#FAF6EC]">
                                  {formatPeso(activeReservation.downpaymentAmount || 0)}
                                </span>
                              </div>
                              <div className="rounded-xl border border-white/8 bg-[#061009] px-2 py-1.5">
                                <span className="block text-[9px] font-bold uppercase tracking-wider text-[#8DA496]">
                                  Balance (50%)
                                </span>
                                <span className="font-mono text-xs font-bold text-[#DFB96F]">
                                  {formatPeso(activeReservation.remainingBalance || 0)}
                                </span>
                              </div>
                            </div>

                            {activeReservation.paymentRef && (
                              <div className="flex flex-wrap items-center justify-between gap-1 pt-0.5 text-[11px] text-[#B7C9BE]">
                                <span>
                                  Method:{' '}
                                  <strong className="text-[#FAF6EC]">
                                    {getPaymentMethodLabel(activeReservation.paymentMethod)}
                                  </strong>
                                </span>
                                <span className="font-mono text-[#DFB96F]">
                                  Ref #{activeReservation.paymentRef}
                                </span>
                              </div>
                            )}
                          </div>
                        )}

                        {activeReservation.notes && (
                          <p className="mt-3 rounded-xl border border-[#DFB96F]/20 bg-[#0D1C11]/80 px-3 py-2 text-[11.5px] text-[#D2DFD6]">
                            <strong className="text-[#DFB96F]">Request:</strong>{' '}
                            {activeReservation.notes}
                          </p>
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <a
                          href={smsHref}
                          className="inline-flex h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#FAF6EC]/14 bg-[#061009] px-2.5 text-[10.5px] font-bold uppercase tracking-[0.1em] text-[#FAF6EC] transition hover:border-[#DFB96F]/50"
                        >
                          <MessageSquare className="h-3.5 w-3.5 text-[#DFB96F]" aria-hidden="true" />
                          <span>SMS Copy</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => void handleCopyBooking(activeReservation)}
                          className="inline-flex h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#FAF6EC]/14 bg-[#061009] px-2.5 text-[10.5px] font-bold uppercase tracking-[0.1em] text-[#FAF6EC] transition hover:border-[#DFB96F]/50"
                        >
                          {copied ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                              <span className="text-emerald-300">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5 text-[#DFB96F]" aria-hidden="true" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            saveCustomerReservationId(null);
                            setActiveReservation(null);
                            setBookingStep(1);
                            setName('');
                            setPhone('');
                            setEmail('');
                            setNotes('');
                            setPaymentRef('');
                            setPreorderSelections({});
                          }}
                          className="inline-flex h-[40px] items-center justify-center gap-1 rounded-xl bg-gradient-to-r from-[#E8C983] via-[#DFB96F] to-[#C89B49] px-2.5 text-[10.5px] font-bold uppercase tracking-[0.1em] text-[#08130B] transition hover:brightness-105"
                        >
                          <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>New Booking</span>
                        </button>
                      </div>
                    </div>
                  );
                })() : reservationsPaused ? (
                  /* Rush-Hour Table Reservations Paused Notice */
                  <div className="space-y-4 py-2">
                    <div className="rounded-2xl border border-amber-400/35 bg-amber-500/10 p-5 text-center sm:p-6">
                      <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/35 bg-amber-500/15 text-amber-300">
                        <PauseCircle className="h-6 w-6" aria-hidden="true" />
                      </span>
                      <p className="mt-3 text-[10px] font-extrabold uppercase tracking-[0.2em] text-amber-300">
                        Peak Tagaytay Service · Temporarily Paused
                      </p>
                      <h4 className="mt-1 font-serif text-xl font-semibold text-[#FAF6EC] sm:text-2xl">
                        Table Reservations Are Paused Right Now
                      </h4>
                      <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-[#E3EADF] sm:text-[13px]">
                        {storeControls?.reservationsPauseMessage}
                      </p>
                      <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                        <a
                          href={`tel:${RESTAURANT_INFO.mobileTel}`}
                          className="inline-flex h-[42px] items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#E8C983] via-[#DFB96F] to-[#C89B49] px-5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#08130B] transition hover:brightness-105"
                        >
                          <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Call {RESTAURANT_INFO.mobile}</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            setLookupOpen(true);
                            setLookupError('');
                          }}
                          className="inline-flex h-[42px] items-center justify-center gap-1.5 rounded-full border border-[#DFB96F]/35 bg-[#061009] px-4 text-[11px] font-bold uppercase tracking-[0.14em] text-[#DFB96F] transition hover:border-[#DFB96F]/65"
                        >
                          <Search className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Check Existing Booking</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : bookingStep === 1 ? (
                  /* Step 1: Compact Guest & Table Details (fits cleanly in one single mobile screen AND alongside PIYO Tagaytay info on desktop) */
                  <form onSubmit={handleProceedToPreorder} className="piyo-book-form flex flex-col gap-2.5 sm:gap-3.5">
                    {/* Guest Name & Mobile Number Row */}
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-3.5">
                      <div className="min-w-0">
                        <label
                          htmlFor="reserve-name"
                          className="mb-1 block text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#DFB96F] sm:text-[10px] sm:tracking-[0.2em]"
                        >
                          Guest Full Name *
                        </label>
                        <input
                          id="reserve-name"
                          type="text"
                          value={name}
                          onChange={(e) => {
                            setName(e.target.value);
                            if (formError) setFormError('');
                          }}
                          placeholder="Enter your full name"
                          className="min-h-[38px] w-full rounded-xl border border-[#FAF6EC]/12 bg-[#061009] px-3 py-1.5 text-xs text-[#FAF6EC] placeholder-[#6B8275] transition focus:border-[#DFB96F]/65 focus:outline-none focus:ring-2 focus:ring-[#DFB96F]/25 sm:min-h-[43px] sm:px-3.5 sm:py-2 sm:text-sm"
                        />
                      </div>

                      <div className="min-w-0">
                        <label
                          htmlFor="reserve-phone"
                          className="mb-1 block text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#DFB96F] sm:text-[10px] sm:tracking-[0.2em]"
                        >
                          Mobile Number *
                        </label>
                        <input
                          id="reserve-phone"
                          type="tel"
                          inputMode="tel"
                          value={phone}
                          onChange={(e) => {
                            setPhone(e.target.value);
                            if (formError) setFormError('');
                          }}
                          placeholder="09XX XXX XXXX"
                          className="min-h-[38px] w-full rounded-xl border border-[#FAF6EC]/12 bg-[#061009] px-3 py-1.5 text-xs text-[#FAF6EC] placeholder-[#6B8275] transition focus:border-[#DFB96F]/65 focus:outline-none focus:ring-2 focus:ring-[#DFB96F]/25 sm:min-h-[43px] sm:px-3.5 sm:py-2 sm:text-sm"
                        />
                      </div>
                    </div>

                    {/* Date & Time Row */}
                    <div className="grid grid-cols-2 gap-2 sm:gap-3.5">
                      <div className="min-w-0">
                        <label
                          htmlFor="reserve-date"
                          className="mb-1 block text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#9BB0A3] sm:text-[10px] sm:tracking-[0.2em]"
                        >
                          Date of Visit
                        </label>
                        <input
                          id="reserve-date"
                          type="date"
                          min={todayIso}
                          value={date}
                          onChange={(e) => {
                            setDate(e.target.value);
                            if (formError) setFormError('');
                          }}
                          style={{ colorScheme: 'dark' }}
                          className="min-h-[38px] w-full rounded-xl border border-[#FAF6EC]/12 bg-[#061009] px-2.5 py-1.5 text-xs text-[#FAF6EC] transition focus:border-[#DFB96F]/65 focus:outline-none focus:ring-2 focus:ring-[#DFB96F]/25 sm:min-h-[43px] sm:px-3.5 sm:py-2 sm:text-sm"
                        />
                      </div>

                      <div className="min-w-0">
                        <label
                          htmlFor="reserve-time"
                          className="mb-1 block text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#9BB0A3] sm:text-[10px] sm:tracking-[0.2em]"
                        >
                          Preferred Time
                        </label>
                        <div className="relative">
                          <select
                            id="reserve-time"
                            value={timeSlot}
                            onChange={(e) => setTimeSlot(e.target.value)}
                            className="min-h-[38px] w-full appearance-none truncate rounded-xl border border-[#FAF6EC]/12 bg-[#061009] py-1.5 pl-2.5 pr-7 text-xs text-[#FAF6EC] transition focus:border-[#DFB96F]/65 focus:outline-none focus:ring-2 focus:ring-[#DFB96F]/25 sm:min-h-[43px] sm:py-2 sm:pl-3.5 sm:pr-9 sm:text-sm"
                          >
                            <option className="bg-[#0B190F]">Fri–Sun Breakfast (7:30 AM)</option>
                            <option className="bg-[#0B190F]">Early Lunch (11:00 AM)</option>
                            <option className="bg-[#0B190F]">Lunch (12:00 PM)</option>
                            <option className="bg-[#0B190F]">Afternoon Merienda (3:00 PM)</option>
                            <option className="bg-[#0B190F]">Dinner (6:30 PM)</option>
                            <option className="bg-[#0B190F]">Fri–Sun Late Dinner (8:30 PM)</option>
                          </select>
                          <ChevronDown
                            className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8DA496]"
                            aria-hidden="true"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Party Size & Occasion Row */}
                    <div className="grid grid-cols-2 gap-2 sm:gap-3.5">
                      <div className="min-w-0">
                        <label
                          htmlFor="reserve-party"
                          className="mb-1 block text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#9BB0A3] sm:text-[10px] sm:tracking-[0.2em]"
                        >
                          Party Size
                        </label>
                        <div className="relative">
                          <select
                            id="reserve-party"
                            value={partySize}
                            onChange={(e) => setPartySize(e.target.value)}
                            className="min-h-[38px] w-full appearance-none truncate rounded-xl border border-[#FAF6EC]/12 bg-[#061009] py-1.5 pl-2.5 pr-7 text-xs text-[#FAF6EC] transition focus:border-[#DFB96F]/65 focus:outline-none focus:ring-2 focus:ring-[#DFB96F]/25 sm:min-h-[43px] sm:py-2 sm:pl-3.5 sm:pr-9 sm:text-sm"
                          >
                            <option className="bg-[#0B190F]">1–2 Guests</option>
                            <option className="bg-[#0B190F]">3–5 Guests</option>
                            <option className="bg-[#0B190F]">6–8 Guests (Family Table)</option>
                            <option className="bg-[#0B190F]">9–15 Guests</option>
                            <option className="bg-[#0B190F]">16+ Private Event / Group</option>
                          </select>
                          <Users
                            className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8DA496]"
                            aria-hidden="true"
                          />
                        </div>
                      </div>

                      <div className="min-w-0">
                        <label
                          htmlFor="reserve-occasion"
                          className="mb-1 block text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#9BB0A3] sm:text-[10px] sm:tracking-[0.2em]"
                        >
                          Occasion
                        </label>
                        <div className="relative">
                          <select
                            id="reserve-occasion"
                            value={occasion}
                            onChange={(e) => setOccasion(e.target.value)}
                            className="min-h-[38px] w-full appearance-none truncate rounded-xl border border-[#FAF6EC]/12 bg-[#061009] py-1.5 pl-2.5 pr-7 text-xs text-[#FAF6EC] transition focus:border-[#DFB96F]/65 focus:outline-none focus:ring-2 focus:ring-[#DFB96F]/25 sm:min-h-[43px] sm:py-2 sm:pl-3.5 sm:pr-9 sm:text-sm"
                          >
                            <option className="bg-[#0B190F]">General Dining</option>
                            <option className="bg-[#0B190F]">Family Dine-In</option>
                            <option className="bg-[#0B190F]">Birthday / Celebration</option>
                            <option className="bg-[#0B190F]">Tagaytay Barkada Trip</option>
                            <option className="bg-[#0B190F]">Corporate / Group Event</option>
                          </select>
                          <Sparkles
                            className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8DA496]"
                            aria-hidden="true"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Email & Special Request Row (paired 2-col on mobile too so full card fits comfortably on 1 screen) */}
                    <div className="grid grid-cols-2 gap-2 sm:gap-3.5">
                      <div className="min-w-0">
                        <label
                          htmlFor="reserve-email"
                          className="mb-1 block truncate text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#9BB0A3] sm:text-[10px] sm:tracking-[0.2em]"
                        >
                          Email (Optional)
                        </label>
                        <input
                          id="reserve-email"
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="For confirmation"
                          className="min-h-[38px] w-full rounded-xl border border-[#FAF6EC]/12 bg-[#061009] px-2.5 py-1.5 text-xs text-[#FAF6EC] placeholder-[#6B8275] transition focus:border-[#DFB96F]/65 focus:outline-none focus:ring-2 focus:ring-[#DFB96F]/25 sm:min-h-[43px] sm:px-3.5 sm:py-2 sm:text-sm"
                        />
                      </div>

                      <div className="min-w-0">
                        <label
                          htmlFor="reserve-notes"
                          className="mb-1 block truncate text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#9BB0A3] sm:text-[10px] sm:tracking-[0.2em]"
                        >
                          Seating &amp; Notes
                        </label>
                        <input
                          id="reserve-notes"
                          type="text"
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          placeholder="Veranda, baby chair..."
                          className="min-h-[38px] w-full rounded-xl border border-[#FAF6EC]/12 bg-[#061009] px-2.5 py-1.5 text-xs text-[#FAF6EC] placeholder-[#6B8275] transition focus:border-[#DFB96F]/65 focus:outline-none focus:ring-2 focus:ring-[#DFB96F]/25 sm:min-h-[43px] sm:px-3.5 sm:py-2 sm:text-sm"
                        />
                      </div>
                    </div>

                    {/* Anti-spam bot honeypot */}
                    <input
                      type="text"
                      name="websiteUrl"
                      value={websiteUrl}
                      onChange={(e) => setWebsiteUrl(e.target.value)}
                      tabIndex={-1}
                      autoComplete="off"
                      aria-hidden="true"
                      className="sr-only"
                    />

                    {formError && (
                      <p className="rounded-xl border border-rose-400/35 bg-rose-500/12 px-3 py-2 text-xs font-medium text-rose-200">
                        {formError}
                      </p>
                    )}

                    <button
                      type="submit"
                      className="piyo-book-cta flex h-[44px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-full bg-gradient-to-r from-[#E8C983] via-[#DFB96F] to-[#C89B49] px-5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#08130B] shadow-[0_12px_28px_-8px_rgba(223,185,111,0.5)] transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAF6EC] sm:h-[46px] sm:rounded-xl"
                    >
                      <span>Next: Choose Pre-Order Menu</span>
                      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </button>

                    <p className="text-center text-[11px] text-[#8DA496]">
                      Next step: select dishes to compute your 50% consumable table deposit
                    </p>
                  </form>
                ) : bookingStep === 2 ? (
                  /* Step 2: Dedicated Breathable Pre-Order Menu Picker */
                  <form onSubmit={handleProceedToDownpayment} className="space-y-3">
                    {/* Compact Booking Recap Bar */}
                    <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#DFB96F]/25 bg-[#061009]/90 px-3.5 py-2 text-xs">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[#FAF6EC]">
                          {name} · {partySize}
                        </p>
                        <p className="truncate text-[11px] text-[#A3B8AC]">
                          {formatReservationDate(date)} · {timeSlot}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setBookingStep(1);
                          setFormError('');
                        }}
                        className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#DFB96F]/35 bg-[#0B190F] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#DFB96F] transition hover:bg-[#132519]"
                      >
                        <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                        <span>Details</span>
                      </button>
                    </div>

                    {/* Clean Pre-Order Picker Panel */}
                    <div className="space-y-2.5 rounded-2xl border border-[#DFB96F]/28 bg-[#061009]/92 p-3 sm:p-3.5">
                      {/* Header Row: Title + Tray Import + Search (cleanly separated from category pills) */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <UtensilsCrossed className="h-3.5 w-3.5 text-[#DFB96F]" aria-hidden="true" />
                          <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#DFB96F]">
                            Pre-Order Menu
                          </span>
                          <span className="rounded-full bg-white/8 px-2 py-0.5 text-[10px] font-bold text-[#FAF6EC]">
                            {preorderItemCount} selected
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          {trayItems.length > 0 && (
                            <button
                              type="button"
                              onClick={handleImportFromTray}
                              className="inline-flex items-center gap-1 rounded-full border border-[#DFB96F]/55 bg-[#DFB96F]/15 px-2.5 py-1 text-[10px] font-bold text-[#DFB96F] transition hover:bg-[#DFB96F]/25"
                            >
                              <ShoppingBag className="h-3 w-3" aria-hidden="true" />
                              <span>
                                Use Tray ({trayItems.reduce((s, i) => s + (i.quantity || 0), 0)})
                              </span>
                            </button>
                          )}
                          <div className="relative w-36 sm:w-44">
                            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-[#6B8275]" />
                            <input
                              type="text"
                              value={preorderSearch}
                              onChange={(e) => setPreorderSearch(e.target.value)}
                              placeholder="Search dish..."
                              className="w-full rounded-full border border-white/12 bg-[#0B190F] py-1 pl-7 pr-2.5 text-[11px] text-[#FAF6EC] placeholder-[#6B8275] focus:border-[#DFB96F]/60 focus:outline-none"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Full-Width Category Pills (no awkward clipping against search input) */}
                      <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                        {MENU_CATEGORIES.map((cat) => {
                          const active = !preorderSearch && preorderCategory === cat.id;
                          return (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => {
                                setPreorderSearch('');
                                setPreorderCategory(cat.id);
                              }}
                              className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold transition ${
                                active
                                  ? 'bg-[#DFB96F] text-[#08130B]'
                                  : 'border border-white/10 bg-[#0B190F] text-[#B7C9BE] hover:border-[#DFB96F]/40 hover:text-white'
                              }`}
                            >
                              {cat.label}
                            </button>
                          );
                        })}
                      </div>

                      {/* Breathable Dish Picker Grid with Minimal Thin Gold Scrollbar */}
                      {hasSoldOutPreorder && (
                        <div className="flex items-center gap-2 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-[11px] text-rose-200">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-300" />
                          <span>
                            <strong>Sold Out Update:</strong> Remove{' '}
                            {soldOutPreorderItems.map((i) => i.name).join(', ')} before continuing.
                          </span>
                        </div>
                      )}
                      <div className="piyo-minimal-scroll grid max-h-[210px] grid-cols-1 gap-1.5 overflow-y-auto pr-1.5 sm:grid-cols-2">
                        {filteredMenuDishes.map((dish) => {
                          const qty = preorderSelections[dish.id]?.qty || 0;
                          const isSoldOut = soldOutSet.has(dish.id);
                          return (
                            <div
                              key={dish.id}
                              className={`flex items-center justify-between gap-2 rounded-xl border p-1.5 transition ${
                                isSoldOut
                                  ? 'border-rose-400/25 bg-[#0B190F]/55 opacity-75'
                                  : qty > 0
                                  ? 'border-[#DFB96F]/55 bg-[#DFB96F]/10'
                                  : 'border-white/8 bg-[#0B190F]/85 hover:border-white/20'
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <img
                                  src={dish.image}
                                  alt={dish.name}
                                  loading="lazy"
                                  className={`h-9 w-9 shrink-0 rounded-lg object-cover ${
                                    isSoldOut ? 'grayscale opacity-70' : ''
                                  }`}
                                />
                                <div className="min-w-0">
                                  <p className="truncate text-[11.5px] font-semibold text-[#FAF6EC]">
                                    {dish.name}
                                  </p>
                                  <p className="font-mono text-[10.5px] font-bold text-[#DFB96F]">
                                    {formatPeso(dish.price)}
                                  </p>
                                </div>
                              </div>

                              <div className="flex shrink-0 items-center gap-1">
                                {isSoldOut && qty === 0 ? (
                                  <span className="inline-flex h-7 items-center rounded-full border border-rose-400/35 bg-rose-500/15 px-2.5 text-[9.5px] font-extrabold uppercase tracking-wider text-rose-200">
                                    Sold Out
                                  </span>
                                ) : qty > 0 ? (
                                  <div className="inline-flex items-center rounded-full border border-[#DFB96F]/45 bg-[#061009] p-0.5">
                                    <button
                                      type="button"
                                      onClick={() => adjustPreorderDish(dish, -1)}
                                      aria-label={`Remove one ${dish.name}`}
                                      className="grid h-5 w-5 place-items-center rounded-full text-[#FAF6EC] hover:bg-white/10"
                                    >
                                      <Minus className="h-2.5 w-2.5" />
                                    </button>
                                    <span className="w-5 text-center font-mono text-[11px] font-bold text-[#DFB96F]">
                                      {qty}
                                    </span>
                                    <button
                                      type="button"
                                      disabled={isSoldOut}
                                      onClick={() => adjustPreorderDish(dish, 1)}
                                      aria-label={`Add another ${dish.name}`}
                                      className="grid h-5 w-5 place-items-center rounded-full text-[#FAF6EC] hover:bg-white/10 disabled:opacity-35"
                                    >
                                      <Plus className="h-2.5 w-2.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => adjustPreorderDish(dish, 1)}
                                    aria-label={`Add ${dish.name} to reservation pre-order`}
                                    className="inline-flex h-7 items-center gap-1 rounded-full border border-[#DFB96F]/35 bg-[#DFB96F]/12 px-2.5 text-[10.5px] font-bold text-[#DFB96F] transition hover:bg-[#DFB96F] hover:text-[#08130B]"
                                  >
                                    <Plus className="h-3 w-3" />
                                    <span>Add</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Live 50% Downpayment Breakdown Strip */}
                      <div className="grid grid-cols-3 gap-1.5 border-t border-[#FAF6EC]/10 pt-2.5 text-center">
                        <div className="rounded-xl border border-white/8 bg-[#0B190F] px-2 py-1.5">
                          <span className="block text-[9px] font-bold uppercase tracking-wider text-[#8DA496]">
                            Pre-Order Total
                          </span>
                          <span className="font-mono text-xs font-bold text-[#FAF6EC]">
                            {formatPeso(preorderTotal)}
                          </span>
                        </div>
                        <div className="rounded-xl border border-[#DFB96F]/45 bg-[#DFB96F]/14 px-2 py-1.5">
                          <span className="block text-[9px] font-bold uppercase tracking-wider text-[#DFB96F]">
                            50% Deposit Now
                          </span>
                          <span className="font-mono text-xs font-extrabold text-[#FAF6EC]">
                            {formatPeso(downpaymentAmount)}
                          </span>
                        </div>
                        <div className="rounded-xl border border-white/8 bg-[#0B190F] px-2 py-1.5">
                          <span className="block text-[9px] font-bold uppercase tracking-wider text-[#8DA496]">
                            Balance at Table
                          </span>
                          <span className="font-mono text-xs font-bold text-[#C7D6CC]">
                            {formatPeso(remainingBalance)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {formError && (
                      <p className="rounded-xl border border-rose-400/35 bg-rose-500/12 px-3 py-2 text-xs font-medium text-rose-200">
                        {formError}
                      </p>
                    )}

                    <button
                      type="submit"
                      className="piyo-book-cta flex h-[44px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-full bg-gradient-to-r from-[#E8C983] via-[#DFB96F] to-[#C89B49] px-5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#08130B] shadow-[0_12px_28px_-8px_rgba(223,185,111,0.5)] transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAF6EC] sm:h-[46px] sm:rounded-xl"
                    >
                      <span>
                        {downpaymentAmount > 0
                          ? `Continue to 50% Deposit (${formatPeso(downpaymentAmount)})`
                          : 'Select at Least 1 Dish to Continue'}
                      </span>
                      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </button>
                  </form>
                ) : (
                  /* Step 3: 50% Downpayment Transfer + Reference # Verification */
                  <form onSubmit={handleSubmitReservation} className="space-y-3">
                    {/* Compact Booking Recap Strip */}
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DFB96F]/25 bg-[#061009]/90 px-3.5 py-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-semibold text-[#FAF6EC]">
                          {name} · {partySize}
                        </p>
                        <p className="truncate text-[11px] text-[#A3B8AC]">
                          {formatReservationDate(date)} · {timeSlot} · {preorderItemCount}{' '}
                          pre-ordered {preorderItemCount === 1 ? 'dish' : 'dishes'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setBookingStep(2);
                          setFormError('');
                        }}
                        className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#DFB96F]/35 bg-[#0B190F] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#DFB96F] transition hover:bg-[#132519]"
                      >
                        <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                        <span>Edit Menu</span>
                      </button>
                    </div>

                    {/* 50% Downpayment Summary Card */}
                    <div className="grid grid-cols-3 gap-2 rounded-2xl border border-[#DFB96F]/30 bg-[#061009]/92 p-2.5 text-center">
                      <div className="rounded-xl bg-[#0B190F] px-2 py-2">
                        <span className="block text-[9px] font-bold uppercase tracking-wider text-[#8DA496]">
                          Pre-Order Total
                        </span>
                        <span className="font-mono text-sm font-bold text-[#FAF6EC]">
                          {formatPeso(preorderTotal)}
                        </span>
                      </div>
                      <div className="rounded-xl border border-[#DFB96F]/55 bg-[#DFB96F]/16 px-2 py-2">
                        <span className="block text-[9px] font-extrabold uppercase tracking-wider text-[#DFB96F]">
                          Pay Now (50% DP)
                        </span>
                        <span className="font-mono text-base font-extrabold text-[#FAF6EC]">
                          {formatPeso(downpaymentAmount)}
                        </span>
                      </div>
                      <div className="rounded-xl bg-[#0B190F] px-2 py-2">
                        <span className="block text-[9px] font-bold uppercase tracking-wider text-[#8DA496]">
                          Balance at Table
                        </span>
                        <span className="font-mono text-sm font-bold text-[#C7D6CC]">
                          {formatPeso(remainingBalance)}
                        </span>
                      </div>
                    </div>

                    {/* Payment Method Grid (GCash / Maya / QR Ph / Bank Transfer) */}
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {ONLINE_PAYMENT_METHODS.map((opt) => {
                        const Icon = PAYMENT_ICONS[opt.id] || QrCode;
                        const active = paymentMethod === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setPaymentMethod(opt.id);
                              if (formError) setFormError('');
                            }}
                            className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-bold transition ${
                              active
                                ? 'border-[#DFB96F] bg-[#DFB96F] text-[#08130B]'
                                : 'border-[#FAF6EC]/14 bg-[#061009] text-[#FAF6EC] hover:border-[#DFB96F]/45'
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span className="truncate">{opt.shortLabel}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Scannable QR & PIYO Merchant Account Details */}
                    <div className="space-y-3 rounded-2xl border border-[#DFB96F]/35 bg-[#061009]/95 p-3.5">
                      <div className="flex flex-col items-center gap-3 sm:flex-row">
                        <div className="shrink-0 rounded-xl border border-white/15 bg-white p-1.5">
                          {paymentQrDataUrl ? (
                            <img
                              src={paymentQrDataUrl}
                              alt={`Scan to pay 50% reservation downpayment ${formatPeso(downpaymentAmount)} via ${activePayment.label}`}
                              className="h-24 w-24 object-contain"
                            />
                          ) : (
                            <div className="grid h-24 w-24 place-items-center text-[10px] text-[#5A6D5F]">
                              Loading QR…
                            </div>
                          )}
                        </div>

                        <div className="min-w-0 flex-1 space-y-1 text-center sm:text-left">
                          <span className="inline-block rounded-full bg-[#DFB96F]/18 px-2.5 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wider text-[#DFB96F]">
                            Send {formatPeso(downpaymentAmount)} · {activePayment.label}
                          </span>
                          <p className="truncate text-sm font-bold text-[#FAF6EC]">
                            {activePayment.accountName}
                          </p>
                          <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                            <span className="font-mono text-sm font-extrabold text-[#DFB96F]">
                              {activePayment.accountNumber}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleCopyAccount()}
                              className="inline-flex items-center gap-1 rounded-full border border-[#DFB96F]/40 bg-[#0B190F] px-2.5 py-0.5 text-[10px] font-bold text-[#DFB96F] transition hover:bg-[#162B1D]"
                            >
                              {copiedAccount ? (
                                <>
                                  <Check className="h-3 w-3 text-emerald-400" />
                                  <span className="text-emerald-300">Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" />
                                  <span>Copy #</span>
                                </>
                              )}
                            </button>
                          </div>
                          <p className="text-[11px] leading-snug text-[#A3B8AC]">
                            <strong className="text-[#FAF6EC]">Payment First:</strong> Send the exact
                            50% downpayment and enter your Reference # below. Your table is confirmed
                            only once our Tagaytay cashier verifies receipt.
                          </p>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="reserve-payment-ref"
                          className="mb-1 block text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#DFB96F]"
                        >
                          {activePayment.label} Reference # (Required for Verification) *
                        </label>
                        <input
                          id="reserve-payment-ref"
                          type="text"
                          value={paymentRef}
                          onChange={(e) => {
                            setPaymentRef(e.target.value);
                            if (formError) setFormError('');
                          }}
                          placeholder={activePayment.refExample}
                          className="min-h-[42px] w-full rounded-xl border border-[#DFB96F]/45 bg-[#0B190F] px-3.5 py-2 font-mono text-sm font-bold uppercase tracking-wide text-[#FAF6EC] placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:text-[#6B8275] focus:border-[#DFB96F] focus:outline-none focus:ring-2 focus:ring-[#DFB96F]/30"
                        />
                      </div>

                      {/* Optional 50% Deposit Receipt Screenshot Upload (strictly private; visible only to PIN-locked cashier) */}
                      <div className="space-y-1.5 border-t border-[#FAF6EC]/10 pt-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#B7C9BE]">
                            Receipt Screenshot{' '}
                            <span className="font-normal normal-case tracking-normal text-[#8DA496]">
                              (Optional · helps cashier verify faster)
                            </span>
                          </span>
                          {receiptPreviewUrl && (
                            <button
                              type="button"
                              onClick={() => {
                                setReceiptPath('');
                                setReceiptPreviewUrl('');
                                setReceiptError('');
                              }}
                              className="text-[10.5px] font-bold text-rose-300 hover:underline"
                            >
                              Remove
                            </button>
                          )}
                        </div>

                        {receiptPreviewUrl ? (
                          <div className="flex items-center gap-2.5 rounded-xl border border-emerald-400/35 bg-emerald-500/12 p-2">
                            <img
                              src={receiptPreviewUrl}
                              alt="Uploaded 50% deposit receipt preview"
                              className="h-11 w-11 shrink-0 rounded-lg border border-white/15 object-cover"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="flex items-center gap-1 text-xs font-bold text-emerald-200">
                                <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                                <span>Receipt Screenshot Attached</span>
                              </p>
                              <p className="text-[10.5px] text-[#B7C9BE]">
                                Stored privately — visible only to PIYO cashier
                              </p>
                            </div>
                          </div>
                        ) : (
                          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#DFB96F]/35 bg-[#0B190F] px-3 py-2 text-[11px] font-bold text-[#DFB96F] transition hover:border-[#DFB96F]/70 hover:bg-[#132519]">
                            {receiptUploading ? (
                              <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                <span>Uploading receipt screenshot…</span>
                              </>
                            ) : (
                              <>
                                <Upload className="h-3.5 w-3.5" />
                                <span>Attach {activePayment.shortLabel} Receipt Screenshot (JPG / PNG)</span>
                              </>
                            )}
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              disabled={receiptUploading}
                              onChange={handleReceiptFileChange}
                              className="sr-only"
                            />
                          </label>
                        )}

                        {receiptError && (
                          <p className="text-[11px] font-medium text-rose-300">
                            {receiptError}
                          </p>
                        )}
                      </div>
                    </div>

                    {formError && (
                      <p className="rounded-xl border border-rose-400/35 bg-rose-500/12 px-3 py-2 text-xs font-medium text-rose-200">
                        {formError}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={submitting || receiptUploading}
                      className="flex h-[46px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-full bg-gradient-to-r from-[#E8C983] via-[#DFB96F] to-[#C89B49] px-5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#08130B] shadow-[0_12px_28px_-8px_rgba(223,185,111,0.5)] transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAF6EC] disabled:opacity-60 sm:rounded-xl"
                    >
                      <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        {receiptUploading
                          ? 'Uploading Receipt Screenshot…'
                          : submitting
                          ? 'Submitting 50% Downpayment…'
                          : `Submit 50% Downpayment (${formatPeso(downpaymentAmount)}) & Reserve`}
                      </span>
                    </button>

                    <p className="text-center text-[11px] text-[#8DA496]">
                      Verified by PIYO Tagaytay cashier · Confirmation sent via SMS or Email
                    </p>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
