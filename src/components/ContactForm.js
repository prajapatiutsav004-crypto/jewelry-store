'use client';

import { useState } from 'react';
import { validateConsultationPayload } from '@/lib/formatters';
import { buildConsultationWhatsAppUrl } from '@/lib/notifications';
import { ArrowRightIcon, ShieldIcon } from './Icons';

export default function ContactForm() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    atelier: 'Jaipur · Johari Bazaar Haveli',
    occasion: 'Bridal Trousseau',
    preferredDate: '',
    message: '',
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState(null);
  const [serverError, setServerError] = useState('');

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  };

  const handleBlur = (e) => {
    const { name } = e.target;
    const validation = validateConsultationPayload(formData);
    if (validation.errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: validation.errors[name] }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    setConfirmation(null);

    const validation = validateConsultationPayload(formData);
    if (!validation.valid) {
      setErrors(validation.errors);
      const firstKey = Object.keys(validation.errors)[0];
      e.currentTarget.querySelector(`[name="${firstKey}"]`)?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/consultations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.errors) setErrors(data.errors);
        throw new Error(data.error || 'Could not submit consultation request.');
      }
      setConfirmation(data.consultation);
      setFormData({
        name: '',
        email: '',
        phone: '',
        atelier: 'Jaipur · Johari Bazaar Haveli',
        occasion: 'Bridal Trousseau',
        preferredDate: '',
        message: '',
      });
      setErrors({});
    } catch (err) {
      setServerError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="consultation"
      className="py-24 px-4 md:px-8 bg-gradient-to-b from-luxury-black/92 via-luxury-surface/90 to-luxury-black/92 scroll-mt-32"
    >
      <div className="max-w-6xl mx-auto">
        <div className="grid lg:grid-cols-12 gap-12 items-start">
          {/* Salon Locations */}
          <div className="lg:col-span-5 space-y-8">
            <div>
              <p className="text-gold-400 text-xs tracking-[0.22em] uppercase mb-3">
                Private Bridal Salon
              </p>
              <h2 className="text-3xl md:text-5xl font-serif text-luxury-ivory leading-tight mb-4">
                Bespoke Trousseau Appointment
              </h2>
              <p className="text-sm text-luxury-muted leading-relaxed">
                Reserve a private viewing with our senior gemologists in Jaipur or Mumbai, or schedule a high-definition video consultation from anywhere in India.
              </p>
            </div>

            <div className="space-y-4">
              <div className="p-4 luxury-card rounded-sm space-y-1">
                <h3 className="font-serif text-lg text-gold-300">Jaipur Heritage Haveli</h3>
                <p className="text-xs text-luxury-muted">
                  48 Johari Bazaar Road, Bapu Bazaar, Jaipur 302003
                </p>
                <p className="text-xs text-luxury-ivory tabular-nums">+91 141 256 8910</p>
              </div>

              <div className="p-4 luxury-card rounded-sm space-y-1">
                <h3 className="font-serif text-lg text-gold-300">Mumbai Flagship Salon</h3>
                <p className="text-xs text-luxury-muted">
                  19 Zaveri Bazaar Arcade, Kalbadevi, Mumbai 400002
                </p>
                <p className="text-xs text-luxury-ivory tabular-nums">+91 22 4091 7720</p>
              </div>

              <div className="flex items-center gap-2 text-xs text-emerald-heritage pt-1">
                <ShieldIcon className="w-4 h-4 shrink-0" />
                <span>Mon–Sun: 11:00 AM – 8:00 PM IST · Private Valet &amp; Security</span>
              </div>
            </div>
          </div>

          {/* Appointment Form */}
          <div className="lg:col-span-7 luxury-card p-6 md:p-8 rounded-sm">
            <form onSubmit={handleSubmit} noValidate aria-label="Book a bespoke jewelry consultation" className="space-y-5">
              {serverError && (
                <div role="alert" className="p-3 bg-sindoor/10 border border-sindoor/40 text-red-700 text-xs rounded-sm">
                  {serverError}
                </div>
              )}

              {confirmation && (
                <div role="status" className="p-4 bg-emerald-heritage/10 border border-emerald-heritage/35 text-emerald-900 text-xs rounded-sm space-y-1">
                  <p className="font-semibold text-sm">
                    Appointment Request Confirmed ({confirmation.id})
                  </p>
                  <p>
                    Our {confirmation.atelier} concierge will reach out to {confirmation.email} within 4 business hours.
                  </p>
                  <p className="pt-1">
                    <a
                      href={buildConsultationWhatsAppUrl(confirmation)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-emerald-800 hover:underline font-medium"
                    >
                      Continue on WhatsApp with Curator →
                    </a>
                  </p>
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="consult-name" className="block text-xs uppercase tracking-wider text-luxury-muted mb-1.5">
                    Full Name <span aria-hidden="true" className="text-gold-400">*</span>
                  </label>
                  <input
                    id="consult-name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    required
                    value={formData.name}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    aria-invalid={errors.name ? 'true' : 'false'}
                    aria-describedby={errors.name ? 'consult-name-error' : undefined}
                    placeholder="e.g. Aarohi Deshmukh…"
                    className="field-control w-full min-h-11 px-3.5 bg-luxury-card border border-[#b89f78] text-sm text-luxury-ivory rounded-sm focus:border-gold-400"
                  />
                  {errors.name && (
                    <p id="consult-name-error" className="text-xs text-red-700 mt-1">
                      {errors.name}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="consult-phone" className="block text-xs uppercase tracking-wider text-luxury-muted mb-1.5">
                    Mobile Number
                  </label>
                  <input
                    id="consult-phone"
                    name="phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    value={formData.phone}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    aria-invalid={errors.phone ? 'true' : 'false'}
                    aria-describedby={errors.phone ? 'consult-phone-error' : undefined}
                    placeholder="+91 98230 19402…"
                    className="field-control w-full min-h-11 px-3.5 bg-luxury-card border border-[#b89f78] text-sm text-luxury-ivory rounded-sm focus:border-gold-400"
                  />
                  {errors.phone && (
                    <p id="consult-phone-error" className="text-xs text-red-700 mt-1">
                      {errors.phone}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="consult-email" className="block text-xs uppercase tracking-wider text-luxury-muted mb-1.5">
                    Email Address <span aria-hidden="true" className="text-gold-400">*</span>
                  </label>
                  <input
                    id="consult-email"
                    name="email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    spellCheck={false}
                    required
                    value={formData.email}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    aria-invalid={errors.email ? 'true' : 'false'}
                    aria-describedby={errors.email ? 'consult-email-error' : undefined}
                    placeholder="you@example.in…"
                    className="field-control w-full min-h-11 px-3.5 bg-luxury-card border border-[#b89f78] text-sm text-luxury-ivory rounded-sm focus:border-gold-400"
                  />
                  {errors.email && (
                    <p id="consult-email-error" className="text-xs text-red-700 mt-1">
                      {errors.email}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="consult-date" className="block text-xs uppercase tracking-wider text-luxury-muted mb-1.5">
                    Preferred Date
                  </label>
                  <input
                    id="consult-date"
                    name="preferredDate"
                    type="date"
                    value={formData.preferredDate}
                    onChange={handleChange}
                    className="w-full min-h-11 px-3.5 bg-luxury-card border border-[#b89f78] text-sm text-luxury-ivory rounded-sm focus:border-gold-400"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="consult-atelier" className="block text-xs uppercase tracking-wider text-luxury-muted mb-1.5">
                    Preferred Salon
                  </label>
                  <select
                    id="consult-atelier"
                    name="atelier"
                    value={formData.atelier}
                    onChange={handleChange}
                    className="w-full min-h-11 px-3.5 bg-luxury-card border border-[#b89f78] text-sm text-luxury-ivory rounded-sm focus:border-gold-400"
                  >
                    <option value="Jaipur · Johari Bazaar Haveli">Jaipur · Johari Bazaar Haveli</option>
                    <option value="Mumbai · Zaveri Bazaar Salon">Mumbai · Zaveri Bazaar Salon</option>
                    <option value="Virtual Video Viewing">Virtual Video Viewing</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="consult-occasion" className="block text-xs uppercase tracking-wider text-luxury-muted mb-1.5">
                    Occasion
                  </label>
                  <select
                    id="consult-occasion"
                    name="occasion"
                    value={formData.occasion}
                    onChange={handleChange}
                    className="w-full min-h-11 px-3.5 bg-luxury-card border border-[#b89f78] text-sm text-luxury-ivory rounded-sm focus:border-gold-400"
                  >
                    <option value="Bridal Trousseau">Bridal Trousseau</option>
                    <option value="Family Heirloom Redesign">Family Heirloom Redesign</option>
                    <option value="Festive & Muhurat Collection">Festive &amp; Muhurat Collection</option>
                    <option value="Bespoke Gift">Bespoke Gift</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="consult-message" className="block text-xs uppercase tracking-wider text-luxury-muted mb-1.5">
                  Your Vision <span aria-hidden="true" className="text-gold-400">*</span>
                </label>
                <textarea
                  id="consult-message"
                  name="message"
                  rows={4}
                  required
                  value={formData.message}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  aria-invalid={errors.message ? 'true' : 'false'}
                  aria-describedby={errors.message ? 'consult-message-error' : undefined}
                  placeholder="Share preferred gold purity, gemstone palette, wedding date, or custom sizing…"
                  className="field-control w-full px-3.5 py-2.5 bg-luxury-card border border-[#b89f78] text-sm text-luxury-ivory rounded-sm focus:border-gold-400"
                />
                {errors.message && (
                  <p id="consult-message-error" className="text-xs text-red-700 mt-1">
                    {errors.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full luxury-button disabled:opacity-60"
              >
                <span>{submitting ? 'Submitting Request…' : 'Request Private Appointment'}</span>
                <ArrowRightIcon />
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
