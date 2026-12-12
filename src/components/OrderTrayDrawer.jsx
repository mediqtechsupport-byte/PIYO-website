import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  Compass,
  Radio,
  Lock,
  Upload,
  PauseCircle,
  AlertTriangle,
} from 'lucide-react';
import { RESTAURANT_INFO } from '../data/menuData';
import { formatPeso } from '../utils/hours';
import { ReceiptPrinter } from '@/components/ui/receipt-printer';
import { uploadPaymentReceipt } from '@/services/storeControlService';
import {
  createCheckoutOrder,
  getOrderById,
  addSavedCustomerOrderId,
  subscribeToOrderUpdates,
  getOrderStatusDisplay,
  getOrderSteps,
  getOrderGrandTotal,
  calculateOrderTotals,
  getPaymentMethodConfig,
  getPaymentMethodLabel,
  getLiveBackendCapabilities,
  ONLINE_PAYMENT_METHODS,
  ONLINE_PROMOS,
  SCHEDULE_SLOTS,
  IS_SUPABASE_LIVE,
  normalizePhMobile,
} from '@/services/orderService';

const PAYMENT_ICONS = {
  GCash: Smartphone,
  Maya: Wallet,
  QRPh: QrCode,
  Bank: Landmark,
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
  activeTableSig = null,
  storeControls = null,
  deliveryPrefs,
  onUpdateDeliveryPrefs,
  onOrderCreated,
  trackedOrders = [],
  onDismissTrackedOrder,
}) {
  const [showFoodpandaTab, setShowFoodpandaTab] = useState(false);
  const rawOrderType =
    deliveryPrefs?.orderType || (activeTable ? 'Dine-In' : 'Pickup');
  const orderType = rawOrderType === 'Dine-In' ? 'Dine-In' : 'Pickup';
  // Strictly locked to verified Table QR (cannot be edited by user)
  const tableNumber = activeTable || '';
  const hasVerifiedTable = Boolean(activeTable && activeTableSig);
  const recipientName = deliveryPrefs?.recipientName || '';
  const phone = deliveryPrefs?.phone || '';
  const paymentMethod = ONLINE_PAYMENT_METHODS.some(
    (m) => m.id === deliveryPrefs?.paymentMethod
  )
    ? deliveryPrefs.paymentMethod
    : 'GCash';
  const payAtCounter =
    orderType === 'Dine-In' && Boolean(deliveryPrefs?.payAtCounter ?? true);
  const scheduledFor = deliveryPrefs?.scheduledFor || SCHEDULE_SLOTS[0];

  const [notes, setNotes] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const openedAtRef = useRef(Date.now());
  const [paymentRef, setPaymentRef] = useState('');
  const [receiptPath, setReceiptPath] = useState('');
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState('');
  const [receiptUploading, setReceiptUploading] = useState(false);
  const [receiptError, setReceiptError] = useState('');
  const [paymentQrDataUrl, setPaymentQrDataUrl] = useState('');
  const [copiedAccount, setCopiedAccount] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);
  const [onlinePayMode, setOnlinePayMode] = useState('manual_ref');
  const [localPromoCode, setLocalPromoCode] = useState('');
  const [promoInput, setPromoInput] = useState('');
  const [promoFeedback, setPromoFeedback] = useState('');
  const appliedPromoCode = deliveryPrefs?.promoCode ?? localPromoCode;
  const setAppliedPromoCode = (code) => {
    setLocalPromoCode(code);
    patchPrefs({ promoCode: code });
  };
  const [copied, setCopied] = useState(false);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [liveOrder, setLiveOrder] = useState(null);
  const [backendCaps, setBackendCaps] = useState({
    liveSupabase: IS_SUPABASE_LIVE,
    paymongoEnabled: false,
    paymongoMode: 'off',
    smsAutoEnabled: false,
  });

  const patchPrefs = (partial) => {
    if (onUpdateDeliveryPrefs) {
      onUpdateDeliveryPrefs(partial);
    }
  };

  useEffect(() => {
    if (!isOpen) {
      setIsReceiptModalOpen(false);
      setSubmitError('');
      setPromoFeedback('');
      setShowFoodpandaTab(false);
    } else {
      openedAtRef.current = Date.now();
      if (IS_SUPABASE_LIVE) {
        void getLiveBackendCapabilities().then((caps) => {
          setBackendCaps(caps);
          if (caps.paymongoEnabled) {
            setOnlinePayMode((prev) => prev || 'manual_ref');
          }
        });
      }
    }
  }, [isOpen]);

  const closeModalAndDrawer = () => {
    setIsReceiptModalOpen(false);
    onClose();
  };

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (isReceiptModalOpen) closeModalAndDrawer();
      else onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isReceiptModalOpen, onClose]);

  // Live-sync active order status via Supabase Realtime (or BroadcastChannel in local preview)
  useEffect(() => {
    if (!isReceiptModalOpen || !liveOrder?.id) return undefined;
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
  }, [isReceiptModalOpen, liveOrder?.id]);

  const subtotal = useMemo(
    () => items.reduce((sum, entry) => sum + entry.unitPrice * entry.quantity, 0),
    [items]
  );

  const pricing = useMemo(
    () =>
      calculateOrderTotals({
        subtotal,
        orderType,
        promoCode: appliedPromoCode,
      }),
    [subtotal, orderType, appliedPromoCode]
  );

  const activePayment = useMemo(
    () => getPaymentMethodConfig(paymentMethod),
    [paymentMethod]
  );

  // Generate crisp scannable merchant QR code for online transfer & Ref # verification
  useEffect(() => {
    if (!isOpen || items.length === 0) return undefined;
    let alive = true;
    const qrPayload = [
      `PIYO-PAY`,
      `METHOD:${activePayment.id.toUpperCase()}`,
      `MERCHANT:${activePayment.accountName}`,
      `ACCT:${activePayment.accountNumber.replace(/\s+/g, '')}`,
      `AMOUNT:PHP${pricing.total}`,
      `BRANCH:TAGAYTAY-KM64`,
    ].join('|');

    QRCode.toDataURL(qrPayload, {
      width: 240,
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
  }, [isOpen, items.length, activePayment, pricing.total]);

  if (!isOpen) return null;

  const isDineIn = orderType === 'Dine-In';
  const pickupPaused = Boolean(!isDineIn && storeControls?.pickupPaused);
  const soldOutSet = new Set(storeControls?.soldOutDishIds || []);
  const soldOutTrayItems = items.filter((entry) => soldOutSet.has(entry.dish.id));
  const hasSoldOutItems = soldOutTrayItems.length > 0;
  const canUsePaymongoInstant = IS_SUPABASE_LIVE && backendCaps.paymongoEnabled;
  const isManualRefCheckout =
    !(isDineIn && payAtCounter) &&
    (!canUsePaymongoInstant || onlinePayMode === 'manual_ref');

  const handleReceiptFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setReceiptError('');
    setReceiptUploading(true);
    try {
      const uploaded = await uploadPaymentReceipt(file, 'pickup');
      setReceiptPath(uploaded.receiptPath);
      setReceiptPreviewUrl(uploaded.previewUrl);
    } catch (err) {
      setReceiptError(
        err instanceof Error ? err.message : 'Could not upload receipt image.'
      );
    } finally {
      setReceiptUploading(false);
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

  const handleCopyPaymentRef = async (refText) => {
    if (!refText) return;
    try {
      await navigator.clipboard.writeText(refText);
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 2000);
    } catch {
      setCopiedRef(false);
    }
  };

  const receiptItems = items.map((entry) => {
    const metaParts = [];
    if (entry.variantLabel && entry.variantLabel !== 'Standard') {
      metaParts.push(entry.variantLabel);
    }
    if (entry.addons?.length > 0) {
      metaParts.push(`+ ${entry.addons.map((a) => a.label).join(', ')}`);
    }
    return {
      dishId: entry.dish.id,
      name: entry.dish.name,
      qty: entry.quantity,
      price: entry.unitPrice,
      variantLabel: entry.variantLabel,
      addonIds: (entry.addons || []).map((a) => a.id),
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

  const handleSubmitOrder = async () => {
    if (items.length === 0 || isSubmitting || receiptUploading) return;

    if (pickupPaused) {
      setSubmitError(
        storeControls?.pickupPauseMessage ||
          'Online Pick-up orders are temporarily paused during peak rush.'
      );
      return;
    }

    if (hasSoldOutItems) {
      setSubmitError(
        `Please remove sold-out item(s) before ordering: ${soldOutTrayItems
          .map((e) => e.dish.name)
          .join(', ')}.`
      );
      return;
    }

    if (!isDineIn) {
      if (!recipientName.trim()) {
        setSubmitError('Please enter your name for your Km. 64 pick-up order.');
        return;
      }
      if (!normalizePhMobile(phone)) {
        setSubmitError(
          'Please enter a valid 11-digit Philippine mobile number (09XX XXX XXXX) for order SMS updates.'
        );
        return;
      }
    } else if (!hasVerifiedTable) {
      setSubmitError(
        'Dine-In table numbers are fixed & locked. Please scan the official QR stand on your PIYO table (Table #1 – #12), or switch to Pick-up.'
      );
      return;
    }

    const cleanedRef = paymentRef.trim().toUpperCase().replace(/\s+/g, ' ');
    const refAlnumLen = cleanedRef.replace(/[^A-Z0-9]/g, '').length;
    if (isManualRefCheckout && refAlnumLen < 6) {
      setSubmitError(
        `Please enter your ${activePayment.label} reference number (at least 6 characters) for payment verification.`
      );
      return;
    }

    setIsSubmitting(true);
    setSubmitError('');
    try {
      const result = await createCheckoutOrder({
        orderType,
        tableNumber: isDineIn ? tableNumber : null,
        tableSig: isDineIn ? activeTableSig : null,
        customer:
          recipientName.trim() || (tableNumber ? `Table #${tableNumber}` : 'PIYO Guest'),
        phone: phone.trim() || undefined,
        scheduledFor: isDineIn ? 'Dine-In Now' : scheduledFor,
        promoCode: pricing.appliedPromo?.code || undefined,
        paymentMethod,
        paymentProvider:
          isDineIn && payAtCounter
            ? 'counter'
            : isManualRefCheckout
            ? 'manual_ref'
            : 'paymongo',
        paymentRef: isManualRefCheckout ? cleanedRef : undefined,
        paymentReceiptPath: isManualRefCheckout && receiptPath ? receiptPath : undefined,
        payAtCounter: isDineIn && payAtCounter,
        notes: notes.trim(),
        websiteUrl,
        formFillMs: Date.now() - openedAtRef.current,
        items: receiptItems,
        subtotal,
        discountAmount: pricing.discountAmount,
        total: pricing.total,
      });

      addSavedCustomerOrderId(result.order.id);
      if (onOrderCreated) onOrderCreated(result.order);

      // Real Live PayMongo Checkout Redirect!
      if (result.checkoutUrl) {
        window.location.assign(result.checkoutUrl);
        return;
      }

      // Manual Ref # verification, Dine-In (Pay at Counter), or Local Preview — open live tracker & thermal receipt immediately
      setLiveOrder(result.order);
      setIsReceiptModalOpen(true);
      if (onClear) onClear();
      setNotes('');
      setPaymentRef('');
      setReceiptPath('');
      setReceiptPreviewUrl('');
      setReceiptError('');
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Could not reach checkout server. Please try again or call 0939 637 4163.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const buildOrderSummaryText = (order) => {
    if (!order) return '';
    const orderNo = String(order.orderNumber).padStart(4, '0');
    const grandTotal = getOrderGrandTotal(order);
    const payLabel =
      order.paymentProvider === 'counter'
        ? order.paymentStatus === 'paid'
          ? 'Paid at Counter'
          : 'Pay at Counter'
        : `${getPaymentMethodLabel(order.paymentMethod)} (${
            order.paymentStatus === 'paid'
              ? 'VERIFIED PAID'
              : 'Pending Ref # Verification'
          })`;
    return [
      `PIYO Grill & Restaurant — ${order.orderType} Order`,
      `Order Ref: #${orderNo}`,
      order.tableNumber ? `Table: #${order.tableNumber}` : null,
      order.customer ? `Customer: ${order.customer}` : null,
      order.phone ? `Mobile: ${order.phone}` : null,
      order.scheduledFor ? `When: ${order.scheduledFor}` : null,
      `Payment: ${payLabel}${order.paymentRef ? ` (Ref #: ${order.paymentRef})` : ''}`,
      '---',
      ...order.items.map(
        (it) =>
          `${it.qty}x ${it.name}${it.meta ? ` (${it.meta})` : ''} — ${formatPeso(
            it.price * it.qty
          )}`
      ),
      '---',
      `Subtotal: ${formatPeso(order.subtotal)}`,
      order.discountAmount
        ? `Voucher (${order.promoCode || 'Promo'}): -${formatPeso(order.discountAmount)}`
        : null,
      `Total: ${formatPeso(grandTotal)}`,
      order.notes ? `Notes: ${order.notes}` : null,
    ]
      .filter(Boolean)
      .join('\n');
  };

  const handleCopySummary = async () => {
    if (!liveOrder) return;
    try {
      await navigator.clipboard.writeText(buildOrderSummaryText(liveOrder));
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(false);
    }
  };

  const smsHref = liveOrder
    ? `sms:${RESTAURANT_INFO.mobileTel}?body=${encodeURIComponent(
        buildOrderSummaryText(liveOrder)
      )}`
    : '';

  const ctaLabel = (() => {
    if (pickupPaused) {
      return 'Online Pick-up Temporarily Paused';
    }
    if (hasSoldOutItems) {
      return 'Remove Sold-Out Dish to Continue';
    }
    if (isDineIn && !hasVerifiedTable) {
      return 'Scan Fixed Table QR (#1–#12) to Order Dine-In';
    }
    if (receiptUploading) {
      return 'Uploading Receipt Screenshot…';
    }
    if (isSubmitting) {
      return isDineIn && payAtCounter
        ? 'Sending to Kitchen…'
        : isManualRefCheckout
        ? 'Submitting Order & Ref #…'
        : 'Opening PayMongo Checkout…';
    }
    if (isDineIn && payAtCounter) {
      return `Send Dine-In Order to Kitchen · ${formatPeso(pricing.total)}`;
    }
    if (isManualRefCheckout) {
      return `Submit Order for Verification · ${formatPeso(pricing.total)}`;
    }
    return `Pay ${formatPeso(pricing.total)} via PayMongo (${activePayment.shortLabel})`;
  })();

  return (
    <div
      className="fixed inset-0 z-[55] flex justify-end bg-[#08130B]/70 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-tray-title"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-md flex-col bg-[#FAF6EC] text-[#1D231E] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#0D1C11]/15 bg-[#0D1C11] px-5 py-4 text-[#FAF6EC]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#DFB96F]/15 text-[#DFB96F]">
              {showFoodpandaTab ? (
                <ExternalLink className="h-4 w-4" />
              ) : isDineIn ? (
                <UtensilsCrossed className="h-4 w-4" />
              ) : (
                <Store className="h-4 w-4" />
              )}
            </span>
            <div>
              <h3 id="order-tray-title" className="font-serif text-xl font-semibold leading-tight">
                {showFoodpandaTab
                  ? 'Delivery via Foodpanda'
                  : isDineIn
                  ? tableNumber
                    ? `PIYO Dine-In · Table #${tableNumber}`
                    : 'PIYO Dine-In Ordering'
                  : 'PIYO Pick-up & Take-Out'}
              </h3>
              <p className="text-[11px] text-[#C8D3CB]">
                {showFoodpandaTab
                  ? 'Tagaytay delivery & riders fulfilled by Foodpanda'
                  : isDineIn
                  ? 'Live Kitchen Console · Km. 64 Tagaytay'
                  : canUsePaymongoInstant
                  ? 'Instant Online Checkout · Ready in 15–20 min at Km. 64'
                  : 'Km. 64 Counter Pick-up · Ready in 15–20 min'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close order tray"
            className="rounded-full p-2 text-[#FAF6EC]/80 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {/* Active Live Tracked Orders Stack */}
          {trackedOrders.length > 0 && (
            <div className="mb-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#0D1C11]">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                  <span>
                    Live Kitchen Status ({trackedOrders.length}{' '}
                    {trackedOrders.length === 1 ? 'order' : 'orders'})
                  </span>
                </p>
                {IS_SUPABASE_LIVE && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-emerald-900">
                    <Radio className="h-2.5 w-2.5 animate-pulse" />
                    Live Realtime
                  </span>
                )}
              </div>

              {trackedOrders.map((ord) => {
                const statusInfo = getOrderStatusDisplay(ord);
                const steps = getOrderSteps(ord.orderType);
                const orderNo = String(ord.orderNumber).padStart(4, '0');
                const grandTotal = getOrderGrandTotal(ord);
                const isReady = ord.status === 'ready';
                const isCompleted = ord.status === 'completed';
                const isCancelled = ord.status === 'cancelled';
                const isPendingPay = ord.status === 'pending_payment';
                const isPaid = ord.paymentStatus === 'paid';
                const payLabel = getPaymentMethodLabel(ord.paymentMethod);

                return (
                  <div
                    key={ord.id}
                    className={`overflow-hidden rounded-2xl border shadow-sm ${
                      isReady || isCompleted
                        ? 'border-emerald-600/45 bg-[#08190E] text-[#FAF6EC]'
                        : isCancelled
                        ? 'border-red-700/35 bg-[#241111] text-[#FAF6EC]'
                        : isPendingPay
                        ? 'border-amber-400/50 bg-[#1B150A] text-[#FAF6EC]'
                        : 'border-[#DFB96F]/40 bg-[#0D1C11] text-[#FAF6EC]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 px-4 pt-3.5 pb-2.5">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#DFB96F]">
                            Order #{orderNo} · {ord.orderType}
                            {ord.tableNumber ? ` · T#${ord.tableNumber}` : ''}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider ring-1 ${
                              isPaid
                                ? 'bg-emerald-500/20 text-emerald-200 ring-emerald-400/30'
                                : 'bg-amber-500/20 text-amber-200 ring-amber-400/35'
                            }`}
                          >
                            {isPaid
                              ? `Paid · ${payLabel}`
                              : isPendingPay
                              ? `Payment Pending · ${payLabel}`
                              : payLabel}
                          </span>
                        </div>
                        <h4 className="mt-1 font-serif text-lg font-semibold leading-tight">
                          {statusInfo.customerLabel}
                        </h4>
                        <p className="mt-0.5 text-[11px] text-[#B7C7BD]">
                          {statusInfo.customerHint}
                        </p>
                        {isPendingPay && (
                          <p className="mt-1.5 rounded-lg border border-amber-400/30 bg-amber-400/10 px-2 py-1 text-[10px] font-semibold text-amber-200">
                            Held until payment is received — moves straight to Cashier &amp; Kitchen once confirmed.
                          </p>
                        )}
                        {ord.paymentRef && (
                          <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-[#DFB96F]/30 bg-[#DFB96F]/10 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#DFB96F]">
                            <span>Ref #: {ord.paymentRef}</span>
                          </p>
                        )}
                      </div>

                      {onDismissTrackedOrder && (
                        <button
                          type="button"
                          onClick={() => onDismissTrackedOrder(ord.id)}
                          className="rounded-full p-1 text-[#9BB0A1] transition hover:bg-white/10 hover:text-white"
                          aria-label={`Dismiss order #${orderNo}`}
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    {!isCancelled && (
                      <div className="grid grid-cols-4 gap-1.5 px-4 pb-3">
                        {steps.map((step, i) => {
                          const reached = statusInfo.stepIndex >= i;
                          return (
                            <div key={step.key} className="space-y-1">
                              <div
                                className={`h-1.5 rounded-full transition-colors ${
                                  reached
                                    ? isReady || isCompleted
                                      ? 'bg-emerald-400'
                                      : 'bg-[#DFB96F]'
                                    : 'bg-white/15'
                                }`}
                              />
                              <p
                                className={`truncate text-[8.5px] font-bold uppercase tracking-wider ${
                                  reached
                                    ? isReady || isCompleted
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

                    <div className="border-t border-white/10 bg-black/20 px-4 py-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-[#B7C7BD]">
                          {ord.items.reduce((s, it) => s + it.qty, 0)} items ·{' '}
                          {ord.scheduledFor || 'ASAP'}
                        </span>
                        <span className="font-serif text-base font-bold text-[#FAF6EC]">
                          {formatPeso(grandTotal)}
                        </span>
                      </div>
                      <div className="mt-2.5 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setLiveOrder(ord);
                            setIsReceiptModalOpen(true);
                          }}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#DFB96F] px-3 py-1.5 text-[11px] font-bold text-[#08130B] transition hover:bg-[#E7C88B]"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          <span>View Live Pass &amp; Receipt</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Fulfillment Mode Switcher (Always accessible even if cart is empty so Delivery → Foodpanda is 1 tap!) */}
          <div className="mb-4 grid grid-cols-3 gap-1.5 rounded-2xl bg-[#E8DEC8]/85 p-1">
            {[
              { id: 'Pickup', label: 'Pick-up', icon: Store },
              { id: 'Dine-In', label: 'Dine-In', icon: UtensilsCrossed },
              { id: 'Foodpanda', label: 'Delivery', icon: ExternalLink },
            ].map((mode) => {
              const Icon = mode.icon;
              const active =
                mode.id === 'Foodpanda'
                  ? showFoodpandaTab
                  : !showFoodpandaTab && orderType === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => {
                    setSubmitError('');
                    if (mode.id === 'Foodpanda') {
                      setShowFoodpandaTab(true);
                    } else {
                      setShowFoodpandaTab(false);
                      patchPrefs({
                        orderType: mode.id,
                        ...(mode.id === 'Dine-In' ? { payAtCounter: true } : { payAtCounter: false }),
                      });
                    }
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
                    active
                      ? mode.id === 'Foodpanda'
                        ? 'bg-[#D70F64] text-white shadow-xs'
                        : 'bg-[#0D1C11] text-[#FAF6EC] shadow-xs'
                      : 'text-[#394A3E] hover:text-[#0D1C11]'
                  }`}
                >
                  <Icon
                    className={`h-3.5 w-3.5 ${
                      active
                        ? mode.id === 'Foodpanda'
                          ? 'text-white'
                          : 'text-[#DFB96F]'
                        : 'text-[#5A6D5F]'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{mode.label}</span>
                </button>
              );
            })}
          </div>

          {/* Dedicated Foodpanda Official Delivery Handoff Card */}
          {showFoodpandaTab ? (
            <div className="space-y-4">
              <div className="overflow-hidden rounded-3xl border border-[#D70F64]/25 bg-white p-5 text-center shadow-sm">
                <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#D70F64]/10 text-[#D70F64]">
                  <ShoppingBag className="h-7 w-7" />
                </span>
                <span className="mt-3 inline-block rounded-full bg-[#D70F64]/10 px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#D70F64]">
                  Official Delivery Partner
                </span>
                <h4 className="mt-2 font-serif text-2xl font-semibold text-[#08130B]">
                  Order Delivery on Foodpanda
                </h4>
                <p className="mt-2 text-xs leading-relaxed text-[#4B5E50]">
                  All PIYO Grill &amp; Restaurant deliveries in Tagaytay are fulfilled directly
                  through <strong>Foodpanda</strong> with official riders, real-time courier
                  tracking, and instant checkout.
                </p>

                <a
                  href={RESTAURANT_INFO.foodpandaUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#D70F64] px-5 py-3.5 text-sm font-bold text-white shadow-[0_14px_28px_-10px_rgba(215,15,100,0.55)] transition hover:bg-[#BE0B57]"
                >
                  <span>Open PIYO on Foodpanda</span>
                  <ExternalLink className="h-4 w-4" />
                </a>

                <div className="mt-4 rounded-2xl border border-[#0D1C11]/10 bg-[#FAF6EC] p-3 text-left text-[11px] leading-relaxed text-[#46574A]">
                  <p className="font-bold text-[#0D1C11]">
                    Outside Foodpanda&apos;s delivery radius?
                  </p>
                  <p className="mt-0.5">
                    Switch to <strong>Pick-up (Km. 64)</strong>, pay online with your Reference #,
                    and collect your freshly packed order directly at our Tagaytay counter.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setShowFoodpandaTab(false);
                      patchPrefs({ orderType: 'Pickup', payAtCounter: false });
                    }}
                    className="mt-2 font-bold text-[#8A5316] underline underline-offset-2 hover:text-[#0D1C11]"
                  >
                    Switch to Counter Pick-up →
                  </button>
                </div>
              </div>
            </div>
          ) : items.length === 0 ? (
            <div className="space-y-3">
              {pickupPaused && (
                <div className="rounded-2xl border border-amber-700/35 bg-amber-50 p-3.5 text-xs text-amber-950">
                  <p className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-[10.5px] text-amber-900">
                    <PauseCircle className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                    <span>Online Pick-up Temporarily Paused · Peak Rush</span>
                  </p>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-amber-950/90">
                    {storeControls?.pickupPauseMessage}
                  </p>
                </div>
              )}
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#0D1C11]/20 bg-white/55 px-5 py-10 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#E5EDE7] text-[#0D1C11]">
                {isDineIn ? (
                  <UtensilsCrossed className="h-5 w-5" />
                ) : (
                  <Store className="h-5 w-5" />
                )}
              </div>
              <p className="font-serif text-xl font-semibold text-[#0D1C11]">
                {trackedOrders.length > 0
                  ? 'Want to add more dishes?'
                  : 'Your order tray is empty'}
              </p>
              <p className="mt-1 max-w-xs text-xs text-[#4B5E50]">
                Order Bacolod Cansi, Chicken Inasal, Crispy Pata, or shakes for{' '}
                <strong>Km. 64 Counter Pick-up</strong> or <strong>Dine-In Table Ordering</strong>,
                or tap <strong>Delivery</strong> above to order on Foodpanda.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (onBrowseMenu) onBrowseMenu();
                }}
                className="mt-4 rounded-full bg-[#0D1C11] px-5 py-2.5 text-xs font-bold text-[#FAF6EC] transition hover:bg-[#152517]"
              >
                Browse PIYO Menu
              </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Locked Table QR Banner (when verified via signed ?table=X&sig=...) */}
              {hasVerifiedTable && (
                <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#DFB96F]/55 bg-[#08130B] px-3.5 py-2.5 text-xs text-[#FAF6EC]">
                  <span className="inline-flex items-center gap-2 font-semibold">
                    <QrCode className="h-4 w-4 text-[#DFB96F]" />
                    <span>
                      Fixed at <strong className="text-[#DFB96F]">Table #{activeTable}</strong>
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#DFB96F]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#DFB96F]">
                    <Lock className="h-2.5 w-2.5" />
                    <span>Locked</span>
                  </span>
                </div>
              )}

              {/* Rush-Hour Pick-up Pause Notice (when switched ON in /kitchen/) */}
              {pickupPaused && (
                <div className="space-y-2 rounded-2xl border border-amber-700/35 bg-amber-50 p-3.5 text-xs text-amber-950 shadow-2xs">
                  <div className="flex items-start gap-2">
                    <PauseCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="font-bold uppercase tracking-wider text-[10.5px] text-amber-900">
                        Online Pick-up Temporarily Paused · Peak Rush
                      </p>
                      <p className="mt-0.5 leading-relaxed text-[11.5px] text-amber-950/90">
                        {storeControls?.pickupPauseMessage}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <a
                      href={RESTAURANT_INFO.foodpandaUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-full bg-[#D70F64] px-3 py-1 text-[10.5px] font-bold text-white transition hover:bg-[#BE0B57]"
                    >
                      <span>Order via Foodpanda</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    <a
                      href={`tel:${RESTAURANT_INFO.mobileTel}`}
                      className="inline-flex items-center gap-1 rounded-full border border-amber-800/25 bg-white px-3 py-1 text-[10.5px] font-bold text-[#0D1C11] hover:bg-amber-100/60"
                    >
                      <Phone className="h-3 w-3 text-[#8A5316]" />
                      <span>Call {RESTAURANT_INFO.mobile}</span>
                    </a>
                  </div>
                </div>
              )}

              {/* Warning if any dish in customer's tray became Sold Out */}
              {hasSoldOutItems && (
                <div className="flex items-start gap-2 rounded-2xl border border-rose-700/35 bg-rose-50 px-3.5 py-2.5 text-[11.5px] text-rose-900">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
                  <p>
                    <strong>Sold Out Update:</strong>{' '}
                    {soldOutTrayItems.map((e) => e.dish.name).join(', ')} just sold out at our Km. 64
                    kitchen. Please remove it below before checking out.
                  </p>
                </div>
              )}

              {/* Line Items */}
              <div className="space-y-2.5">
                {items.map((entry) => {
                  const isEntrySoldOut = soldOutSet.has(entry.dish.id);
                  return (
                  <div
                    key={entry.key}
                    className={`flex gap-3 rounded-2xl border p-3 shadow-2xs ${
                      isEntrySoldOut
                        ? 'border-rose-500/50 bg-rose-50/75'
                        : 'border-[#0D1C11]/12 bg-white/85'
                    }`}
                  >
                    <img
                      src={entry.dish.image}
                      alt={entry.dish.name}
                      className={`h-14 w-14 shrink-0 rounded-xl object-cover ${
                        isEntrySoldOut ? 'grayscale opacity-70' : ''
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <h4 className="truncate font-serif text-base font-semibold text-[#0D1C11]">
                              {entry.dish.name}
                            </h4>
                            {isEntrySoldOut && (
                              <span className="rounded-full bg-rose-700 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-white">
                                Sold Out
                              </span>
                            )}
                          </div>
                          {entry.variantLabel && entry.variantLabel !== 'Standard' && (
                            <p className="text-[11px] text-[#5A6D5F]">{entry.variantLabel}</p>
                          )}
                          {entry.addons?.length > 0 && (
                            <p className="truncate text-[10.5px] font-medium text-[#8A5316]">
                              + {entry.addons.map((a) => a.label).join(', ')}
                            </p>
                          )}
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
                  );
                })}
              </div>

              {/* Pick-up / Dine-In Details Card */}
              <div className="space-y-2.5 rounded-2xl border border-[#0D1C11]/14 bg-white/85 p-3.5 shadow-2xs">
                <div className="flex items-center justify-between">
                  <p className="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#0D1C11]">
                    <MapPin className="h-3.5 w-3.5 text-[#B08334]" aria-hidden="true" />
                    <span>
                      {isDineIn ? 'Dine-In Table Details' : 'Pick-up Counter · Km. 64'}
                    </span>
                  </p>
                  <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#5A6D5F]">
                    <Clock className="h-3 w-3 text-[#B08334]" aria-hidden="true" />
                    15–20 min
                  </span>
                </div>

                {!isDineIn && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[#0D1C11]/10 bg-[#FAF6EC] px-3 py-2 text-[11px]">
                    <div className="min-w-0">
                      <p className="font-bold text-[#0D1C11]">PIYO Grill &amp; Restaurant</p>
                      <p className="truncate text-[#5A6D5F]">
                        Km. 64 Tagaytay–Nasugbu Hwy, Bagong Tubig
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <a
                        href={RESTAURANT_INFO.googleMapsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-full border border-[#0D1C11]/15 bg-white px-2 py-1 text-[10px] font-bold text-[#0D1C11] hover:bg-[#E5EDE7]"
                      >
                        <Navigation className="h-2.5 w-2.5 text-[#B08334]" />
                        Maps
                      </a>
                      <a
                        href={RESTAURANT_INFO.wazeUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-full border border-[#0D1C11]/15 bg-white px-2 py-1 text-[10px] font-bold text-[#0D1C11] hover:bg-[#E5EDE7]"
                      >
                        <Compass className="h-2.5 w-2.5 text-[#B08334]" />
                        Waze
                      </a>
                    </div>
                  </div>
                )}

                {isDineIn && (
                  hasVerifiedTable ? (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-[#0D1C11]/20 bg-[#EFE7D6] px-3 py-2 text-xs text-[#0D1C11]">
                      <div className="flex items-center gap-2">
                        <Lock className="h-3.5 w-3.5 shrink-0 text-[#8A5316]" aria-hidden="true" />
                        <span className="font-bold">Table #{activeTable}</span>
                      </div>
                      <span className="rounded-full bg-[#0D1C11]/10 px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-[#46574A]">
                        Fixed · Cannot Edit
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-1.5 rounded-xl border border-amber-700/30 bg-amber-50 px-3 py-2.5 text-[11px] leading-relaxed text-amber-950">
                      <p className="flex items-center gap-1.5 font-bold text-[#08130B]">
                        <Lock className="h-3.5 w-3.5 shrink-0 text-[#8A5316]" aria-hidden="true" />
                        <span>Table Number Locked (Scan Fixed Table QR)</span>
                      </p>
                      <p>
                        To prevent wrong-table orders, Dine-In requires scanning the fixed QR stand
                        on your table (<strong>Table #1 – #12</strong>) at PIYO Tagaytay. Ordering
                        ahead? Switch to <strong>Pick-up</strong> above.
                      </p>
                    </div>
                  )
                )}

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={recipientName}
                    onChange={(e) => {
                      patchPrefs({ recipientName: e.target.value });
                      if (submitError) setSubmitError('');
                    }}
                    placeholder={isDineIn ? 'Your Name (optional)' : 'Your Full Name *'}
                    className="w-full rounded-xl border border-[#0D1C11]/18 bg-[#FAF6EC] px-3 py-2 text-xs text-[#1D231E] placeholder-[#718275] focus:border-[#0D1C11] focus:outline-none"
                  />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => {
                      patchPrefs({ phone: e.target.value });
                      if (submitError) setSubmitError('');
                    }}
                    placeholder={isDineIn ? 'Mobile # (optional)' : 'Mobile # (09XX...) *'}
                    className="w-full rounded-xl border border-[#0D1C11]/18 bg-[#FAF6EC] px-3 py-2 text-xs text-[#1D231E] placeholder-[#718275] focus:border-[#0D1C11] focus:outline-none"
                  />
                </div>

                {!isDineIn && (
                  <>
                    <p className="flex items-center gap-1.5 text-[10.5px] font-medium text-[#4D6354]">
                      <MessageSquare className="h-3 w-3 shrink-0 text-[#B08334]" aria-hidden="true" />
                      <span>Required mobile # receives live order &amp; pick-up ready SMS updates.</span>
                    </p>
                    <div className="flex items-center gap-2">
                      <label
                        htmlFor="checkout-schedule"
                        className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-[#5A6D5F]"
                      >
                        Pick-up:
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
                  </>
                )}

                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Order notes (e.g. extra chili-calamansi, less salt, separate broth)"
                  className="w-full rounded-xl border border-[#0D1C11]/15 bg-[#FAF6EC] px-3 py-2 text-xs text-[#1D231E] placeholder-[#718275] focus:border-[#0D1C11] focus:outline-none"
                />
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
              </div>

              {/* Vouchers & Promos */}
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

              {/* Payment Card — Online Payment + Reference # Verification (or Pay at Counter for Dine-In) */}
              <div className="space-y-3 rounded-2xl border border-[#0D1C11]/16 bg-white/90 p-3.5 shadow-2xs">
                <div className="flex items-center justify-between gap-2">
                  <p className="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#0D1C11]">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                    <span>{isDineIn ? 'Dine-In Settlement' : 'Online Payment & Verification'}</span>
                  </p>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-emerald-900">
                    {isDineIn && payAtCounter
                      ? 'Counter Bill'
                      : isManualRefCheckout
                      ? 'Ref # Verified'
                      : backendCaps.paymongoMode === 'live'
                      ? 'PayMongo Live'
                      : 'PayMongo Ready'}
                  </span>
                </div>

                {/* Dine-In lets guest pick Pay at Counter OR Pay Online */}
                {isDineIn && (
                  <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#FAF6EC] p-1 border border-[#0D1C11]/12">
                    <button
                      type="button"
                      onClick={() => patchPrefs({ payAtCounter: true })}
                      className={`rounded-lg py-1.5 text-[11px] font-bold transition ${
                        payAtCounter
                          ? 'bg-[#0D1C11] text-[#DFB96F]'
                          : 'text-[#4B5E50] hover:text-[#0D1C11]'
                      }`}
                    >
                      Pay at Counter
                    </button>
                    <button
                      type="button"
                      onClick={() => patchPrefs({ payAtCounter: false })}
                      className={`rounded-lg py-1.5 text-[11px] font-bold transition ${
                        !payAtCounter
                          ? 'bg-[#0D1C11] text-[#DFB96F]'
                          : 'text-[#4B5E50] hover:text-[#0D1C11]'
                      }`}
                    >
                      Pay Online
                    </button>
                  </div>
                )}

                {!(isDineIn && payAtCounter) ? (
                  <>
                    {/* When live PayMongo is enabled, let customer choose Manual Ref # OR Instant PayMongo */}
                    {canUsePaymongoInstant && (
                      <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#0D1C11]/12 bg-[#FAF6EC] p-1">
                        <button
                          type="button"
                          onClick={() => {
                            setOnlinePayMode('manual_ref');
                            if (submitError) setSubmitError('');
                          }}
                          className={`rounded-lg py-1.5 text-[11px] font-bold transition ${
                            onlinePayMode === 'manual_ref'
                              ? 'bg-[#0D1C11] text-[#DFB96F]'
                              : 'text-[#4B5E50] hover:text-[#0D1C11]'
                          }`}
                        >
                          Send Transfer + Ref #
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOnlinePayMode('paymongo');
                            if (submitError) setSubmitError('');
                          }}
                          className={`rounded-lg py-1.5 text-[11px] font-bold transition ${
                            onlinePayMode === 'paymongo'
                              ? 'bg-[#0D1C11] text-[#DFB96F]'
                              : 'text-[#4B5E50] hover:text-[#0D1C11]'
                          }`}
                        >
                          PayMongo Instant
                        </button>
                      </div>
                    )}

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

                    {isManualRefCheckout ? (
                      <div className="space-y-3 rounded-2xl border border-[#C69C4E]/45 bg-[#F4EAD4]/85 p-3.5">
                        <div className="flex items-center gap-3">
                          {/* Scannable QR Frame */}
                          <div className="shrink-0 rounded-xl border border-[#0D1C11]/12 bg-white p-1.5 shadow-xs">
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
                            <span className="inline-block rounded-full bg-[#0D1C11] px-2.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-[#DFB96F]">
                              Pay {formatPeso(pricing.total)} · {activePayment.label}
                            </span>
                            <p className="truncate text-xs font-bold text-[#08130B]">
                              {activePayment.accountName}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-xs font-extrabold text-[#0D1C11]">
                                {activePayment.accountNumber}
                              </span>
                              <button
                                type="button"
                                onClick={handleCopyAccount}
                                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#0D1C11] px-2.5 py-0.5 text-[10px] font-bold text-[#DFB96F] transition hover:bg-[#19301F]"
                              >
                                {copiedAccount ? (
                                  <>
                                    <Check className="h-2.5 w-2.5 text-emerald-400" />
                                    <span className="text-emerald-300">Copied</span>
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

                        <p className="text-[11px] leading-snug text-[#46574A]">
                          <strong>Payment First:</strong> Scan the QR or send exact total via{' '}
                          <strong>{activePayment.label}</strong>, then enter your Ref # below. Your
                          order enters our Cashier &amp; Kitchen queue only once payment is received.
                        </p>

                        <div>
                          <label
                            htmlFor="online-payment-ref"
                            className="mb-1 block text-[10px] font-extrabold uppercase tracking-wider text-[#0D1C11]"
                          >
                            {activePayment.label.toUpperCase()} Reference / Transaction # *
                          </label>
                          <input
                            id="online-payment-ref"
                            type="text"
                            maxLength={40}
                            value={paymentRef}
                            onChange={(e) => {
                              setPaymentRef(e.target.value);
                              if (submitError) setSubmitError('');
                            }}
                            placeholder={`Enter ${activePayment.label} Ref # (${activePayment.refExample})`}
                            className="w-full rounded-xl border border-[#0D1C11]/25 bg-white px-3 py-2 font-mono text-xs font-bold uppercase tracking-wider text-[#08130B] placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:tracking-normal placeholder:text-[#718275] focus:border-[#0D1C11] focus:outline-none"
                          />
                        </div>

                        {/* Optional Payment Receipt Screenshot Upload (stored privately; visible only inside PIN-locked /kitchen/ Payments gate) */}
                        <div className="space-y-1.5 border-t border-[#0D1C11]/10 pt-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#0D1C11]">
                              Receipt Screenshot{' '}
                              <span className="font-semibold normal-case text-[#5A6D5F]">
                                (Optional · speeds up verification)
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
                                className="text-[10px] font-bold text-rose-700 hover:underline"
                              >
                                Remove
                              </button>
                            )}
                          </div>

                          {receiptPreviewUrl ? (
                            <div className="flex items-center gap-2.5 rounded-xl border border-emerald-700/25 bg-emerald-50/85 p-2">
                              <img
                                src={receiptPreviewUrl}
                                alt="Uploaded payment receipt preview"
                                className="h-12 w-12 shrink-0 rounded-lg border border-emerald-900/15 object-cover"
                              />
                              <div className="min-w-0 flex-1">
                                <p className="flex items-center gap-1 text-[11px] font-bold text-emerald-900">
                                  <Check className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                                  <span>Receipt Screenshot Attached</span>
                                </p>
                                <p className="text-[10px] text-emerald-800/80">
                                  Stored privately — visible only to PIYO cashier
                                </p>
                              </div>
                            </div>
                          ) : (
                            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#0D1C11]/25 bg-white/85 px-3 py-2 text-[11px] font-bold text-[#0D1C11] transition hover:border-[#0D1C11] hover:bg-white">
                              {receiptUploading ? (
                                <>
                                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#8A5316]" />
                                  <span>Uploading receipt screenshot…</span>
                                </>
                              ) : (
                                <>
                                  <Upload className="h-3.5 w-3.5 text-[#8A5316]" />
                                  <span>Attach {activePayment.shortLabel} Screenshot (JPG / PNG)</span>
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
                            <p className="text-[10.5px] font-semibold text-rose-700">
                              {receiptError}
                            </p>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-xl border border-[#C69C4E]/35 bg-[#F7EFE0] px-3 py-2.5 text-[11px] leading-relaxed text-[#3F4F43]">
                        <p>
                          You&apos;ll be redirected to <strong>PayMongo&apos;s official checkout</strong>{' '}
                          to pay <strong>{formatPeso(pricing.total)}</strong> via{' '}
                          <strong>{activePayment.label}</strong>. Your verified PayMongo reference #
                          is attached automatically once paid.
                        </p>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="rounded-xl border border-[#0D1C11]/12 bg-[#FAF6EC] px-3 py-2.5 text-[11px] text-[#46574A]">
                    Your Dine-In order goes straight to our Km. 64 kitchen now — settle your bill
                    at the counter after your meal.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer Totals & Submit CTA (hidden on Foodpanda Delivery tab) */}
        {!showFoodpandaTab && items.length > 0 && (
          <div className="space-y-2 border-t border-[#0D1C11]/15 bg-[#FAF6EC] px-5 py-3.5 pb-safe">
            <div className="space-y-1 text-xs">
              <div className="flex items-center justify-between text-[#4B5E50]">
                <span>Food Subtotal</span>
                <span className="font-mono font-semibold text-[#0D1C11]">
                  {formatPeso(subtotal)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[#4B5E50]">
                <span>
                  {isDineIn ? 'Dine-In Service' : 'Counter Pick-up (Km. 64)'}
                </span>
                <span className="font-mono font-semibold text-[#0D1C11]">₱0</span>
              </div>
              {pricing.discountAmount > 0 && (
                <div className="flex items-center justify-between font-semibold text-emerald-700">
                  <span>Voucher ({pricing.appliedPromo?.code})</span>
                  <span className="font-mono">-{formatPeso(pricing.discountAmount)}</span>
                </div>
              )}
              <div className="flex items-center justify-between border-t border-dashed border-[#0D1C11]/18 pt-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-[#0D1C11]">
                  Total · {isDineIn && payAtCounter ? 'Counter Bill' : activePayment.label}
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
              onClick={handleSubmitOrder}
              disabled={
                isSubmitting ||
                receiptUploading ||
                pickupPaused ||
                hasSoldOutItems ||
                (isDineIn && !hasVerifiedTable)
              }
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0D1C11] px-4 py-3 text-sm font-bold text-[#FAF6EC] shadow-md transition hover:bg-[#172B1C] disabled:cursor-not-allowed disabled:opacity-55"
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#DFB96F]" />
              ) : isDineIn && payAtCounter ? (
                <ChefHat className="h-4 w-4 text-[#DFB96F]" />
              ) : (
                <ShieldCheck className="h-4 w-4 text-[#DFB96F]" />
              )}
              <span>{ctaLabel}</span>
            </button>

            <p className="text-center text-[10.5px] text-[#5A6D5F]">
              Questions? Call{' '}
              <a
                href={`tel:${RESTAURANT_INFO.mobileTel}`}
                className="font-semibold text-[#0D1C11] underline-offset-2 hover:underline"
              >
                {RESTAURANT_INFO.mobile}
              </a>
            </p>
          </div>
        )}
      </div>

      {/* Live Order Pass & Thermal Receipt Modal */}
      {isReceiptModalOpen &&
        liveOrder &&
        typeof document !== 'undefined' &&
        createPortal(
          (() => {
            const statusInfo = getOrderStatusDisplay(liveOrder);
            const steps = getOrderSteps(liveOrder.orderType);
            const orderNo = String(liveOrder.orderNumber).padStart(4, '0');
            const isReady = liveOrder.status === 'ready' || liveOrder.status === 'completed';
            const isPaid = liveOrder.paymentStatus === 'paid';
            const payLabel = getPaymentMethodLabel(liveOrder.paymentMethod);

            return (
              <div
                className="fixed inset-0 z-[70] flex items-center justify-center bg-[#060E09]/85 p-3 backdrop-blur-md sm:p-5"
                role="dialog"
                aria-modal="true"
                onClick={(e) => {
                  e.stopPropagation();
                  closeModalAndDrawer();
                }}
              >
                <div
                  className="relative flex max-h-[94dvh] w-full max-w-[460px] flex-col overflow-hidden rounded-3xl border border-[#DFB96F]/30 bg-[#0D1C11] shadow-[0_32px_90px_-12px_rgba(0,0,0,0.85)]"
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Live Status Header */}
                  <div className="border-b border-white/10 bg-[#0A180F] px-4 py-3.5 text-[#FAF6EC]">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#DFB96F]">
                            Order #{orderNo} · {liveOrder.orderType}
                            {liveOrder.tableNumber ? ` · T#${liveOrder.tableNumber}` : ''}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider ring-1 ${
                              isPaid
                                ? 'bg-emerald-500/20 text-emerald-200 ring-emerald-400/35'
                                : 'bg-amber-500/20 text-amber-200 ring-amber-400/35'
                            }`}
                          >
                            {isPaid
                              ? `Paid · ${payLabel}`
                              : liveOrder.status === 'pending_payment'
                              ? `Payment Pending · ${payLabel}`
                              : payLabel}
                          </span>
                        </div>
                        <h4 className="mt-1 font-serif text-lg font-semibold leading-tight">
                          {statusInfo.customerLabel}
                        </h4>
                        <p className="mt-0.5 text-[11px] text-[#9BB0A1]">
                          {statusInfo.customerHint}
                        </p>
                        {liveOrder.status === 'pending_payment' && (
                          <p className="mt-1.5 rounded-lg border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-[10px] font-semibold text-amber-200">
                            Not yet sent to Cashier/Kitchen — releases automatically once payment is confirmed received.
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={closeModalAndDrawer}
                        aria-label="Close order pass"
                        className="rounded-full p-1.5 text-[#9BB0A1] transition hover:bg-white/10 hover:text-white"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    {liveOrder.status !== 'cancelled' && (
                      <div className="mt-3 grid grid-cols-4 gap-1.5">
                        {steps.map((step, i) => {
                          const reached = statusInfo.stepIndex >= i;
                          return (
                            <div key={step.key} className="space-y-1">
                              <div
                                className={`h-1 rounded-full transition-colors ${
                                  reached
                                    ? isReady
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

                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      {liveOrder.paymentRef && (
                        <button
                          type="button"
                          onClick={() => handleCopyPaymentRef(liveOrder.paymentRef)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[#DFB96F]/35 bg-[#DFB96F]/12 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#DFB96F] transition hover:bg-[#DFB96F]/20"
                          title="Copy Payment Reference Number"
                        >
                          <ShieldCheck className="h-3 w-3 shrink-0" />
                          <span>Ref #: {liveOrder.paymentRef}</span>
                          {copiedRef ? (
                            <Check className="h-3 w-3 text-emerald-400" />
                          ) : (
                            <Copy className="h-3 w-3 opacity-80" />
                          )}
                        </button>
                      )}
                      {liveOrder.phone && (
                        <p className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-200">
                          <MessageSquare className="h-3 w-3 text-emerald-400" />
                          <span>
                            {liveOrder.smsNotifiedStatus
                              ? `SMS update sent (${liveOrder.smsNotifiedVia === 'Auto' ? 'Auto SMS' : 'SMS'}) → ${liveOrder.phone}`
                              : `SMS alerts enabled → ${liveOrder.phone}`}
                          </span>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Thermal Receipt Body */}
                  <div className="flex-1 overflow-y-auto bg-[#FAF6EC] px-3 py-4">
                    <ReceiptPrinter
                      store="PIYO GRILL & RESTO"
                      address="Km. 64 Tagaytay–Nasugbu Hwy"
                      currency="₱"
                      taxRate={0}
                      makerMark="PIYO"
                      autoPrint
                      embedded
                      orderNumber={liveOrder.orderNumber}
                      orderType={liveOrder.orderType}
                      customer={liveOrder.customer}
                      phone={liveOrder.phone}
                      notes={liveOrder.notes}
                      items={liveOrder.items}
                      deliveryFee={0}
                      discountAmount={liveOrder.discountAmount || 0}
                      promoCode={liveOrder.promoCode}
                      paymentMethod={payLabel}
                      paymentRef={liveOrder.paymentRef}
                      footerNote="SALAMAT PO · PIYO"
                    />
                  </div>

                  {/* Action Footer */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#0A180F] px-4 py-3 text-xs">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCopySummary}
                        className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/8 px-3 py-1.5 text-[11px] font-bold text-[#FAF6EC] hover:bg-white/15"
                      >
                        {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>{copied ? 'Copied' : 'Copy'}</span>
                      </button>
                      {smsHref && (
                        <a
                          href={smsHref}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[#DFB96F]/35 bg-[#DFB96F]/12 px-3 py-1.5 text-[11px] font-bold text-[#DFB96F] hover:bg-[#DFB96F]/25"
                        >
                          <Phone className="h-3.5 w-3.5" />
                          <span>SMS Copy</span>
                        </a>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={closeModalAndDrawer}
                      className="rounded-full bg-[#DFB96F] px-4 py-1.5 text-[11px] font-bold text-[#08130B] hover:bg-[#E7C88B]"
                    >
                      Done
                    </button>
                  </div>
                </div>
              </div>
            );
          })(),
          document.body
        )}
    </div>
  );
}
