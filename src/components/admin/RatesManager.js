'use client';

import { useState } from 'react';
import { calculateMetalEstimate, formatDateIN, formatINR, validateRatesPayload } from '@/lib/formatters';

export default function RatesManager({ rates, onMutated, onNotify }) {
  const [form, setForm] = useState({
    gold24k: String(rates?.gold24k ?? 7940),
    gold22k: String(rates?.gold22k ?? 7280),
    gold18k: String(rates?.gold18k ?? 5960),
    makingPct: String(rates?.makingPct ?? 14),
  });
  const [repriceCatalog, setRepriceCatalog] = useState(false);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [sampleWeight, setSampleWeight] = useState('50');
  const [samplePurity, setSamplePurity] = useState('22K BIS 916');

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const payload = {
      gold24k: Number(form.gold24k),
      gold22k: Number(form.gold22k),
      gold18k: Number(form.gold18k),
      makingPct: Number(form.makingPct),
    };
    const validation = validateRatesPayload(payload);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/rates', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, repriceCatalog }),
      });
      if (!res.ok) throw new Error('Failed to update bullion rates');
      await onMutated();
      onNotify(
        repriceCatalog
          ? 'Live gold rates published & catalog prices recalculated.'
          : 'Live gold rates updated across Storefront & Quick View calculators.'
      );
    } catch (err) {
      onNotify(err.message);
    } finally {
      setSaving(false);
    }
  };

  const previewEstimate = calculateMetalEstimate(Number(sampleWeight) || 0, samplePurity, {
    gold24k: Number(form.gold24k) || 0,
    gold22k: Number(form.gold22k) || 0,
    gold18k: Number(form.gold18k) || 0,
    makingPct: Number(form.makingPct) || 14,
  });

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 luxury-card p-6 rounded-sm space-y-5">
        <div className="flex items-center justify-between border-b border-luxury-border pb-4">
          <div>
            <h2 className="font-serif text-2xl text-luxury-ivory">Daily Bullion &amp; Making Rates</h2>
            <p className="text-xs text-luxury-muted mt-0.5">
              Last published: {formatDateIN(rates?.updatedAt)} · Syncs live to storefront ticker
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="rate-24k" className="block text-xs uppercase tracking-wider text-luxury-muted mb-1">
                24K Pure Gold (₹ / gram)
              </label>
              <input
                id="rate-24k"
                name="gold24k"
                type="number"
                min="1"
                required
                value={form.gold24k}
                onChange={handleChange}
                aria-invalid={errors.gold24k ? 'true' : 'false'}
                className="field-control w-full min-h-11 px-3.5 bg-luxury-card border border-[#b89f78] text-sm text-luxury-ivory rounded-sm tabular-nums"
              />
              {errors.gold24k && <p className="text-xs text-red-700 mt-1">{errors.gold24k}</p>}
            </div>

            <div>
              <label htmlFor="rate-22k" className="block text-xs uppercase tracking-wider text-luxury-muted mb-1">
                22K BIS 916 Gold (₹ / gram)
              </label>
              <input
                id="rate-22k"
                name="gold22k"
                type="number"
                min="1"
                required
                value={form.gold22k}
                onChange={handleChange}
                aria-invalid={errors.gold22k ? 'true' : 'false'}
                className="field-control w-full min-h-11 px-3.5 bg-luxury-card border border-[#b89f78] text-sm text-luxury-ivory rounded-sm tabular-nums"
              />
              {errors.gold22k && <p className="text-xs text-red-700 mt-1">{errors.gold22k}</p>}
            </div>

            <div>
              <label htmlFor="rate-18k" className="block text-xs uppercase tracking-wider text-luxury-muted mb-1">
                18K Studded Gold (₹ / gram)
              </label>
              <input
                id="rate-18k"
                name="gold18k"
                type="number"
                min="1"
                required
                value={form.gold18k}
                onChange={handleChange}
                aria-invalid={errors.gold18k ? 'true' : 'false'}
                className="field-control w-full min-h-11 px-3.5 bg-luxury-card border border-[#b89f78] text-sm text-luxury-ivory rounded-sm tabular-nums"
              />
              {errors.gold18k && <p className="text-xs text-red-700 mt-1">{errors.gold18k}</p>}
            </div>

            <div>
              <label htmlFor="rate-making" className="block text-xs uppercase tracking-wider text-luxury-muted mb-1">
                Default Karigar Making (%)
              </label>
              <input
                id="rate-making"
                name="makingPct"
                type="number"
                step="0.5"
                min="0"
                max="50"
                required
                value={form.makingPct}
                onChange={handleChange}
                aria-invalid={errors.makingPct ? 'true' : 'false'}
                className="field-control w-full min-h-11 px-3.5 bg-luxury-card border border-[#b89f78] text-sm text-luxury-ivory rounded-sm tabular-nums"
              />
              {errors.makingPct && <p className="text-xs text-red-700 mt-1">{errors.makingPct}</p>}
            </div>
          </div>

          <label className="flex items-start gap-2.5 text-xs text-luxury-muted cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={repriceCatalog}
              onChange={(e) => setRepriceCatalog(e.target.checked)}
              className="accent-gold-500 w-4 h-4 mt-0.5"
            />
            <span>
              Also recalculate catalog piece prices from new bullion rates &amp; making %
            </span>
          </label>

          <button type="submit" disabled={saving} className="luxury-button disabled:opacity-60">
            {saving ? 'Publishing Rates…' : 'Publish Today’s Bullion Rates'}
          </button>
        </form>
      </div>

      {/* Pricing Estimator */}
      <div className="lg:col-span-5 luxury-card p-6 rounded-sm space-y-5">
        <div>
          <h3 className="font-serif text-xl text-gold-300">Karigar Quote Estimator</h3>
          <p className="text-xs text-luxury-muted mt-0.5">
            Simulate custom bridal quotes using active rates + 3% Indian GST.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="calc-weight" className="block text-xs uppercase tracking-wider text-luxury-muted mb-1">
              Net Gold (g)
            </label>
            <input
              id="calc-weight"
              type="number"
              min="1"
              value={sampleWeight}
              onChange={(e) => setSampleWeight(e.target.value)}
              className="w-full min-h-10 px-3 bg-luxury-card border border-[#b89f78] text-sm text-luxury-ivory rounded-sm tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="calc-purity" className="block text-xs uppercase tracking-wider text-luxury-muted mb-1">
              Purity
            </label>
            <select
              id="calc-purity"
              value={samplePurity}
              onChange={(e) => setSamplePurity(e.target.value)}
              className="w-full min-h-10 px-3 bg-luxury-card border border-[#b89f78] text-sm text-luxury-ivory rounded-sm"
            >
              <option value="24K Gold Foil">24K</option>
              <option value="22K BIS 916">22K (916)</option>
              <option value="18K Gold">18K</option>
            </select>
          </div>
        </div>

        <dl className="space-y-2 text-xs border-t border-luxury-border pt-4 tabular-nums">
          <div className="flex justify-between">
            <dt className="text-luxury-muted">Metal Value ({formatINR(previewEstimate.perGram)}/g)</dt>
            <dd className="text-luxury-ivory">{formatINR(previewEstimate.metalValue)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-luxury-muted">Karigar Making ({form.makingPct || 0}%)</dt>
            <dd className="text-luxury-ivory">{formatINR(previewEstimate.makingCharge)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-luxury-muted">GST (3%)</dt>
            <dd className="text-luxury-ivory">{formatINR(previewEstimate.gstAmount)}</dd>
          </div>
          <div className="flex justify-between text-base font-semibold text-gold-300 pt-2 border-t border-luxury-border">
            <dt>Estimated Invoice</dt>
            <dd>{formatINR(previewEstimate.estimatedTotal)}</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
