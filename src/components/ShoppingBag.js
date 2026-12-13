'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useStore } from '@/context/StoreContext';
import { calculateOrderTotals, formatINR, validateOrderPayload } from '@/lib/formatters';
import { buildOrderWhatsAppUrl } from '@/lib/notifications';
import { CloseIcon, MinusIcon, PlusIcon, ShieldIcon, TrashIcon } from './Icons';

function loadRazorpayCheckoutScript() {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function ShoppingBag() {
  const {
    products,
    cart,
    cartCount,
    isBagOpen,
    setIsBagOpen,
    updateCartQuantity,
    removeFromCart,
    placeOrder,
    completeExternalOrder,
    lastOrder,
    setLastOrder,
  } = useStore();

  const dialogRef = useRef(null);
  const [step, setStep] = useState('bag'); // 'bag' | 'checkout' | 'receipt'
  const [submitting, setSubmitting] = useState(false);
  const [razorpayEnabled, setRazorpayEnabled] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [formData, setFormData] = useState({
    customerName: '',
    phone: '',
    email: '',
    address: '',
    paymentMethod: 'UPI (GPay / PhonePe)',
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isBagOpen && !dialog.open) {
      dialog.showModal();
      fetch('/api/payments/config')
        .then((r) => (r.ok ? r.json() : null))
        .then((cfg) => {
          if (cfg?.enabled) {
            setRazorpayEnabled(true);
            setFormData((prev) =>
              prev.paymentMethod === 'UPI (GPay / PhonePe)'
                ? { ...prev, paymentMethod: 'Razorpay (UPI / Cards / NetBanking)' }
                : prev
            );
          }
        })
        .catch(() => {});
    } else if (!isBagOpen && dialog.open) {
      dialog.close();
    }
  }, [isBagOpen]);

  useEffect(() => {
    if (lastOrder) setStep('receipt');
  }, [lastOrder]);

  const handleClose = () => {
    setIsBagOpen(false);
    if (step === 'receipt') {
      setLastOrder(null);
      setStep('bag');
    } else if (step === 'checkout' && cart.length === 0) {
      setStep('bag');
    }
  };

  const totals = calculateOrderTotals(cart);

  const handleFieldChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (formErrors[name]) {
      setFormErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  };

  const handleCheckoutSubmit = async (e) => {
    e.preventDefault();
    setServerError('');

    const payload = { ...formData, items: cart };
    const validation = validateOrderPayload(payload);
    if (!validation.valid) {
      setFormErrors(validation.errors);
      const firstKey = Object.keys(validation.errors)[0];
      const firstField = e.currentTarget.querySelector(`[name="${firstKey}"]`);
      firstField?.focus();
      return;
    }

    setSubmitting(true);
    try {
      if (
        formData.paymentMethod === 'Razorpay (UPI / Cards / NetBanking)' &&
        razorpayEnabled
      ) {
        const loaded = await loadRazorpayCheckoutScript();
        if (!loaded || !window.Razorpay) {
          throw new Error('Could not load Razorpay gateway. Use Bank Transfer / Concierge option.');
        }
        const orderRes = await fetch('/api/payments/razorpay/order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const orderData = await orderRes.json();
        if (!orderRes.ok) {
          if (orderData.errors) setFormErrors(orderData.errors);
          throw new Error(orderData.error || 'Could not initiate Razorpay checkout.');
        }

        await new Promise((resolve, reject) => {
          const rzp = new window.Razorpay({
            key: orderData.keyId,
            amount: orderData.amount,
            currency: orderData.currency || 'INR',
            name: 'SUVARNA Heritage Jewels',
            description: 'BIS 916 Hallmarked Jewelry Order',
            order_id: orderData.razorpayOrderId,
            prefill: {
              name: formData.customerName,
              email: formData.email || undefined,
              contact: formData.phone,
            },
            theme: { color: '#D4AF37' },
            modal: {
              ondismiss: () => reject(new Error('Payment window closed before completion.')),
            },
            handler: async (response) => {
              try {
                const verifyRes = await fetch('/api/payments/razorpay/verify', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    ...response,
                    orderDetails: payload,
                  }),
                });
                const verifyData = await verifyRes.json();
                if (!verifyRes.ok) {
                  throw new Error(verifyData.error || 'Payment verification failed.');
                }
                await completeExternalOrder(verifyData.order);
                resolve();
              } catch (verifyErr) {
                reject(verifyErr);
              }
            },
          });
          rzp.on('payment.failed', (resp) => {
            reject(new Error(resp?.error?.description || 'Razorpay payment failed.'));
          });
          rzp.open();
        });
      } else {
        await placeOrder(formData);
      }

      setFormData({
        customerName: '',
        phone: '',
        email: '',
        address: '',
        paymentMethod: razorpayEnabled
          ? 'Razorpay (UPI / Cards / NetBanking)'
          : 'UPI (GPay / PhonePe)',
      });
      setFormErrors({});
      setStep('receipt');
    } catch (err) {
      setServerError(err.message || 'Unable to process order right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="shopping-bag-title"
      className="drawer-dialog"
      onCancel={(e) => {
        e.preventDefault();
        handleClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) handleClose();
      }}
    >
      <div className="flex flex-col h-full bg-luxury-surface text-luxury-ivory">
        {/* Header */}
        <div className="px-6 py-5 border-b border-luxury-border flex items-center justify-between gap-4">
          <div>
            <h2 id="shopping-bag-title" className="font-serif text-2xl gold-text">
              {step === 'receipt'
                ? 'Order Confirmed'
                : step === 'checkout'
                  ? 'Insured Checkout'
                  : `Royal Bag (${cartCount})`}
            </h2>
            <p className="text-[11px] text-luxury-muted uppercase tracking-wider mt-0.5">
              BIS 916 Certified · Brinks / Sequel Insured Transit
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close shopping bag"
            className="min-w-11 min-h-11 inline-flex items-center justify-center text-luxury-muted hover:text-luxury-ivory cursor-pointer"
          >
            <CloseIcon />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {step === 'receipt' && lastOrder ? (
            <div className="space-y-6 animate-fade-in">
              <div className="p-5 luxury-card rounded-sm space-y-2 border-emerald-heritage/40">
                <div className="flex items-center gap-2 text-emerald-heritage text-xs uppercase tracking-widest font-semibold">
                  <ShieldIcon className="w-4 h-4" />
                  <span>Vault Reservation Confirmed</span>
                </div>
                <p className="font-serif text-2xl text-luxury-ivory tabular-nums">
                  Order #{lastOrder.id}
                </p>
                <p className="text-xs text-luxury-muted">
                  Payment:{' '}
                  <strong
                    className={
                      lastOrder.paymentStatus === 'Paid'
                        ? 'text-emerald-heritage'
                        : 'text-gold-300'
                    }
                  >
                    {lastOrder.paymentStatus || 'Pending Verification'}
                  </strong>
                  {lastOrder.razorpayPaymentId && (
                    <span className="block font-mono text-[11px] text-luxury-ivory mt-0.5">
                      Ref: {lastOrder.razorpayPaymentId}
                    </span>
                  )}
                </p>
                <p className="text-xs text-luxury-muted leading-relaxed">
                  Thank you, {lastOrder.customerName}. Our Jaipur dispatch concierge will confirm hallmark certification &amp; insured courier tracking on{' '}
                  <strong className="text-luxury-ivory">{lastOrder.phone}</strong>.
                </p>
              </div>

              <div className="space-y-3 text-sm">
                <h3 className="text-xs uppercase tracking-widest text-gold-400">Pieces Reserved</h3>
                {lastOrder.items.map((item, idx) => (
                  <div
                    key={`${item.productId}-${idx}`}
                    className="flex justify-between gap-4 py-2 border-b border-luxury-border/60"
                  >
                    <div>
                      <p className="font-serif text-base text-luxury-ivory">{item.name}</p>
                      <p className="text-xs text-luxury-muted">
                        {item.size} · Qty {item.quantity}
                      </p>
                    </div>
                    <p className="tabular-nums text-gold-300 font-medium">
                      {formatINR(item.price * item.quantity)}
                    </p>
                  </div>
                ))}
                <div className="pt-2 space-y-1.5 text-xs text-luxury-muted tabular-nums">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span>{formatINR(lastOrder.totals.subtotal)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>GST (3% Indian Bullion Tax)</span>
                    <span>{formatINR(lastOrder.totals.gstAmount)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Insured Vault Delivery</span>
                    <span className={lastOrder.totals.shippingFee === 0 ? 'text-emerald-heritage' : ''}>
                      {lastOrder.totals.shippingFee === 0
                        ? 'Complimentary'
                        : formatINR(lastOrder.totals.shippingFee)}
                    </span>
                  </div>
                  <div className="flex justify-between text-base font-semibold text-gold-300 pt-2 border-t border-luxury-border">
                    <span>Total Payable</span>
                    <span>{formatINR(lastOrder.totals.total)}</span>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={handleClose}
                  className="w-full luxury-button"
                >
                  Continue Exploring
                </button>
                <div className="flex flex-wrap items-center justify-between gap-3 text-xs pt-1">
                  <Link
                    href="/orders"
                    onClick={handleClose}
                    className="text-gold-400 hover:text-gold-300 underline"
                  >
                    Track this order anytime →
                  </Link>
                  <a
                    href={buildOrderWhatsAppUrl(lastOrder)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-emerald-heritage hover:underline"
                  >
                    WhatsApp Concierge
                  </a>
                </div>
              </div>
            </div>
          ) : cart.length === 0 ? (
            <div className="py-16 text-center space-y-4">
              <p className="font-serif text-2xl text-luxury-ivory">Your royal bag is empty</p>
              <p className="text-sm text-luxury-muted max-w-xs mx-auto">
                Select any handcrafted Kundan, Temple, or Polki piece from our gallery to begin.
              </p>
              <button
                type="button"
                onClick={handleClose}
                className="luxury-outline-button"
              >
                Explore Collection
              </button>
            </div>
          ) : step === 'checkout' ? (
            <form id="checkout-form" onSubmit={handleCheckoutSubmit} noValidate className="space-y-4">
              <button
                type="button"
                onClick={() => setStep('bag')}
                className="text-xs uppercase tracking-wider text-gold-400 hover:text-gold-300 cursor-pointer"
              >
                ← Back to Bag Items
              </button>

              {serverError && (
                <div role="alert" className="p-3 bg-sindoor/10 border border-sindoor/40 text-red-700 text-xs rounded-sm">
                  {serverError}
                </div>
              )}

              <div>
                <label htmlFor="checkout-name" className="block text-xs uppercase tracking-wider text-luxury-muted mb-1.5">
                  Full Name <span aria-hidden="true" className="text-gold-400">*</span>
                </label>
                <input
                  id="checkout-name"
                  name="customerName"
                  type="text"
                  autoComplete="name"
                  required
                  value={formData.customerName}
                  onChange={handleFieldChange}
                  aria-invalid={formErrors.customerName ? 'true' : 'false'}
                  aria-describedby={formErrors.customerName ? 'checkout-name-err' : undefined}
                  placeholder="e.g. Ananya Sharma…"
                  className="field-control w-full min-h-11 px-3.5 bg-luxury-card border border-luxury-border text-sm text-luxury-ivory rounded-sm focus:border-gold-400"
                />
                {formErrors.customerName && (
                  <p id="checkout-name-err" className="text-xs text-red-700 mt-1">
                    {formErrors.customerName}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="checkout-phone" className="block text-xs uppercase tracking-wider text-luxury-muted mb-1.5">
                  Mobile Number <span aria-hidden="true" className="text-gold-400">*</span>
                </label>
                <input
                  id="checkout-phone"
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  required
                  value={formData.phone}
                  onChange={handleFieldChange}
                  aria-invalid={formErrors.phone ? 'true' : 'false'}
                  aria-describedby={formErrors.phone ? 'checkout-phone-err' : undefined}
                  placeholder="+91 98765 43210…"
                  className="field-control w-full min-h-11 px-3.5 bg-luxury-card border border-luxury-border text-sm text-luxury-ivory rounded-sm focus:border-gold-400"
                />
                {formErrors.phone && (
                  <p id="checkout-phone-err" className="text-xs text-red-700 mt-1">
                    {formErrors.phone}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="checkout-email" className="block text-xs uppercase tracking-wider text-luxury-muted mb-1.5">
                  Email (For BIS Certificate Copy)
                </label>
                <input
                  id="checkout-email"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  spellCheck={false}
                  value={formData.email}
                  onChange={handleFieldChange}
                  aria-invalid={formErrors.email ? 'true' : 'false'}
                  aria-describedby={formErrors.email ? 'checkout-email-err' : undefined}
                  placeholder="name@example.in…"
                  className="field-control w-full min-h-11 px-3.5 bg-luxury-card border border-luxury-border text-sm text-luxury-ivory rounded-sm focus:border-gold-400"
                />
                {formErrors.email && (
                  <p id="checkout-email-err" className="text-xs text-red-700 mt-1">
                    {formErrors.email}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="checkout-address" className="block text-xs uppercase tracking-wider text-luxury-muted mb-1.5">
                  Insured Delivery Address &amp; PIN Code <span aria-hidden="true" className="text-gold-400">*</span>
                </label>
                <textarea
                  id="checkout-address"
                  name="address"
                  rows={3}
                  autoComplete="street-address"
                  required
                  value={formData.address}
                  onChange={handleFieldChange}
                  aria-invalid={formErrors.address ? 'true' : 'false'}
                  aria-describedby={formErrors.address ? 'checkout-address-err' : undefined}
                  placeholder="House/Flat, Street, City, State, PIN Code…"
                  className="field-control w-full px-3.5 py-2.5 bg-luxury-card border border-luxury-border text-sm text-luxury-ivory rounded-sm focus:border-gold-400"
                />
                {formErrors.address && (
                  <p id="checkout-address-err" className="text-xs text-red-700 mt-1">
                    {formErrors.address}
                  </p>
                )}
              </div>

              <fieldset className="space-y-2 pt-1">
                <legend className="text-xs uppercase tracking-wider text-luxury-muted mb-1.5">
                  Payment Preference
                </legend>
                {razorpayEnabled && (
                  <label className="flex items-start gap-3 p-3 luxury-card rounded-sm text-xs text-luxury-ivory hover:border-gold-500/50 cursor-pointer">
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="Razorpay (UPI / Cards / NetBanking)"
                      checked={formData.paymentMethod === 'Razorpay (UPI / Cards / NetBanking)'}
                      onChange={handleFieldChange}
                      className="accent-gold-500 w-4 h-4 mt-0.5"
                    />
                    <span>
                      <strong className="block text-gold-300">
                        Razorpay Online (UPI / Cards / NetBanking)
                      </strong>
                      <span className="text-[11px] text-luxury-muted">
                        Instant verified payment via Razorpay gateway.
                      </span>
                    </span>
                  </label>
                )}
                {[
                  'UPI (GPay / PhonePe)',
                  'Bank Transfer (RTGS / NEFT)',
                  'Salon Pickup (Jaipur / Mumbai)',
                ].map((method) => (
                  <label
                    key={method}
                    className="flex items-center gap-3 p-3 luxury-card rounded-sm cursor-pointer text-xs text-luxury-ivory hover:border-gold-500/50"
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={method}
                      checked={formData.paymentMethod === method}
                      onChange={handleFieldChange}
                      className="accent-gold-500 w-4 h-4"
                    />
                    <span>{method}</span>
                  </label>
                ))}
              </fieldset>
            </form>
          ) : (
            <ul className="space-y-4">
              {cart.map((item) => {
                const liveProduct = products.find((p) => p.id === item.productId);
                const liveStock = liveProduct ? liveProduct.stock : item.maxStock || 10;
                const totalInCartForProduct = cart
                  .filter((c) => c.productId === item.productId)
                  .reduce((sum, c) => sum + c.quantity, 0);
                const atMaxStock = totalInCartForProduct >= liveStock;

                return (
                <li
                  key={`${item.productId}-${item.size}`}
                  className="p-3.5 luxury-card rounded-sm flex gap-4"
                >
                  <img
                    src={item.image}
                    alt={item.name}
                    width={84}
                    height={84}
                    className="w-20 h-20 object-cover rounded-sm shrink-0 bg-luxury-black"
                  />
                  <div className="flex-1 min-w-0 space-y-1">
                    <p className="font-serif text-base text-luxury-ivory truncate">{item.name}</p>
                    <p className="text-[11px] text-luxury-muted">
                      {item.size} · {item.purity} · {item.weightGrams}g
                    </p>
                    <p className="text-sm font-semibold text-gold-300 tabular-nums">
                      {formatINR(item.price * item.quantity)}
                    </p>

                    <div className="flex items-center justify-between pt-2 gap-2">
                      <div className="flex items-center gap-2">
                        <div className="inline-flex items-center border border-luxury-border rounded-sm">
                          <button
                            type="button"
                            onClick={() => updateCartQuantity(item.productId, item.size, -1)}
                            aria-label={`Decrease quantity of ${item.name}`}
                            className="w-8 h-8 inline-flex items-center justify-center text-luxury-muted hover:text-luxury-ivory cursor-pointer"
                          >
                            <MinusIcon className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-2.5 text-xs tabular-nums">{item.quantity}</span>
                          <button
                            type="button"
                            disabled={atMaxStock}
                            onClick={() => updateCartQuantity(item.productId, item.size, 1)}
                            aria-label={`Increase quantity of ${item.name}`}
                            className={`w-8 h-8 inline-flex items-center justify-center transition-colors ${
                              atMaxStock
                                ? 'text-luxury-muted/40 cursor-not-allowed'
                                : 'text-luxury-muted hover:text-luxury-ivory cursor-pointer'
                            }`}
                          >
                            <PlusIcon className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        {atMaxStock && (
                          <span className="text-[11px] text-gold-400">Max stock</span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => removeFromCart(item.productId, item.size)}
                        aria-label={`Remove ${item.name} from bag`}
                        className="w-8 h-8 inline-flex items-center justify-center text-luxury-muted hover:text-red-700 cursor-pointer"
                      >
                        <TrashIcon className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer Summary */}
        {cart.length > 0 && step !== 'receipt' && (
          <div className="p-6 border-t border-luxury-border bg-luxury-black/60 space-y-4">
            <div className="space-y-1.5 text-xs text-luxury-muted tabular-nums">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatINR(totals.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>GST (3%)</span>
                <span>{formatINR(totals.gstAmount)}</span>
              </div>
              <div className="flex justify-between">
                <span>Insured Vault Delivery</span>
                <span className={totals.shippingFee === 0 ? 'text-emerald-heritage' : ''}>
                  {totals.shippingFee === 0 ? 'Complimentary' : formatINR(totals.shippingFee)}
                </span>
              </div>
              <div className="flex justify-between text-base font-semibold text-gold-300 pt-2 border-t border-luxury-border">
                <span>Total</span>
                <span>{formatINR(totals.total)}</span>
              </div>
            </div>

            {step === 'bag' ? (
              <button
                key="proceed-to-checkout"
                type="button"
                onClick={() => {
                  setFormErrors({});
                  setServerError('');
                  setStep('checkout');
                }}
                className="w-full luxury-button"
              >
                Proceed to Checkout
              </button>
            ) : (
              <button
                key="place-order-submit"
                type="submit"
                form="checkout-form"
                disabled={submitting}
                className="w-full luxury-button disabled:opacity-60"
              >
                {submitting ? 'Confirming Order…' : `Place Order · ${formatINR(totals.total)}`}
              </button>
            )}
          </div>
        )}
      </div>
    </dialog>
  );
}
