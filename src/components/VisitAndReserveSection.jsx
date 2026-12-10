import React, { useEffect, useMemo, useRef, useState } from 'react';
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
} from 'lucide-react';
import { RESTAURANT_INFO } from '../data/menuData';
import { useSectionReveal } from '../hooks/useSectionReveal';
import {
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

const SOLIHIYA_GOLD_BG =
  "url(\"data:image/svg+xml,%3Csvg width='52' height='52' viewBox='0 0 52 52' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' stroke='%23DFB96F' stroke-width='0.8'%3E%3Cpath d='M0 26H52M26 0V52M0 0L52 52M52 0L0 52' opacity='0.35'/%3E%3Crect x='13' y='13' width='26' height='26' rx='3'/%3E%3C/g%3E%3C/svg%3E\")";

export function VisitAndReserveSection({ openStatus }) {
  const [infoRef, infoRevealed] = useSectionReveal(0.06);
  const [bookRef, bookRevealed] = useSectionReveal(0.06);
  const todayIso = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, []);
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
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [activeReservation, setActiveReservation] = useState(null);
  const [lookupOpen, setLookupOpen] = useState(false);
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupError, setLookupError] = useState('');
  const [copied, setCopied] = useState(false);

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
    const lines = [
      `PIYO Grill & Restaurant — Table Reservation${res?.bookingCode ? ` (${res.bookingCode})` : ''}`,
      `Guest Name: ${rName}`,
      rPhone ? `Mobile: ${rPhone}` : null,
      rEmail ? `Email: ${rEmail}` : null,
      `Date: ${rDate}`,
      `Time: ${rTime}`,
      `Party Size: ${rParty}`,
      `Occasion: ${rOccasion}`,
      rNotes ? `Special Request: ${rNotes}` : null,
    ].filter(Boolean);
    return lines.join('\n');
  };

  const handleSubmitReservation = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!name.trim()) {
      setFormError('Please enter your full name.');
      return;
    }
    if (!phone.trim() || phone.replace(/\D/g, '').length < 7) {
      setFormError('Please enter a valid mobile number so our concierge can confirm your table.');
      return;
    }
    if (!date) {
      setFormError('Please select your date of visit.');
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
        websiteUrl,
        formFillMs: Date.now() - formStartedAtRef.current,
      });
      setActiveReservation(created);
      setLookupOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Could not submit reservation right now. Please try again or call 0939 637 4163.'
      );
    } finally {
      setSubmitting(false);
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
    buildBookingText(activeReservation)
  )}`;

  return (
    <section
      id="visit"
      className="relative overflow-hidden border-t border-[#DFB96F]/15 bg-[#08130B]/58 py-0 text-[#FAF6EC] lg:flex lg:min-h-[var(--stage-h)] lg:items-center lg:py-8 xl:py-14"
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

      <div data-page-stage="visit" className="relative z-10 mx-auto w-full max-w-7xl px-5 sm:px-8 xl:px-14 2xl:px-8">
        <div className="grid items-stretch gap-0 lg:grid-cols-12 lg:gap-10 xl:gap-12">
          {/* Left Column (Desktop) / Second Page After Book a Table (Mobile): Unified Premier Location, Hours, Directions & Direct Contacts */}
          <div
            ref={infoRef}
            id="visit-info"
            className="order-2 flex min-h-[var(--stage-h)] flex-col justify-center py-5 sm:py-10 lg:order-1 lg:col-span-5 lg:min-h-0 lg:justify-between lg:py-0"
          >
            <div className="flex flex-1 flex-col justify-between gap-4 sm:gap-5">
              {/* Top Heading Block */}
              <div
                data-revealed={infoRevealed ? 'true' : 'false'}
                style={{ transitionDelay: '0ms' }}
                className="piyo-reveal"
              >
                {/* Premier Location Pill */}
                <span className="inline-flex items-center gap-2 rounded-full border border-[#DFB96F]/30 bg-[#0B190F]/90 px-3 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.2em] text-[#DFB96F] sm:px-3.5 sm:py-1 sm:text-[10px] sm:tracking-[0.22em]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#DFB96F]" aria-hidden="true" />
                  Premier Location · Km. 64
                </span>

                {/* Stacked High-Contrast Display Heading */}
                <h2 className="mt-2.5 font-serif text-[2rem] font-semibold uppercase leading-[1.0] tracking-tight text-[#FAF6EC] sm:mt-3.5 sm:text-[2.65rem]">
                  PIYO
                  <span className="block text-[#DFB96F]">Tagaytay</span>
                </h2>

                <p className="mt-2 max-w-[40ch] text-xs leading-relaxed text-[#B7C9BE] sm:mt-3 sm:text-[13.5px]">
                  Elevated dining along the Tagaytay–Nasugbu Highway. Experience
                  misty mornings and cozy evening Cansi in a space designed for
                  warm hospitality.
                </p>
              </div>

              {/* Unified Dark-Forest Concierge Card: Operating Hours + Find Our Space */}
              <div
                data-revealed={infoRevealed ? 'true' : 'false'}
                style={{ transitionDelay: '90ms' }}
                className="piyo-reveal-scale relative overflow-hidden rounded-3xl border border-[#DFB96F]/24 bg-gradient-to-b from-[#112013]/95 via-[#0B190F]/95 to-[#0A170E]/95 p-4.5 shadow-[0_22px_50px_-20px_rgba(0,0,0,0.68)] sm:p-5.5"
              >
                {/* Top champagne-gold hairline sheen */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-[#DFB96F]/55 to-transparent"
                />
                {/* Whisper-subtle corner Solihiya weave */}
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
                {/* Architectural corner frame ticks */}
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
                          className="flex items-center justify-between gap-2 py-2 text-xs sm:text-[13px]"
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

                {/* Champagne-Gold Internal Divider */}
                <div
                  aria-hidden="true"
                  className="my-3.5 h-px w-full bg-gradient-to-r from-[#DFB96F]/30 via-[#FAF6EC]/12 to-transparent"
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

                  <div className="mt-3.5 grid grid-cols-2 gap-2.5">
                    <a
                      href={RESTAURANT_INFO.googleMapsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-[40px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-gradient-to-r from-[#E8C983] via-[#DFB96F] to-[#C89B49] px-3 text-[11px] font-bold uppercase tracking-[0.1em] text-[#08130B] shadow-[0_10px_24px_-8px_rgba(223,185,111,0.45)] transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAF6EC] sm:h-[42px] sm:gap-2 sm:rounded-xl sm:px-4 sm:text-[11px] sm:tracking-[0.14em]"
                    >
                      <Navigation className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Google Maps</span>
                    </a>
                    <a
                      href={RESTAURANT_INFO.wazeUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-[40px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[#FAF6EC]/16 bg-[#061009] px-3 text-[11px] font-bold uppercase tracking-[0.1em] text-[#F5EFE2] transition hover:border-[#DFB96F]/55 hover:bg-[#112013] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB96F] sm:h-[42px] sm:gap-2 sm:rounded-xl sm:px-4 sm:text-[11px] sm:tracking-[0.14em]"
                    >
                      <Compass className="h-3.5 w-3.5 shrink-0 text-[#DFB96F]" aria-hidden="true" />
                      <span>Waze</span>
                    </a>
                  </div>
                </div>
              </div>

              {/* Direct Phone Tiles Aligned Flush With Bottom of Book a Table Card */}
              <div
                data-revealed={infoRevealed ? 'true' : 'false'}
                style={{ transitionDelay: '180ms' }}
                className="piyo-reveal grid grid-cols-2 gap-2.5 sm:gap-3"
              >
                <a
                  href={`tel:${RESTAURANT_INFO.mobileTel}`}
                  className="group relative flex items-center justify-between gap-1.5 overflow-hidden rounded-2xl border border-[#DFB96F]/20 bg-gradient-to-b from-[#112013]/95 to-[#0A170E]/95 px-3.5 py-3 transition hover:border-[#DFB96F]/50 hover:bg-[#112013] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB96F] sm:gap-2 sm:px-4 sm:py-3.5"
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
                  className="group relative flex items-center justify-between gap-1.5 overflow-hidden rounded-2xl border border-[#DFB96F]/20 bg-gradient-to-b from-[#112013]/95 to-[#0A170E]/95 px-3.5 py-3 transition hover:border-[#DFB96F]/50 hover:bg-[#112013] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB96F] sm:gap-2 sm:px-4 sm:py-3.5"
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

          {/* Right Column (Desktop) / First Page Before PIYO Tagaytay Info (Mobile): Luxury Dark Forest Green "Book a Table" Concierge Card */}
          <div
            ref={bookRef}
            id="book-table"
            className="order-1 flex min-h-[var(--stage-h)] flex-col justify-center py-4 sm:py-8 lg:order-2 lg:col-span-7 lg:min-h-0 lg:py-0"
          >
            <div
              data-revealed={bookRevealed ? 'true' : 'false'}
              style={{ transitionDelay: '70ms' }}
              className="piyo-reveal-scale relative flex h-full flex-col justify-between overflow-hidden rounded-3xl border border-[#DFB96F]/24 bg-gradient-to-b from-[#112013]/95 via-[#0B190F]/95 to-[#0A170E]/95 p-4.5 shadow-[0_28px_72px_-24px_rgba(0,0,0,0.72)] sm:p-7 lg:p-8"
            >
              {/* Luminous champagne-gold hairline sheen along top rim */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-[#DFB96F]/55 to-transparent"
              />
              {/* Subtle masked Solihiya weave fading gently from top-right corner */}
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
              {/* Delicate fine-line gold botanical sprig tucked quietly in upper-right corner */}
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
              {/* Subtle architectural corner frame ticks */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-3 left-3 h-3 w-3 rounded-bl-md border-b border-l border-[#DFB96F]/20 sm:bottom-3.5 sm:left-3.5 sm:h-3.5 sm:w-3.5"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-3 right-3 h-3 w-3 rounded-br-md border-b border-r border-[#DFB96F]/20 sm:bottom-3.5 sm:right-3.5 sm:h-3.5 sm:w-3.5"
              />

              <div className="relative">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-serif text-[1.65rem] font-semibold leading-tight tracking-tight text-[#FAF6EC] sm:text-[2.15rem]">
                      Book a Table
                    </h3>
                    <p className="mt-1 max-w-lg text-[11.5px] leading-relaxed text-[#A3B8AC] sm:mt-1.5 sm:text-[13.5px]">
                      Secure your placement for breakfast, lunch, or private evening
                      gatherings. Sent directly to our concierge desk.
                    </p>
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
                      <Search className="h-3 w-3" aria-hidden="true" />
                      <span>{lookupOpen ? 'Back to Form' : 'Check Status'}</span>
                    </button>
                  )}
                </div>

                <div
                  className="my-3.5 h-px w-full bg-[#FAF6EC]/10 sm:my-5"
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
                        <strong className="font-mono text-[#FAF6EC]">RES-0101</strong>) or mobile number to view live confirmation &amp; table assignment.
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

                        {/* Reassurance for phone users who close the browser */}
                        {activeReservation.status === 'pending' && (
                          <div className="mt-3 rounded-xl border border-[#DFB96F]/25 bg-[#0D1C11]/90 px-3 py-2 text-[11px] leading-relaxed text-[#D2DFD6]">
                            <strong className="text-[#DFB96F]">Safe to close this page:</strong>{' '}
                            We&apos;ll send your confirmation directly to{' '}
                            <strong className="font-mono text-[#FAF6EC]">{activeReservation.phone}</strong>
                            {activeReservation.email ? (
                              <>
                                {' '}or{' '}
                                <strong className="text-[#FAF6EC]">{activeReservation.email}</strong>
                              </>
                            ) : null}{' '}
                            as soon as our Tagaytay desk confirms your table.
                          </div>
                        )}

                        {activeReservation.assignedTable && (
                          <div className="mt-3 inline-flex items-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/12 px-3 py-1.5 text-xs font-semibold text-emerald-200">
                            <Sparkles className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                            <span>Assigned Table: <strong>{activeReservation.assignedTable}</strong></span>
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
                            setName('');
                            setPhone('');
                            setEmail('');
                            setNotes('');
                          }}
                          className="inline-flex h-[40px] items-center justify-center gap-1 rounded-xl bg-gradient-to-r from-[#E8C983] via-[#DFB96F] to-[#C89B49] px-2.5 text-[10.5px] font-bold uppercase tracking-[0.1em] text-[#08130B] transition hover:brightness-105"
                        >
                          <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>New Booking</span>
                        </button>
                      </div>
                    </div>
                  );
                })() : (
                  <form onSubmit={handleSubmitReservation} className="space-y-3 sm:space-y-4">
                    {/* Guest Name & Mobile Number Row */}
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-4">
                      <div className="min-w-0">
                        <label
                          htmlFor="reserve-name"
                          className="mb-1 block text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#DFB96F] sm:mb-1.5 sm:text-[10px] sm:tracking-[0.2em]"
                        >
                          Guest Full Name
                        </label>
                        <input
                          id="reserve-name"
                          type="text"
                          value={name}
                          onChange={(e) => {
                            setName(e.target.value);
                            if (formError) setFormError('');
                          }}
                          placeholder="e.g. Alessandro Santos"
                          className="min-h-[40px] w-full rounded-xl border border-[#FAF6EC]/12 bg-[#061009] px-3.5 py-2 text-xs text-[#FAF6EC] placeholder-[#6B8275] transition focus:border-[#DFB96F]/65 focus:outline-none focus:ring-2 focus:ring-[#DFB96F]/25 sm:min-h-[44px] sm:px-4 sm:py-2.5 sm:text-sm"
                        />
                      </div>

                      <div className="min-w-0">
                        <label
                          htmlFor="reserve-phone"
                          className="mb-1 block text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#DFB96F] sm:mb-1.5 sm:text-[10px] sm:tracking-[0.2em]"
                        >
                          Mobile Number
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
                          className="min-h-[40px] w-full rounded-xl border border-[#FAF6EC]/12 bg-[#061009] px-3.5 py-2 text-xs text-[#FAF6EC] placeholder-[#6B8275] transition focus:border-[#DFB96F]/65 focus:outline-none focus:ring-2 focus:ring-[#DFB96F]/25 sm:min-h-[44px] sm:px-4 sm:py-2.5 sm:text-sm"
                        />
                      </div>
                    </div>

                    {/* Date & Time Row — Side-by-Side on Mobile & Desktop */}
                    <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
                      <div className="min-w-0">
                        <label
                          htmlFor="reserve-date"
                          className="mb-1 block text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#9BB0A3] sm:mb-1.5 sm:text-[10px] sm:tracking-[0.2em]"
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
                          className="min-h-[40px] w-full rounded-xl border border-[#FAF6EC]/12 bg-[#061009] px-2.5 py-2 text-xs text-[#FAF6EC] transition focus:border-[#DFB96F]/65 focus:outline-none focus:ring-2 focus:ring-[#DFB96F]/25 sm:min-h-[44px] sm:px-4 sm:py-2.5 sm:text-sm"
                        />
                      </div>

                      <div className="min-w-0">
                        <label
                          htmlFor="reserve-time"
                          className="mb-1 block text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#9BB0A3] sm:mb-1.5 sm:text-[10px] sm:tracking-[0.2em]"
                        >
                          Preferred Time
                        </label>
                        <div className="relative">
                          <select
                            id="reserve-time"
                            value={timeSlot}
                            onChange={(e) => setTimeSlot(e.target.value)}
                            className="min-h-[40px] w-full appearance-none truncate rounded-xl border border-[#FAF6EC]/12 bg-[#061009] py-2 pl-2.5 pr-7 text-xs text-[#FAF6EC] transition focus:border-[#DFB96F]/65 focus:outline-none focus:ring-2 focus:ring-[#DFB96F]/25 sm:min-h-[44px] sm:py-2.5 sm:pl-4 sm:pr-10 sm:text-sm"
                          >
                            <option className="bg-[#0B190F]">Fri–Sun Breakfast (7:30 AM)</option>
                            <option className="bg-[#0B190F]">Early Lunch (11:00 AM)</option>
                            <option className="bg-[#0B190F]">Lunch (12:00 PM)</option>
                            <option className="bg-[#0B190F]">Afternoon Merienda (3:00 PM)</option>
                            <option className="bg-[#0B190F]">Dinner (6:30 PM)</option>
                            <option className="bg-[#0B190F]">Fri–Sun Late Dinner (8:30 PM)</option>
                          </select>
                          <ChevronDown
                            className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8DA496] sm:right-3.5 sm:h-4 sm:w-4"
                            aria-hidden="true"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Party Size & Occasion Row — Side-by-Side on Mobile & Desktop */}
                    <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
                      <div className="min-w-0">
                        <label
                          htmlFor="reserve-party"
                          className="mb-1 block text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#9BB0A3] sm:mb-1.5 sm:text-[10px] sm:tracking-[0.2em]"
                        >
                          Party Size
                        </label>
                        <div className="relative">
                          <select
                            id="reserve-party"
                            value={partySize}
                            onChange={(e) => setPartySize(e.target.value)}
                            className="min-h-[40px] w-full appearance-none truncate rounded-xl border border-[#FAF6EC]/12 bg-[#061009] py-2 pl-2.5 pr-7 text-xs text-[#FAF6EC] transition focus:border-[#DFB96F]/65 focus:outline-none focus:ring-2 focus:ring-[#DFB96F]/25 sm:min-h-[44px] sm:py-2.5 sm:pl-4 sm:pr-10 sm:text-sm"
                          >
                            <option className="bg-[#0B190F]">1–2 Guests</option>
                            <option className="bg-[#0B190F]">3–5 Guests</option>
                            <option className="bg-[#0B190F]">6–8 Guests (Family Table)</option>
                            <option className="bg-[#0B190F]">9–15 Guests</option>
                            <option className="bg-[#0B190F]">16+ Private Event / Group</option>
                          </select>
                          <Users
                            className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8DA496] sm:right-3.5 sm:h-4 sm:w-4"
                            aria-hidden="true"
                          />
                        </div>
                      </div>

                      <div className="min-w-0">
                        <label
                          htmlFor="reserve-occasion"
                          className="mb-1 block text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#9BB0A3] sm:mb-1.5 sm:text-[10px] sm:tracking-[0.2em]"
                        >
                          Occasion
                        </label>
                        <div className="relative">
                          <select
                            id="reserve-occasion"
                            value={occasion}
                            onChange={(e) => setOccasion(e.target.value)}
                            className="min-h-[40px] w-full appearance-none truncate rounded-xl border border-[#FAF6EC]/12 bg-[#061009] py-2 pl-2.5 pr-7 text-xs text-[#FAF6EC] transition focus:border-[#DFB96F]/65 focus:outline-none focus:ring-2 focus:ring-[#DFB96F]/25 sm:min-h-[44px] sm:py-2.5 sm:pl-4 sm:pr-10 sm:text-sm"
                          >
                            <option className="bg-[#0B190F]">General Dining</option>
                            <option className="bg-[#0B190F]">Family Dine-In</option>
                            <option className="bg-[#0B190F]">Birthday / Celebration</option>
                            <option className="bg-[#0B190F]">Tagaytay Barkada Trip</option>
                            <option className="bg-[#0B190F]">Corporate / Group Event</option>
                          </select>
                          <Sparkles
                            className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8DA496] sm:right-3.5 sm:h-4 sm:w-4"
                            aria-hidden="true"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Email (Optional for Off-Site Confirmation) & Notes Row */}
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-4">
                      <div className="min-w-0">
                        <label
                          htmlFor="reserve-email"
                          className="mb-1 block text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#9BB0A3] sm:mb-1.5 sm:text-[10px] sm:tracking-[0.2em]"
                        >
                          Email (Optional)
                        </label>
                        <input
                          id="reserve-email"
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="For email confirmation"
                          className="min-h-[40px] w-full rounded-xl border border-[#FAF6EC]/12 bg-[#061009] px-3.5 py-2 text-xs text-[#FAF6EC] placeholder-[#6B8275] transition focus:border-[#DFB96F]/65 focus:outline-none focus:ring-2 focus:ring-[#DFB96F]/25 sm:min-h-[44px] sm:px-4 sm:py-2.5 sm:text-sm"
                        />
                      </div>

                      <div className="min-w-0">
                        <label
                          htmlFor="reserve-notes"
                          className="mb-1 block text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#9BB0A3] sm:mb-1.5 sm:text-[10px] sm:tracking-[0.2em]"
                        >
                          Notes &amp; Pre-Orders
                        </label>
                        <input
                          id="reserve-notes"
                          type="text"
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          placeholder="e.g. Veranda seat, 1 Cansi..."
                          className="min-h-[40px] w-full rounded-xl border border-[#FAF6EC]/12 bg-[#061009] px-3.5 py-2 text-xs text-[#FAF6EC] placeholder-[#6B8275] transition focus:border-[#DFB96F]/65 focus:outline-none focus:ring-2 focus:ring-[#DFB96F]/25 sm:min-h-[44px] sm:px-4 sm:py-2.5 sm:text-sm"
                        />
                      </div>
                    </div>

                    {/* Anti-spam bot honeypot (hidden from human visitors) */}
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

                    {/* Primary Instant Booking CTA -> Sends Live to Owner Dashboard */}
                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex h-[44px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-full bg-gradient-to-r from-[#E8C983] via-[#DFB96F] to-[#C89B49] px-5 text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#08130B] shadow-[0_12px_28px_-8px_rgba(223,185,111,0.5)] transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FAF6EC] disabled:opacity-60 sm:h-[46px] sm:rounded-xl"
                    >
                      <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{submitting ? 'Confirming Request…' : 'Reserve Table Now'}</span>
                    </button>

                    <p className="text-center text-[11px] text-[#8DA496]">
                      Sent straight to our Tagaytay desk · Confirmation sent via SMS or Email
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
