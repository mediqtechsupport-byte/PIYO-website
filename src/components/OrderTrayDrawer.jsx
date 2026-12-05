import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import {
  X,
  Plus,
  Minus,
  Trash2,
  Copy,
  Check,
  MessageSquare,
  Phone,
  ShoppingBag,
  Printer,
  QrCode,
  ChefHat,
  Loader2,
  ExternalLink,
  Bike,
  Store,
  UtensilsCrossed,
  MapPin,
  Clock,
  Tag,
  Smartphone,
  Wallet,
  Landmark,
  ShieldCheck,
  Navigation,
  Search,
} from 'lucide-react';
import { RESTAURANT_INFO } from '../data/menuData';
import { formatPeso } from '../utils/hours';
import { ReceiptPrinter } from '@/components/ui/receipt-printer';
import { DeliveryTrackerMap } from '@/components/DeliveryTrackerMap';
import {
  createOrder,
  getOrderById,
  addSavedCustomerOrderId,
  subscribeToOrderUpdates,
  getOrderStatusDisplay,
  getOrderSteps,
  getOrderGrandTotal,
  calculateOrderTotals,
  getPaymentMethodConfig,
  getPaymentMethodLabel,
  DELIVERY_ZONES,
  TAGAYTAY_QUICK_PLACES,
  inferDeliveryZoneForCoords,
  ONLINE_PAYMENT_METHODS,
  ONLINE_PROMOS,
  SCHEDULE_SLOTS,
  IS_CLOUD_API_ENABLED,
} from '@/services/orderService';

const PAYMENT_ICONS = {
  GCash: Smartphone,
  Maya: Wallet,
  QRPh: QrCode,
  BankTransfer: Landmark,
};

export function OrderTrayDrawer({
  isOpen,
  onClose,
  onBrowseMenu,
  items,
  onUpdateQty,
  onRemoveItem,
  onClear,
  activeTable = null,
  deliveryPrefs,
  onUpdateDeliveryPrefs,
  onOrderCreated,
  trackedOrders = [],
  onDismissTrackedOrder,
}) {
  const rawOrderType =
    deliveryPrefs?.orderType || (activeTable ? 'Dine-In' : 'Delivery');
  const orderType =
    !activeTable && rawOrderType === 'Dine-In' ? 'Delivery' : rawOrderType;
  const zoneId = deliveryPrefs?.zoneId || DELIVERY_ZONES[0].id;
  const deliveryAddress = deliveryPrefs?.address || '';
  const deliveryLandmark = deliveryPrefs?.landmark || '';
  const recipientName =
    deliveryPrefs?.recipientName || (activeTable ? `Table #${activeTable}` : '');
  const phone = deliveryPrefs?.phone || '';
  const paymentMethod = ONLINE_PAYMENT_METHODS.some(
    (m) => m.id === deliveryPrefs?.paymentMethod
  )
    ? deliveryPrefs.paymentMethod
    : 'GCash';
  const scheduledFor = deliveryPrefs?.scheduledFor || SCHEDULE_SLOTS[0];

  const [notes, setNotes] = useState('');
  const [paymentRef, setPaymentRef] = useState('');
  const [localPromoCode, setLocalPromoCode] = useState('');
  const [promoInput, setPromoInput] = useState('');
  const [promoFeedback, setPromoFeedback] = useState('');
  const appliedPromoCode = deliveryPrefs?.promoCode ?? localPromoCode;
  const setAppliedPromoCode = (code) => {
    setLocalPromoCode(code);
    patchPrefs({ promoCode: code });
  };
  const [copied, setCopied] = useState(false);
  const [copiedAccount, setCopiedAccount] = useState(false);
  const [paymentQrDataUrl, setPaymentQrDataUrl] = useState('');
  const [isTrackerModalOpen, setIsTrackerModalOpen] = useState(false);
  const [trackerTab, setTrackerTab] = useState('map'); // 'map' | 'receipt'
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [liveOrder, setLiveOrder] = useState(null);
  const [isSearchingAddress, setIsSearchingAddress] = useState(false);
  const [addressSearchHint, setAddressSearchHint] = useState('');
  const [liveRouteMetrics, setLiveRouteMetrics] = useState(() =>
    typeof deliveryPrefs?.routeDistanceKm === 'number'
      ? { distanceKm: deliveryPrefs.routeDistanceKm, isLiveOsrm: false }
      : null
  );

  const handleLocateTypedAddress = async () => {
    const query = deliveryAddress.trim();
    if (!query || isSearchingAddress) return;
    setIsSearchingAddress(true);
    setAddressSearchHint('');
    try {
      // Wide viewbox spanning all of Metro Manila, Cavite, Laguna, Tagaytay & Northern Batangas
      const viewbox = '120.78,14.80,121.20,13.98';
      const hasExplicitRegion =
        /manila|makati|bgc|bonifacio|taguig|pasay|pasig|ortigas|mandaluyong|quezon|\bqc\b|alabang|muntinlupa|paranaque|parañaque|las\s*pinas|las\s*piñas|san\s*juan|marikina|caloocan|malabon|navotas|valenzuela|pateros|moa|mall of asia|greenbelt|glorietta|megamall|rockwell|eastwood|binondo|intramuros|ermita|malate|nuvali|sta\.?\s*rosa|santa\s*rosa|silang|dasmarinas|dasmariñas|imus|bacoor|cavite|laguna|batangas|tagaytay|alfonso|mendez|laurel|nasugbu/i.test(
          query
        );

      const candidates = hasExplicitRegion
        ? [`${query}, Philippines`]
        : [
            `${query}, Philippines`,
            `${query}, Metro Manila, Philippines`,
            `${query}, Tagaytay, Cavite, Philippines`,
          ];

      let hit = null;
      for (const candidate of candidates) {
        const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=ph&viewbox=${viewbox}&q=${encodeURIComponent(
          candidate
        )}`;
        const res = await fetch(url, { headers: { Accept: 'application/json' } });
        const data = res.ok ? await res.json() : [];
        if (Array.isArray(data) && data[0]?.lat && data[0]?.lon) {
          hit = data[0];
          break;
        }
      }

      if (hit) {
        const nextLat = parseFloat(hit.lat);
        const nextLng = parseFloat(hit.lon);
        const matchedZone = inferDeliveryZoneForCoords(nextLat, nextLng);
        patchPrefs({
          lat: nextLat,
          lng: nextLng,
          zoneId: matchedZone.id,
        });
        setAddressSearchHint(`Pinned live · ${matchedZone.shortName}`);
      } else {
        setAddressSearchHint('Location not found — tap or drag the red pin on the map.');
      }
    } catch {
      setAddressSearchHint('Could not reach map search — tap or drag the red pin.');
    } finally {
      setIsSearchingAddress(false);
    }
  };

  const patchPrefs = (partial) => {
    if (onUpdateDeliveryPrefs) {
      onUpdateDeliveryPrefs(partial);
    }
  };

  useEffect(() => {
    if (!isOpen) {
      setIsTrackerModalOpen(false);
      setSubmitError('');
      setPromoFeedback('');
    }
  }, [isOpen]);

  const closeTrackerAndDrawer = () => {
    setIsTrackerModalOpen(false);
    onClose();
  };

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (isTrackerModalOpen) closeTrackerAndDrawer();
      else onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isTrackerModalOpen, onClose]);

  // Live-track kitchen & rider GPS updates while the tracker modal is open
  useEffect(() => {
    if (!isTrackerModalOpen || !liveOrder?.id) return undefined;
    let active = true;
    const refresh = async () => {
      try {
        const latest = await getOrderById(liveOrder.id);
        if (active && latest) {
          setLiveOrder(latest);
        }
      } catch {
        // Keep last known status
      }
    };
    const unsubscribe = subscribeToOrderUpdates(refresh, 1500);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [isTrackerModalOpen, liveOrder?.id]);

  const subtotal = useMemo(
    () => items.reduce((sum, entry) => sum + entry.unitPrice * entry.quantity, 0),
    [items]
  );

  const pricing = useMemo(
    () =>
      calculateOrderTotals({
        subtotal,
        orderType,
        zoneId,
        promoCode: appliedPromoCode,
        distanceKm: liveRouteMetrics?.distanceKm ?? deliveryPrefs?.routeDistanceKm,
        lat: deliveryPrefs?.lat,
        lng: deliveryPrefs?.lng,
      }),
    [
      subtotal,
      orderType,
      zoneId,
      appliedPromoCode,
      liveRouteMetrics?.distanceKm,
      deliveryPrefs?.routeDistanceKm,
      deliveryPrefs?.lat,
      deliveryPrefs?.lng,
    ]
  );

  const activePayment = useMemo(
    () => getPaymentMethodConfig(paymentMethod),
    [paymentMethod]
  );

  // Generate crisp scannable Payment QR code for GCash / Maya / QR Ph / Bank Transfer
  useEffect(() => {
    if (!isOpen || items.length === 0) return undefined;
    let alive = true;
    const qrPayload = [
      `PIYO-PAY|${activePayment.id}`,
      `MERCHANT:${activePayment.accountName}`,
      `ACCT:${activePayment.accountNumber.replace(/\s+/g, '')}`,
      `AMT:PHP${pricing.total}`,
      `BRANCH:TAGAYTAY-KM64`,
    ].join('|');

    QRCode.toDataURL(qrPayload, {
      width: 240,
      margin: 1,
      color: { dark: '#08130B', light: '#FAF6EC' },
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
  }, [isOpen, items.length, activePayment, pricing.total]);

  if (!isOpen) return null;

  const isDelivery = orderType === 'Delivery';

  const receiptItems = items.map((entry) => {
    const metaParts = [];
    if (entry.variantLabel && entry.variantLabel !== 'Standard') {
      metaParts.push(entry.variantLabel);
    }
    if (entry.addons?.length > 0) {
      metaParts.push(`+ ${entry.addons.map((a) => a.label).join(', ')}`);
    }
    return {
      name: entry.dish.name,
      qty: entry.quantity,
      price: entry.unitPrice,
      meta: metaParts.length > 0 ? metaParts.join(' · ') : undefined,
    };
  });

  const applyVoucherCode = (rawCode) => {
    const cleaned = rawCode.trim().toUpperCase();
    if (!cleaned) {
      setAppliedPromoCode('');
      setPromoFeedback('');
      return;
    }
    const promo = ONLINE_PROMOS[cleaned];
    if (!promo) {
      setPromoFeedback('Invalid code. Try PIYO10 or TAGAYTAY.');
      return;
    }
    if (subtotal < promo.minSubtotal) {
      setPromoFeedback(
        `${promo.code} requires at least ${formatPeso(promo.minSubtotal)} food subtotal.`
      );
      return;
    }
    setAppliedPromoCode(promo.code);
    setPromoInput('');
    setPromoFeedback(`${promo.code} applied (${promo.label})!`);
  };

  const handleCopyAccountNumber = async () => {
    try {
      await navigator.clipboard.writeText(
        activePayment.accountNumber.replace(/\s+/g, '')
      );
      setCopiedAccount(true);
      setTimeout(() => setCopiedAccount(false), 2000);
    } catch {
      setCopiedAccount(false);
    }
  };

  const handlePlaceOrderAndTrack = async () => {
    if (items.length === 0 || isSubmitting) return;

    // Validate required customer details for online Delivery & Pick-up orders
    if (orderType !== 'Dine-In') {
      if (!recipientName.trim()) {
        setSubmitError(
          isDelivery
            ? 'Please enter your name so our rider knows who to ask for.'
            : 'Please enter your name for your counter pick-up order.'
        );
        return;
      }
      if (!phone.trim() || phone.replace(/\D/g, '').length < 10) {
        setSubmitError(
          isDelivery
            ? 'Please enter a valid 11-digit mobile number for rider updates.'
            : 'Please enter a valid 11-digit mobile number so we can notify you when your pick-up bag is ready.'
        );
        return;
      }
      if (isDelivery && !deliveryAddress.trim()) {
        setSubmitError(
          'Please enter your delivery address (house, condo, office, or hotel).'
        );
        return;
      }
    }

    // Online payment is mandatory for all online Delivery & Pickup orders (cashless only)
    if (orderType !== 'Dine-In' && paymentRef.trim().length < 4) {
      setSubmitError(
        `Online payment only — please enter your ${activePayment.label} reference # (min. 4 characters) after paying ${formatPeso(pricing.total)}.`
      );
      return;
    }

    setIsSubmitting(true);
    setSubmitError('');
    try {
      const created = await createOrder({
        orderType,
        tableNumber:
          orderType === 'Dine-In'
            ? activeTable ||
              (recipientName.toLowerCase().includes('table')
                ? recipientName.trim()
                : null)
            : null,
        customer:
          recipientName.trim() || (activeTable ? `Table #${activeTable}` : ''),
        phone: phone.trim() || undefined,
        deliveryZoneId: isDelivery ? pricing.zone.id : undefined,
        deliveryZone: isDelivery ? pricing.zone.name : undefined,
        deliveryAddress: isDelivery ? deliveryAddress.trim() : undefined,
        deliveryLandmark: isDelivery
          ? deliveryLandmark.trim() || undefined
          : undefined,
        deliveryLat: isDelivery
          ? typeof deliveryPrefs?.lat === 'number'
            ? deliveryPrefs.lat
            : pricing.zone.lat
          : undefined,
        deliveryLng: isDelivery
          ? typeof deliveryPrefs?.lng === 'number'
            ? deliveryPrefs.lng
            : pricing.zone.lng
          : undefined,
        deliveryEta: isDelivery ? pricing.zone.eta : '15–20 min',
        deliveryFee: pricing.deliveryFee,
        discountAmount: pricing.discountAmount,
        promoCode: pricing.appliedPromo?.code,
        total: pricing.total,
        paymentMethod,
        paymentRef: paymentRef.trim() || undefined,
        scheduledFor,
        notes: notes.trim(),
        items: receiptItems,
        subtotal,
      });
      setLiveOrder(created);
      setTrackerTab(created.orderType === 'Delivery' ? 'map' : 'receipt');
      addSavedCustomerOrderId(created.id);
      onOrderCreated?.(created);
      onClear();
      setNotes('');
      setPaymentRef('');
      setAppliedPromoCode('');
      setPromoFeedback('');
      setIsTrackerModalOpen(true);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Could not reach kitchen server. You can still send via SMS.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const printedOrderNo = liveOrder?.orderNumber ?? null;

  const buildOrderSummaryFromSnapshot = (order) => {
    const grandTotal = getOrderGrandTotal(order);
    const payLabel = getPaymentMethodLabel(order.paymentMethod);
    const lines = [
      `PIYO Grill & Restaurant — Online ${order.orderType} Order`,
      `Order Ref: #${String(order.orderNumber).padStart(4, '0')}`,
      order.customer ? `Customer: ${order.customer}` : null,
      order.phone ? `Mobile: ${order.phone}` : null,
      order.deliveryZone ? `Area: ${order.deliveryZone}` : null,
      order.deliveryAddress ? `Address: ${order.deliveryAddress}` : null,
      order.deliveryLandmark ? `Landmark: ${order.deliveryLandmark}` : null,
      order.scheduledFor ? `Schedule: ${order.scheduledFor}` : null,
      `Payment: ${payLabel}${order.paymentRef ? ` (Ref: ${order.paymentRef})` : ' (Online)'}`,
      '---',
      ...order.items.map(
        (it) =>
          `${it.qty}x ${it.name}${it.meta ? ` (${it.meta})` : ''} — ${formatPeso(
            it.price * it.qty
          )}`
      ),
      '---',
      `Subtotal: ${formatPeso(order.subtotal)}`,
      order.orderType === 'Delivery'
        ? `Delivery Fee: ${formatPeso(order.deliveryFee || 0)}`
        : null,
      order.discountAmount
        ? `Voucher (${order.promoCode || 'Promo'}): -${formatPeso(order.discountAmount)}`
        : null,
      `Paid Total: ${formatPeso(grandTotal)}`,
      order.notes ? `Notes: ${order.notes}` : null,
    ].filter(Boolean);

    return lines.join('\n');
  };

  const buildSummaryText = (orderNumber = printedOrderNo) => {
    if (isTrackerModalOpen && liveOrder) {
      return buildOrderSummaryFromSnapshot(liveOrder);
    }
    const lines = [
      `PIYO Grill & Restaurant — Online ${orderType} Order`,
      orderNumber ? `Order Ref: #${String(orderNumber).padStart(4, '0')}` : null,
      recipientName.trim() ? `Customer: ${recipientName.trim()}` : null,
      phone.trim() ? `Mobile: ${phone.trim()}` : null,
      isDelivery ? `Area: ${pricing.zone.name}` : null,
      isDelivery && deliveryAddress.trim()
        ? `Address: ${deliveryAddress.trim()}`
        : null,
      isDelivery && deliveryLandmark.trim()
        ? `Landmark: ${deliveryLandmark.trim()}`
        : null,
      `Schedule: ${scheduledFor}`,
      `Payment: ${activePayment.label}${
        paymentRef.trim() ? ` (Ref: ${paymentRef.trim()})` : ''
      }`,
      '---',
      ...items.map((entry) => {
        const addonsStr =
          entry.addons?.length > 0
            ? ` (+ ${entry.addons.map((a) => a.label).join(', ')})`
            : '';
        return `${entry.quantity}x ${entry.dish.name} [${entry.variantLabel}]${addonsStr} — ${formatPeso(
          entry.unitPrice * entry.quantity
        )}`;
      }),
      '---',
      `Subtotal: ${formatPeso(subtotal)}`,
      isDelivery
        ? `Delivery Fee (${pricing.deliveryDistanceKm} km): ${formatPeso(pricing.deliveryFee)}`
        : null,
      pricing.discountAmount > 0
        ? `Voucher (${pricing.appliedPromo?.code}): -${formatPeso(pricing.discountAmount)}`
        : null,
      `Total: ${formatPeso(pricing.total)}`,
      notes.trim() ? `Notes: ${notes.trim()}` : null,
    ].filter(Boolean);

    return lines.join('\n');
  };

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(buildSummaryText());
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const smsHref = `sms:${RESTAURANT_INFO.mobileTel}?body=${encodeURIComponent(
    buildSummaryText()
  )}`;

  return createPortal(
    <div
      className="piyo-backdrop-in fixed inset-0 z-[55] flex justify-end bg-[#08130B]/65 backdrop-blur-xs"
      onClick={onClose}
      onWheel={(e) => e.stopPropagation()}
      role="dialog"
      aria-modal="true"
      aria-label="Order and table tray"
    >
      <div
        className="piyo-drawer-in flex h-full w-full max-w-md flex-col bg-[#FAF6EC] text-[#1D231E] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#DFB96F]/20 bg-[#0D1C11] px-5 py-4 text-[#FAF6EC]">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-[#DFB96F]/15 text-[#DFB96F] ring-1 ring-[#DFB96F]/35">
              {isDelivery ? (
                <Bike className="h-4 w-4" aria-hidden="true" />
              ) : orderType === 'Pickup' ? (
                <Store className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              )}
            </span>
            <div>
              <h3 className="font-serif text-xl font-semibold leading-tight">
                {isDelivery
                  ? 'PIYO Online Delivery'
                  : orderType === 'Pickup'
                  ? 'Online Pick-up Checkout'
                  : 'My Order & Table Tray'}
              </h3>
              <p className="text-[11px] text-[#CDD9D0]">
                {isDelivery
                  ? `${pricing.zone.shortName} · Est. ${pricing.zone.eta} · Cashless`
                  : orderType === 'Pickup'
                  ? 'Ready in 15–20 min at Km. 64 · Cashless'
                  : 'Send directly to PIYO kitchen counter'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-[#FAF6EC]/80 hover:bg-white/10"
            aria-label="Close tray"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {/* Active Placed Orders Live Rider Map & Kitchen Status Cards */}
          {trackedOrders.length > 0 && (
            <div className="mb-5 space-y-3">
              {trackedOrders.length > 1 && (
                <div className="flex items-center justify-between rounded-xl border border-[#0D1C11]/15 bg-[#EFE6D2] px-3.5 py-2 text-xs">
                  <span className="font-bold uppercase tracking-wider text-[#08130B]">
                    Active Orders ({trackedOrders.length})
                  </span>
                  <span className="font-serif text-sm font-bold text-[#08130B]">
                    Combined:{' '}
                    {formatPeso(
                      trackedOrders.reduce((sum, o) => sum + getOrderGrandTotal(o), 0)
                    )}
                  </span>
                </div>
              )}

              {trackedOrders.map((ord) => {
                const statusInfo = getOrderStatusDisplay(ord);
                const steps = getOrderSteps(ord.orderType);
                const orderNo = String(ord.orderNumber).padStart(4, '0');
                const isDeliveryOrder = ord.orderType === 'Delivery';
                const isOnTheWay = ord.status === 'out_for_delivery';
                const isReady = ord.status === 'ready';
                const isCompleted = ord.status === 'completed';
                const isCancelled = ord.status === 'cancelled';
                const grandTotal = getOrderGrandTotal(ord);
                const payLabel = getPaymentMethodLabel(ord.paymentMethod);

                return (
                  <div
                    key={ord.id}
                    className={`overflow-hidden rounded-2xl border shadow-md ${
                      isOnTheWay || isReady || isCompleted
                        ? 'border-emerald-500/60 bg-emerald-950 text-emerald-50'
                        : 'border-[#DFB96F]/40 bg-[#08130B] text-[#FAF6EC]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 px-4 pt-3.5 pb-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`h-2 w-2 rounded-full ${
                              isCancelled
                                ? 'bg-red-400'
                                : isOnTheWay || isReady || isCompleted
                                ? 'bg-emerald-400'
                                : 'animate-pulse bg-[#DFB96F]'
                            }`}
                          />
                          <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#DFB96F]">
                            Order #{orderNo} · {ord.orderType}
                          </span>
                          <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-emerald-200 ring-1 ring-emerald-400/30">
                            Paid · {payLabel}
                          </span>
                        </div>
                        <h4 className="mt-1 font-serif text-lg font-semibold leading-tight">
                          {statusInfo.customerLabel}
                        </h4>
                        <p className="mt-0.5 text-[11px] text-[#B7C7BD]">
                          {statusInfo.customerHint}
                        </p>
                      </div>

                      {onDismissTrackedOrder && (
                        <button
                          type="button"
                          onClick={() => onDismissTrackedOrder(ord.id)}
                          className="rounded-full p-1 text-[#9BB0A1] transition hover:bg-white/10 hover:text-white"
                          aria-label={`Dismiss order #${orderNo}`}
                          title="Dismiss this order card"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Live Progress Bar */}
                    {!isCancelled && (
                      <div
                        className={`grid gap-1.5 px-4 pb-3 ${
                          steps.length === 5 ? 'grid-cols-5' : 'grid-cols-4'
                        }`}
                      >
                        {steps.map((step, i) => {
                          const reached = statusInfo.stepIndex >= i;
                          return (
                            <div key={step.key} className="space-y-1">
                              <div
                                className={`h-1.5 rounded-full transition-colors ${
                                  reached
                                    ? isOnTheWay || isReady || isCompleted
                                      ? 'bg-emerald-400'
                                      : 'bg-[#DFB96F]'
                                    : 'bg-white/15'
                                }`}
                              />
                              <p
                                className={`truncate text-[8.5px] font-bold uppercase tracking-wider ${
                                  reached
                                    ? isOnTheWay || isReady || isCompleted
                                      ? 'text-emerald-300'
                                      : 'text-[#DFB96F]'
                                    : 'text-[#809487]'
                                }`}
                              >
                                {step.label}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Inline Mini Live Rider Map for Active Delivery Orders */}
                    {isDeliveryOrder && !isCancelled && (
                      <div className="px-3 pb-3">
                        <DeliveryTrackerMap order={ord} variant="live" />
                      </div>
                    )}

                    {/* Ordered Dishes Summary & Actions */}
                    <div className="border-t border-white/10 bg-black/20 px-4 py-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-[#B7C7BD]">
                          {ord.items.reduce((s, it) => s + it.qty, 0)} items ·{' '}
                          {ord.paymentRef ? `Ref #${ord.paymentRef}` : payLabel}
                        </span>
                        <span className="font-serif text-base font-bold text-[#FAF6EC]">
                          {formatPeso(grandTotal)}
                        </span>
                      </div>
                      <div className="mt-2.5 flex items-center gap-2">
                        {isDeliveryOrder && (
                          <button
                            type="button"
                            onClick={() => {
                              setLiveOrder(ord);
                              setTrackerTab('map');
                              setIsTrackerModalOpen(true);
                            }}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#DFB96F] px-3 py-1.5 text-[11px] font-bold text-[#08130B] transition hover:bg-[#E7C88B]"
                          >
                            <Navigation className="h-3.5 w-3.5" />
                            <span>Full Live Map</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setLiveOrder(ord);
                            setTrackerTab('receipt');
                            setIsTrackerModalOpen(true);
                          }}
                          className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                            isDeliveryOrder
                              ? 'border border-white/20 bg-white/10 text-[#FAF6EC] hover:bg-white/20'
                              : 'flex-1 bg-[#DFB96F] text-[#08130B] hover:bg-[#E7C88B]'
                          }`}
                        >
                          <Printer className="h-3.5 w-3.5" />
                          <span>Receipt</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {items.length === 0 ? (
            <div
              className={`flex flex-col items-center justify-center text-center ${
                trackedOrders.length > 0
                  ? 'rounded-2xl border border-dashed border-[#0D1C11]/20 bg-white/55 px-4 py-7'
                  : 'h-full'
              }`}
            >
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#E5EDE7] text-[#0D1C11]">
                <Bike className="h-5 w-5" />
              </div>
              <p className="font-serif text-xl font-semibold text-[#0D1C11]">
                {trackedOrders.length > 0
                  ? 'Want to order more?'
                  : 'Your delivery cart is empty'}
              </p>
              <p className="mt-1 max-w-xs text-xs text-[#4B5E50]">
                {trackedOrders.length > 0
                  ? 'Your live rider map stays tracked above. Browse the menu anytime to add extra rice, coolers, or desserts.'
                  : 'Order Bacolod Cansi, Chicken Inasal, Crispy Pata, or shakes online with live rider tracking in Tagaytay & Metro Manila.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (onBrowseMenu) onBrowseMenu();
                }}
                className="mt-4 rounded-full bg-[#0D1C11] px-5 py-2.5 text-xs font-bold text-[#FAF6EC] transition hover:bg-[#152517]"
              >
                Browse Online Menu
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* QR Table Banner (when opened via ?table=5) */}
              {activeTable && (
                <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#DFB96F]/55 bg-[#08130B] px-3.5 py-2.5 text-xs text-[#FAF6EC]">
                  <span className="inline-flex items-center gap-2 font-semibold">
                    <QrCode className="h-4 w-4 text-[#DFB96F]" />
                    <span>
                      Checked in at <strong className="text-[#DFB96F]">Table #{activeTable}</strong>
                    </span>
                  </span>
                  <span className="rounded-full bg-[#DFB96F]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#DFB96F]">
                    QR Active
                  </span>
                </div>
              )}

              {/* Foodpanda-Style Fulfillment Mode Toggle (Delivery & Pick-up online; Dine-In only when scanning a table QR) */}
              <div
                className={`grid gap-1.5 rounded-2xl bg-[#E8DEC8]/80 p-1 ${
                  activeTable ? 'grid-cols-3' : 'grid-cols-2'
                }`}
              >
                {[
                  { id: 'Delivery', label: 'Delivery', icon: Bike },
                  { id: 'Pickup', label: 'Pick-up', icon: Store },
                  ...(activeTable
                    ? [{ id: 'Dine-In', label: 'Dine-In', icon: UtensilsCrossed }]
                    : []),
                ].map((mode) => {
                  const Icon = mode.icon;
                  const active = orderType === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => {
                        patchPrefs({ orderType: mode.id });
                        setSubmitError('');
                      }}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
                        active
                          ? 'bg-[#0D1C11] text-[#FAF6EC] shadow-xs'
                          : 'text-[#394A3E] hover:text-[#0D1C11]'
                      }`}
                    >
                      <Icon
                        className={`h-3.5 w-3.5 ${
                          active ? 'text-[#DFB96F]' : 'text-[#5A6D5F]'
                        }`}
                        aria-hidden="true"
                      />
                      <span>{mode.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Line Items */}
              <div className="space-y-2.5">
                {items.map((entry) => (
                  <div
                    key={entry.key}
                    className="flex gap-3 rounded-2xl border border-[#0D1C11]/12 bg-white/85 p-3 shadow-2xs"
                  >
                    <img
                      src={entry.dish.image}
                      alt={entry.dish.name}
                      className="h-16 w-16 shrink-0 rounded-xl object-cover"
                    />
                    <div className="flex flex-1 flex-col justify-between">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="text-sm font-bold text-[#0D1C11]">
                            {entry.dish.name}
                          </h4>
                          <p className="text-[11px] text-[#4B5E50]">
                            {entry.variantLabel}
                            {entry.addons?.length > 0 &&
                              ` · + ${entry.addons.map((a) => a.label).join(', ')}`}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(entry.key)}
                          className="text-[#7A887E] hover:text-red-700"
                          aria-label={`Remove ${entry.dish.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="mt-2 flex items-center justify-between">
                        <div className="inline-flex items-center rounded-full border border-[#0D1C11]/20 bg-[#FAF6EC] px-1 py-0.5">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(entry.key, entry.quantity - 1)}
                            className="rounded-full p-1 text-[#0D1C11] hover:bg-[#E5EDE7]"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-6 text-center text-xs font-bold text-[#0D1C11]">
                            {entry.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(entry.key, entry.quantity + 1)}
                            className="rounded-full p-1 text-[#0D1C11] hover:bg-[#E5EDE7]"
                            aria-label="Increase quantity"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                        <span className="text-sm font-bold text-[#0D1C11]">
                          {formatPeso(entry.unitPrice * entry.quantity)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Delivery Route Preview + Address / Contact Form */}
              <div className="space-y-2.5 rounded-2xl border border-[#0D1C11]/14 bg-white/85 p-3.5 shadow-2xs">
                <div className="flex items-center justify-between">
                  <p className="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#0D1C11]">
                    <MapPin className="h-3.5 w-3.5 text-[#B08334]" aria-hidden="true" />
                    <span>
                      {isDelivery
                        ? 'Delivery Route & Address'
                        : orderType === 'Pickup'
                        ? 'Pickup Details'
                        : 'Table & Guest Details'}
                    </span>
                  </p>
                  <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#5A6D5F]">
                    <Clock className="h-3 w-3 text-[#B08334]" aria-hidden="true" />
                    {isDelivery ? pricing.zone.eta : '15–20 min'}
                  </span>
                </div>

                {isDelivery && (
                  <>
                    <DeliveryTrackerMap
                      variant="preview"
                      interactive
                      zoneId={zoneId}
                      lat={deliveryPrefs?.lat}
                      lng={deliveryPrefs?.lng}
                      destinationLabel={deliveryAddress}
                      onPinChange={({ lat: nextLat, lng: nextLng, zoneId: nextZoneId, address }) => {
                        patchPrefs({
                          lat: nextLat,
                          lng: nextLng,
                          zoneId: nextZoneId,
                          ...(address ? { address } : {}),
                        });
                        if (submitError) setSubmitError('');
                      }}
                      onRouteMetricsChange={({ distanceKm, isLiveOsrm }) => {
                        setLiveRouteMetrics({ distanceKm, isLiveOsrm });
                        if (isLiveOsrm && deliveryPrefs?.routeDistanceKm !== distanceKm) {
                          patchPrefs({ routeDistanceKm: distanceKm });
                        }
                      }}
                    />

                    {/* Live PH Per-Km Motorcycle Delivery Rate Summary */}
                    <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-xl border border-[#0D1C11]/12 bg-[#FAF6EC] px-3 py-2 text-[10.5px]">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#33483A]">
                        <span
                          className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                            liveRouteMetrics?.isLiveOsrm
                              ? 'bg-emerald-500'
                              : 'bg-[#B08334]'
                          }`}
                          aria-hidden="true"
                        />
                        <span>
                          {pricing.feeBreakdown.rateLabel} ·{' '}
                          <strong className="tabular-nums text-[#0D1C11]">
                            {pricing.deliveryDistanceKm} km
                          </strong>
                        </span>
                      </span>
                      <span className="font-mono font-bold tabular-nums text-[#0D1C11]">
                        {formatPeso(pricing.feeBreakdown.totalFee)}
                      </span>
                    </div>

                    <div>
                      <label
                        htmlFor="checkout-zone"
                        className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#5A6D5F]"
                      >
                        Delivery Area (Tagaytay &amp; Metro Manila)
                      </label>
                      <select
                        id="checkout-zone"
                        value={zoneId}
                        onChange={(e) => {
                          const nextZone = DELIVERY_ZONES.find((z) => z.id === e.target.value);
                          patchPrefs({
                            zoneId: e.target.value,
                            ...(nextZone
                              ? {
                                  lat: nextZone.lat,
                                  lng: nextZone.lng,
                                  routeDistanceKm: nextZone.distanceKm,
                                }
                              : {}),
                          });
                        }}
                        className="w-full rounded-xl border border-[#0D1C11]/18 bg-[#FAF6EC] px-3 py-2 text-xs font-semibold text-[#0D1C11] focus:border-[#0D1C11] focus:outline-none"
                      >
                        {DELIVERY_ZONES.map((z) => (
                          <option key={z.id} value={z.id}>
                            {z.shortName} (~{z.distanceKm} km · {z.eta}) · ~{formatPeso(z.fee)}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="checkout-address"
                        className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#5A6D5F]"
                      >
                        Full Delivery Address *
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          id="checkout-address"
                          type="text"
                          value={deliveryAddress}
                          onChange={(e) => {
                            patchPrefs({ address: e.target.value });
                            if (submitError) setSubmitError('');
                            if (addressSearchHint) setAddressSearchHint('');
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              void handleLocateTypedAddress();
                            }
                          }}
                          placeholder="Tagaytay or Metro Manila address (e.g. BGC, Makati, Wind Residences)"
                          className="min-w-0 flex-1 rounded-xl border border-[#0D1C11]/18 bg-[#FAF6EC] px-3 py-2 text-xs text-[#1D231E] placeholder-[#718275] focus:border-[#0D1C11] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleLocateTypedAddress}
                          disabled={isSearchingAddress || !deliveryAddress.trim()}
                          title="Find & pin this address live on the map"
                          className="inline-flex h-[34px] shrink-0 items-center gap-1 rounded-xl border border-[#0D1C11]/20 bg-[#0D1C11] px-2.5 text-[11px] font-bold text-[#FAF6EC] transition hover:bg-[#19301F] disabled:opacity-45"
                        >
                          {isSearchingAddress ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#DFB96F]" />
                          ) : (
                            <Search className="h-3.5 w-3.5 text-[#DFB96F]" />
                          )}
                          <span>Pin</span>
                        </button>
                      </div>
                      {addressSearchHint && (
                        <p className="mt-1 text-[10.5px] font-medium text-[#4D6354]">
                          {addressSearchHint}
                        </p>
                      )}
                      <div className="mt-1.5 flex items-center gap-1 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                        {TAGAYTAY_QUICK_PLACES.map((place) => (
                          <button
                            key={place.id}
                            type="button"
                            onClick={() => {
                              patchPrefs({
                                address: place.address,
                                zoneId: place.zoneId,
                                lat: place.lat,
                                lng: place.lng,
                              });
                              setAddressSearchHint(`Pinned live · ${place.name}`);
                              if (submitError) setSubmitError('');
                            }}
                            className="shrink-0 whitespace-nowrap rounded-full border border-[#0D1C11]/15 bg-[#FAF6EC] px-2.5 py-0.5 text-[10px] font-semibold text-[#1D2E22] transition hover:border-[#B08334] hover:bg-[#EFE5CF]"
                          >
                            {place.name}
                          </button>
                        ))}
                      </div>
                    </div>

                    <input
                      type="text"
                      value={deliveryLandmark}
                      onChange={(e) => patchPrefs({ landmark: e.target.value })}
                      placeholder="Landmark / Lobby / Gate color (optional)"
                      className="w-full rounded-xl border border-[#0D1C11]/15 bg-[#FAF6EC] px-3 py-2 text-xs text-[#1D231E] placeholder-[#718275] focus:border-[#0D1C11] focus:outline-none"
                    />
                  </>
                )}

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={recipientName}
                    onChange={(e) => {
                      patchPrefs({ recipientName: e.target.value });
                      if (submitError) setSubmitError('');
                    }}
                    placeholder={
                      isDelivery
                        ? 'Your Full Name *'
                        : orderType === 'Pickup'
                        ? 'Your Full Name *'
                        : 'Your Name or Table #'
                    }
                    className="w-full rounded-xl border border-[#0D1C11]/18 bg-[#FAF6EC] px-3 py-2 text-xs text-[#1D231E] placeholder-[#718275] focus:border-[#0D1C11] focus:outline-none"
                  />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => {
                      patchPrefs({ phone: e.target.value });
                      if (submitError) setSubmitError('');
                    }}
                    placeholder={
                      orderType !== 'Dine-In'
                        ? 'Mobile # (09XX...) *'
                        : 'Mobile # (optional)'
                    }
                    className="w-full rounded-xl border border-[#0D1C11]/18 bg-[#FAF6EC] px-3 py-2 text-xs text-[#1D231E] placeholder-[#718275] focus:border-[#0D1C11] focus:outline-none"
                  />
                </div>
                {orderType !== 'Dine-In' && (
                  <p className="flex items-center gap-1.5 text-[10.5px] font-medium text-[#4D6354]">
                    <MessageSquare className="h-3 w-3 shrink-0 text-[#B08334]" aria-hidden="true" />
                    <span>Required mobile # receives live order &amp; rider SMS updates.</span>
                  </p>
                )}

                {/* Schedule */}
                {orderType !== 'Dine-In' && (
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="checkout-schedule"
                      className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-[#5A6D5F]"
                    >
                      When:
                    </label>
                    <select
                      id="checkout-schedule"
                      value={scheduledFor}
                      onChange={(e) => patchPrefs({ scheduledFor: e.target.value })}
                      className="flex-1 rounded-xl border border-[#0D1C11]/15 bg-[#FAF6EC] px-2.5 py-1.5 text-xs font-semibold text-[#0D1C11] focus:border-[#0D1C11] focus:outline-none"
                    >
                      {SCHEDULE_SLOTS.map((slot) => (
                        <option key={slot} value={slot}>
                          {slot}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Order notes (e.g. extra chili-calamansi, leave at lobby)"
                  className="w-full rounded-xl border border-[#0D1C11]/15 bg-[#FAF6EC] px-3 py-2 text-xs text-[#1D231E] placeholder-[#718275] focus:border-[#0D1C11] focus:outline-none"
                />
              </div>

              {/* Vouchers & Promos Card */}
              <div className="space-y-2 rounded-2xl border border-[#0D1C11]/14 bg-white/85 p-3.5 shadow-2xs">
                <div className="flex items-center justify-between">
                  <p className="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#0D1C11]">
                    <Tag className="h-3.5 w-3.5 text-[#B08334]" aria-hidden="true" />
                    <span>Vouchers &amp; Promos</span>
                  </p>
                  {pricing.appliedPromo && (
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedPromoCode('');
                        setPromoFeedback('');
                      }}
                      className="text-[10.5px] font-bold text-red-700 hover:underline"
                    >
                      Remove {pricing.appliedPromo.code}
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {Object.values(ONLINE_PROMOS).map((promo) => {
                    const isApplied = pricing.appliedPromo?.code === promo.code;
                    return (
                      <button
                        key={promo.code}
                        type="button"
                        onClick={() =>
                          isApplied
                            ? applyVoucherCode('')
                            : applyVoucherCode(promo.code)
                        }
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10.5px] font-bold transition ${
                          isApplied
                            ? 'border-[#0D1C11] bg-[#0D1C11] text-[#DFB96F]'
                            : 'border-[#C69C4E]/45 bg-[#FAF6EC] text-[#6E4B11] hover:border-[#0D1C11]'
                        }`}
                      >
                        <span>{promo.code}</span>
                        <span className="opacity-75">· {promo.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    placeholder="Enter voucher code..."
                    className="min-w-0 flex-1 rounded-xl border border-[#0D1C11]/15 bg-[#FAF6EC] px-3 py-1.5 text-xs uppercase text-[#0D1C11] placeholder:normal-case placeholder:text-[#718275] focus:border-[#0D1C11] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => applyVoucherCode(promoInput)}
                    className="shrink-0 rounded-xl bg-[#0D1C11] px-3.5 py-1.5 text-xs font-bold text-[#DFB96F] transition hover:bg-[#172B1C]"
                  >
                    Apply
                  </button>
                </div>

                {promoFeedback && (
                  <p className="text-[11px] font-semibold text-[#526557]">
                    {promoFeedback}
                  </p>
                )}
              </div>

              {/* CASHLESS ONLINE PAYMENT ONLY (GCash · Maya · QR Ph · Bank Transfer) */}
              <div className="space-y-3 rounded-2xl border border-[#0D1C11]/16 bg-white/90 p-3.5 shadow-2xs">
                <div className="flex items-center justify-between gap-2">
                  <p className="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#0D1C11]">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                    <span>Online Payment Only</span>
                  </p>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-emerald-900">
                    Cashless · No COD
                  </span>
                </div>

                {/* 2x2 Online Payment Selector */}
                <div className="grid grid-cols-2 gap-2">
                  {ONLINE_PAYMENT_METHODS.map((opt) => {
                    const Icon = PAYMENT_ICONS[opt.id] || QrCode;
                    const active = paymentMethod === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          patchPrefs({ paymentMethod: opt.id });
                          if (submitError) setSubmitError('');
                        }}
                        className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition ${
                          active
                            ? 'border-[#0D1C11] bg-[#0D1C11] text-[#FAF6EC] shadow-xs'
                            : 'border-[#0D1C11]/15 bg-[#FAF6EC] text-[#0D1C11] hover:border-[#0D1C11]/45'
                        }`}
                      >
                        <span
                          className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
                            active
                              ? 'bg-[#DFB96F]/18 text-[#DFB96F]'
                              : 'bg-[#0D1C11]/8 text-[#6E4B11]'
                          }`}
                        >
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <span className="block truncate text-xs font-bold">
                            {opt.label}
                          </span>
                          <span
                            className={`block truncate text-[9.5px] ${
                              active ? 'text-[#B7C7BD]' : 'text-[#5A6D5F]'
                            }`}
                          >
                            {opt.subtitle}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Scannable QR & Account Details Card */}
                <div className="space-y-2.5 rounded-2xl border border-[#C69C4E]/45 bg-gradient-to-b from-[#F7EFE0] to-[#EFE4CC] p-3 text-xs">
                  <div className="flex items-center gap-3">
                    {/* Scannable QR Frame */}
                    <div className="shrink-0 rounded-xl border border-[#0D1C11]/15 bg-[#FAF6EC] p-1.5 shadow-xs">
                      {paymentQrDataUrl ? (
                        <img
                          src={paymentQrDataUrl}
                          alt={`Scan to pay ${formatPeso(pricing.total)} via ${activePayment.label}`}
                          className="h-24 w-24 object-contain"
                        />
                      ) : (
                        <div className="grid h-24 w-24 place-items-center text-[10px] text-[#5A6D5F]">
                          Loading QR…
                        </div>
                      )}
                    </div>

                    {/* Merchant Transfer Info */}
                    <div className="min-w-0 flex-1 space-y-1">
                      <span className="inline-block rounded-full bg-[#0D1C11] px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-[#DFB96F]">
                        Pay {formatPeso(pricing.total)} · {activePayment.label}
                      </span>
                      <p className="truncate font-bold text-[#0D1C11]">
                        {activePayment.accountName}
                      </p>
                      {activePayment.bankLabel && (
                        <p className="text-[10.5px] font-semibold text-[#6E4B11]">
                          {activePayment.bankLabel}
                        </p>
                      )}
                      <div className="flex items-center gap-1.5 pt-0.5">
                        <span className="font-mono text-[13px] font-extrabold text-[#08130B]">
                          {activePayment.accountNumber}
                        </span>
                        <button
                          type="button"
                          onClick={handleCopyAccountNumber}
                          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#0D1C11] px-2.5 py-0.5 text-[10px] font-bold text-[#DFB96F] transition hover:bg-[#172B1C]"
                        >
                          {copiedAccount ? (
                            <>
                              <Check className="h-2.5 w-2.5" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-2.5 w-2.5" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  <p className="text-[10.5px] leading-relaxed text-[#46574A]">
                    {activePayment.instruction}
                  </p>

                  <div>
                    <label
                      htmlFor="checkout-payment-ref"
                      className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#0D1C11]"
                    >
                      {activePayment.label} Reference / Transaction #{' '}
                      {orderType !== 'Dine-In' ? '*' : '(optional)'}
                    </label>
                    <input
                      id="checkout-payment-ref"
                      type="text"
                      value={paymentRef}
                      onChange={(e) => {
                        setPaymentRef(e.target.value);
                        if (submitError) setSubmitError('');
                      }}
                      placeholder={`Enter ${activePayment.label} Ref # (e.g. 9014823751)`}
                      className="w-full rounded-xl border border-[#0D1C11]/20 bg-white px-3 py-2 font-mono text-xs text-[#0D1C11] placeholder:font-sans placeholder:text-[#718275] focus:border-[#0D1C11] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={onClear}
                  className="inline-flex min-h-[36px] items-center rounded-full border border-[#0D1C11]/20 px-4 text-xs font-semibold text-[#5B6D5F] transition hover:border-red-700/40 hover:text-red-700"
                >
                  Clear cart
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex min-h-[36px] items-center rounded-full bg-[#DFB96F] px-5 text-xs font-bold text-[#08130B] transition hover:bg-[#E7C88B]"
                >
                  Add more dishes
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer Itemized Price Breakdown & Online Payment Submit CTA */}
        {items.length > 0 && (
          <div className="space-y-2 border-t border-[#0D1C11]/15 bg-[#FAF6EC] px-5 py-3.5 pb-safe">
            <div className="space-y-1 text-xs">
              <div className="flex items-center justify-between text-[#4B5E50]">
                <span>Food Subtotal</span>
                <span className="font-mono font-semibold text-[#0D1C11]">
                  {formatPeso(subtotal)}
                </span>
              </div>
              {isDelivery && (
                <div className="flex items-start justify-between gap-2 text-[#4B5E50]">
                  <div className="min-w-0">
                    <span className="block truncate">
                      Delivery ·{' '}
                      <strong className="tabular-nums text-[#0D1C11]">
                        {pricing.deliveryDistanceKm} km
                      </strong>{' '}
                      ({pricing.zone.shortName})
                    </span>
                    <span className="block text-[10px] text-[#64786A]">
                      {pricing.feeBreakdown.rateLabel} · PH courier rate
                    </span>
                  </div>
                  <span className="shrink-0 font-mono font-semibold text-[#0D1C11]">
                    {formatPeso(pricing.deliveryFee)}
                  </span>
                </div>
              )}
              {pricing.discountAmount > 0 && (
                <div className="flex items-center justify-between font-semibold text-emerald-700">
                  <span>Voucher ({pricing.appliedPromo?.code})</span>
                  <span className="font-mono">
                    -{formatPeso(pricing.discountAmount)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between border-t border-dashed border-[#0D1C11]/18 pt-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-[#0D1C11]">
                  Total · {activePayment.label}
                </span>
                <span className="font-serif text-2xl font-bold text-[#0D1C11]">
                  {formatPeso(pricing.total)}
                </span>
              </div>
            </div>

            {submitError && (
              <p className="rounded-xl border border-red-700/20 bg-red-50 px-3 py-2 text-[11px] font-semibold text-red-800">
                {submitError}
              </p>
            )}

            <button
              type="button"
              onClick={handlePlaceOrderAndTrack}
              disabled={isSubmitting}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#0D1C11] px-4 py-3 text-xs font-bold tracking-wide text-[#FAF6EC] shadow-[0_12px_24px_-8px_rgba(8,19,11,0.55)] ring-1 ring-[#DFB96F]/40 transition hover:-translate-y-0.5 hover:bg-[#152517] active:scale-[0.99] disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-[#DFB96F]" />
                  <span>Confirming Online Order…</span>
                </>
              ) : (
                <>
                  {isDelivery ? (
                    <Bike className="h-4 w-4 text-[#DFB96F]" />
                  ) : (
                    <ShieldCheck className="h-4 w-4 text-[#DFB96F]" />
                  )}
                  <span>
                    Confirm {activePayment.shortLabel} &amp; Track Order ·{' '}
                    {formatPeso(pricing.total)}
                  </span>
                </>
              )}
            </button>

            <p className="pt-0.5 text-center text-[11px] text-[#4B5E50]">
              Cashless online checkout only · Need help?{' '}
              <a
                href={`tel:${RESTAURANT_INFO.mobileTel}`}
                className="font-bold text-[#0D1C11] underline decoration-[#C29645] underline-offset-2 hover:text-[#8A5316]"
              >
                Call {RESTAURANT_INFO.mobile}
              </a>
            </p>
          </div>
        )}
      </div>

      {/* Centered Live Rider Map & Thermal Receipt Modal */}
      {isTrackerModalOpen && liveOrder && (() => {
        const currentStatus = liveOrder.status || 'new';
        const statusInfo = getOrderStatusDisplay(liveOrder);
        const steps = getOrderSteps(liveOrder.orderType);
        const isDeliveryOrder = liveOrder.orderType === 'Delivery';
        const isOnTheWay = currentStatus === 'out_for_delivery';
        const isDone = currentStatus === 'ready' || currentStatus === 'completed';
        const payLabel = getPaymentMethodLabel(liveOrder.paymentMethod);
        const grandTotal = getOrderGrandTotal(liveOrder);

        return (
          <div
            className="piyo-backdrop-in fixed inset-0 z-[60] flex items-center justify-center bg-[#061009]/80 p-3 backdrop-blur-sm sm:p-6"
            onClick={(e) => {
              e.stopPropagation();
              closeTrackerAndDrawer();
            }}
            role="dialog"
            aria-modal="true"
            aria-label="Order receipt printer"
          >
            <div
              className="piyo-sheet-in flex h-[min(calc(var(--dvh-full,100vh)*0.94),900px)] w-full max-w-[540px] flex-col overflow-hidden rounded-3xl border border-[#DFB96F]/30 bg-[#FAF6EC] shadow-[0_32px_90px_-12px_rgba(0,0,0,0.75)]"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="flex shrink-0 items-center justify-between border-b border-[#DFB96F]/20 bg-[#08130B] px-5 py-3 text-[#FAF6EC]">
                <div className="flex items-center gap-2.5">
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-[#DFB96F]/15 text-[#DFB96F] ring-1 ring-[#DFB96F]/35">
                    {isDeliveryOrder ? (
                      <Bike className="h-4 w-4" />
                    ) : (
                      <Printer className="h-4 w-4" />
                    )}
                  </span>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#DFB96F]">
                      {liveOrder.orderType} Order · #
                      {String(liveOrder.orderNumber).padStart(4, '0')}
                    </p>
                    <h4 className="font-serif text-lg font-semibold leading-tight">
                      {isDeliveryOrder
                        ? 'Live Delivery Map & Receipt'
                        : liveOrder.orderType === 'Pickup'
                        ? 'Pick-up Status & Receipt'
                        : 'Order Status & Receipt'}
                    </h4>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeTrackerAndDrawer}
                  className="rounded-full p-1.5 text-[#FAF6EC]/80 transition hover:bg-white/10 hover:text-white"
                  aria-label="Close receipt printer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Live Kitchen / Rider Status Strip + Map/Receipt Tab Switcher */}
              <div className="shrink-0 border-b border-[#DFB96F]/20 bg-[#0D1C11] px-4 py-2.5 text-[#FAF6EC]">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        currentStatus === 'cancelled'
                          ? 'bg-red-400'
                          : isOnTheWay || isDone
                          ? 'bg-emerald-400'
                          : 'animate-pulse bg-[#DFB96F]'
                      }`}
                    />
                    <span className="text-xs font-bold text-[#FAF6EC]">
                      {statusInfo.customerLabel}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-200">
                    <ShieldCheck className="h-3 w-3 text-emerald-300" />
                    <span>Paid · {payLabel}</span>
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-[#B7C7BD]">
                  {statusInfo.customerHint}
                </p>
                {currentStatus !== 'cancelled' && (
                  <div
                    className={`mt-2 grid gap-1.5 ${
                      steps.length === 5 ? 'grid-cols-5' : 'grid-cols-4'
                    }`}
                  >
                    {steps.map((step, i) => {
                      const reached = statusInfo.stepIndex >= i;
                      return (
                        <div key={step.key} className="space-y-1">
                          <div
                            className={`h-1 rounded-full transition-colors ${
                              reached
                                ? isOnTheWay || isDone
                                  ? 'bg-emerald-400'
                                  : 'bg-[#DFB96F]'
                                : 'bg-white/15'
                            }`}
                          />
                          <p
                            className={`truncate text-[8.5px] font-bold uppercase tracking-wider ${
                              reached ? 'text-[#DFB96F]' : 'text-[#809487]'
                            }`}
                          >
                            {step.label}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}

                {isDeliveryOrder && (
                  <div className="mt-2.5 grid grid-cols-2 gap-1 rounded-full border border-white/10 bg-[#08130B] p-0.5 text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() => setTrackerTab('map')}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-full py-1.5 transition ${
                        trackerTab === 'map'
                          ? 'bg-[#DFB96F] text-[#08130B]'
                          : 'text-[#B7C7BD] hover:text-white'
                      }`}
                    >
                      <Navigation className="h-3.5 w-3.5" />
                      <span>Live Rider Map</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTrackerTab('receipt')}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-full py-1.5 transition ${
                        trackerTab === 'receipt'
                          ? 'bg-[#DFB96F] text-[#08130B]'
                          : 'text-[#B7C7BD] hover:text-white'
                      }`}
                    >
                      <Printer className="h-3.5 w-3.5" />
                      <span>Thermal Receipt</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Body: Live Rider Map OR Interactive Thermal Receipt */}
              {isDeliveryOrder && trackerTab === 'map' ? (
                <div className="flex-1 space-y-3.5 overflow-y-auto bg-[#FAF6EC] p-4 text-xs text-[#1D231E]">
                  <DeliveryTrackerMap order={liveOrder} variant="live" />

                  {/* Delivery Summary Card (paid badge already shown in header strip above) */}
                  <div className="rounded-2xl border border-[#0D1C11]/14 bg-white/90 p-3.5 shadow-2xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#0D1C11]/15 pb-2.5">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#4B5E50]">
                        {liveOrder.paymentRef
                          ? `Ref #${liveOrder.paymentRef}`
                          : 'Verified Online Payment'}
                      </span>
                      <span className="font-serif text-lg font-bold text-[#08130B]">
                        {formatPeso(grandTotal)}
                      </span>
                    </div>

                    <div className="mt-2.5 space-y-1.5 text-[11.5px]">
                      <p className="flex items-start gap-1.5">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8A5316]" />
                        <span>
                          <strong className="text-[#08130B]">
                            {liveOrder.deliveryAddress || liveOrder.deliveryZone}
                          </strong>
                          {liveOrder.deliveryLandmark
                            ? ` · ${liveOrder.deliveryLandmark}`
                            : ''}
                        </span>
                      </p>
                      <p className="text-[#4B5E50]">
                        Recipient: <strong className="text-[#08130B]">{liveOrder.customer}</strong>
                        {liveOrder.phone ? ` · ${liveOrder.phone}` : ''}
                      </p>
                      {liveOrder.phone && (
                        <p className="inline-flex items-center gap-1.5 rounded-full border border-emerald-700/20 bg-emerald-50/80 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-900">
                          <MessageSquare className="h-3 w-3 shrink-0 text-emerald-700" aria-hidden="true" />
                          <span>
                            {liveOrder.smsNotifiedStatus
                              ? `SMS update sent (${liveOrder.smsNotifiedVia === 'Auto' ? 'Auto SMS' : 'SMS'}) → ${liveOrder.phone}`
                              : `SMS alerts enabled → ${liveOrder.phone}`}
                          </span>
                        </p>
                      )}
                    </div>

                    <ul className="mt-3 space-y-1 border-t border-dashed border-[#0D1C11]/15 pt-2.5">
                      {liveOrder.items.map((it, idx) => (
                        <li
                          key={`${it.name}-${idx}`}
                          className="flex items-center justify-between gap-2"
                        >
                          <span>
                            <strong>{it.qty}×</strong> {it.name}
                          </span>
                          <span className="font-mono font-bold">
                            {formatPeso(it.qty * it.price)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ) : (
                <div className="relative min-h-0 flex-1">
                  <ReceiptPrinter
                    key={liveOrder.id}
                    embedded
                    autoPrint
                    orderNumber={liveOrder.orderNumber}
                    store="PIYO Grill & Restaurant"
                    address="Km. 64, Tagaytay–Nasugbu Hwy, Cavite"
                    items={liveOrder.items}
                    currency="₱"
                    taxRate={0}
                    deliveryFee={liveOrder.deliveryFee || 0}
                    discountAmount={liveOrder.discountAmount || 0}
                    promoCode={liveOrder.promoCode}
                    paymentMethod={payLabel}
                    deliveryAddress={liveOrder.deliveryAddress}
                    phone={liveOrder.phone}
                    orderType={liveOrder.orderType}
                    customer={liveOrder.customer}
                    notes={liveOrder.notes}
                    makerMark="PIYO"
                    footerNote="SALAMAT PO · PIYO"
                    unitFormula="min((min(92vw, 520px) - 32px) / 440, (min(calc(var(--dvh-full, 100vh) * 0.94), 900px) - 252px) / 930)"
                  />
                </div>
              )}

              {/* Bottom Confirmation Actions */}
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#DFB96F]/20 bg-[#08130B] px-4 py-3 text-[#FAF6EC]">
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-white/15 bg-white/8 px-3.5 py-2 text-xs font-semibold text-[#FAF6EC] transition hover:bg-white/15"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#DFB96F]" />
                      <span>Slip Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 text-[#DFB96F]" />
                      <span>Copy Order Slip</span>
                    </>
                  )}
                </button>

                <a
                  href={smsHref}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#DFB96F] px-3.5 py-2 text-xs font-bold text-[#08130B] transition hover:bg-[#E7C88B]"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>Send Copy via SMS</span>
                </a>
              </div>
            </div>
          </div>
        );
      })()}
    </div>,
    document.body
  );
}
