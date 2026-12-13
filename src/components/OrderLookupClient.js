'use client';

import { useState } from 'react';
import Link from 'next/link';
import { formatDateIN, formatINR } from '@/lib/formatters';
import { buildOrderWhatsAppUrl } from '@/lib/notifications';
import { ShieldIcon } from './Icons';

export default function OrderLookupClient() {
  const [orderId, setOrderId] = useState('');
  const [contact, setContact] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [order, setOrder] = useState(null);

  const handleLookup = async (e) => {
    e.preventDefault();
    setError('');
    setOrder(null);

    if (!orderId.trim() || !contact.trim()) {
      setError('Enter both your Order ID (e.g. SUV-2401) and phone number or email.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/orders/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: orderId.trim(),
          contact: contact.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not find matching order.');
      }
      setOrder(data.order);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="pt-32 md:pt-36 pb-20 px-4 md:px-8">
      <div className="max-w-2xl mx-auto space-y-8">
        <div className="space-y-3 text-center no-print">
          <div className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-gold-400">
            <ShieldIcon className="w-3.5 h-3.5 text-emerald-heritage" />
            <span>Vault Dispatch Status</span>
          </div>
          <h1 className="font-serif text-3xl md:text-4xl text-luxury-ivory">Track Your Order</h1>
          <p className="text-xs sm:text-sm text-luxury-muted">
            Enter your SUVARNA order reference and the phone number or email used at checkout.
          </p>
        </div>

        <form onSubmit={handleLookup} noValidate className="luxury-card p-6 rounded-sm space-y-4 no-print">
          {error && (
            <div role="alert" className="p-3 bg-sindoor/10 border border-sindoor/40 text-red-700 text-xs rounded-sm">
              {error}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="lookup-order-id" className="block text-xs uppercase tracking-wider text-luxury-muted mb-1.5">
                Order ID
              </label>
              <input
                id="lookup-order-id"
                type="text"
                value={orderId}
                onChange={(e) => setOrderId(e.target.value)}
                placeholder="SUV-2401"
                spellCheck={false}
                className="field-control w-full min-h-11 px-3.5 bg-luxury-card border border-[#b89f78] text-sm text-luxury-ivory rounded-sm focus:border-gold-400"
              />
            </div>

            <div>
              <label htmlFor="lookup-contact" className="block text-xs uppercase tracking-wider text-luxury-muted mb-1.5">
                Phone or Email
              </label>
              <input
                id="lookup-contact"
                type="text"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="+91 98290 12345 or email"
                spellCheck={false}
                className="field-control w-full min-h-11 px-3.5 bg-luxury-card border border-[#b89f78] text-sm text-luxury-ivory rounded-sm focus:border-gold-400"
              />
            </div>
          </div>

          <button type="submit" disabled={loading} className="w-full luxury-button disabled:opacity-60">
            {loading ? 'Checking Vault Records…' : 'Check Order Status'}
          </button>
        </form>

        {order && (
          <div className="luxury-card p-6 rounded-sm space-y-5 print-invoice">
            <div className="flex flex-wrap items-start justify-between gap-2 pb-4 border-b border-luxury-border">
              <div>
                <p className="text-[11px] uppercase tracking-[0.18em] text-gold-400">
                  SUVARNA Heritage Jewels · GST Tax Invoice (HSN 7113)
                </p>
                <p className="text-xs font-mono text-gold-300 mt-1">
                  {order.id} · Issued {formatDateIN(order.createdAt)}
                </p>
                <h2 className="font-serif text-xl text-luxury-ivory mt-0.5">{order.customerName}</h2>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="px-2.5 py-1 rounded-sm bg-gold-500/15 border border-gold-500/40 text-gold-300 font-medium">
                  {order.status}
                </span>
                <span className="px-2.5 py-1 rounded-sm bg-luxury-surface border border-luxury-border text-luxury-muted">
                  {order.paymentStatus}
                </span>
              </div>
            </div>

            <ul className="divide-y divide-luxury-border/60 text-xs">
              {order.items.map((item, idx) => (
                <li key={`${item.productId}-${idx}`} className="py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-luxury-ivory font-medium">{item.name}</p>
                    <p className="text-luxury-muted">
                      {item.size} · {item.purity} · HSN 7113 · Qty {item.quantity}
                    </p>
                  </div>
                  <span className="text-gold-300 font-mono tabular-nums">
                    {formatINR(item.price * item.quantity)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="pt-3 border-t border-luxury-border space-y-1 text-xs">
              <div className="flex justify-between text-luxury-muted">
                <span>Taxable Subtotal</span>
                <span className="tabular-nums">{formatINR(order.totals.subtotal)}</span>
              </div>
              <div className="flex justify-between text-luxury-muted">
                <span>CGST + SGST / IGST (3% Precious Jewelry)</span>
                <span className="tabular-nums">{formatINR(order.totals.gstAmount)}</span>
              </div>
              <div className="flex justify-between text-luxury-muted">
                <span>Insured Vault Delivery</span>
                <span className="tabular-nums">
                  {order.totals.shippingFee === 0 ? 'Complimentary' : formatINR(order.totals.shippingFee)}
                </span>
              </div>
              <div className="flex justify-between text-sm font-semibold text-gold-300 pt-2 border-t border-luxury-border/60">
                <span>Invoice Total ({order.paymentMethod})</span>
                <span className="tabular-nums">{formatINR(order.totals.total)}</span>
              </div>
            </div>

            <div className="pt-3 border-t border-luxury-border/60 flex flex-wrap items-center justify-between gap-3 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="luxury-outline-button text-xs"
              >
                Print / Save GST Tax Invoice
              </button>
              <a
                href={buildOrderWhatsAppUrl(order)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-emerald-heritage hover:underline"
              >
                Message Curator on WhatsApp →
              </a>
            </div>
          </div>
        )}

        <div className="text-center text-xs no-print">
          <Link href="/" className="text-gold-400 hover:text-gold-300 underline">
            ← Return to Storefront
          </Link>
        </div>
      </div>
    </div>
  );
}
