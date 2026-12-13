'use client';

import { useRef, useState } from 'react';

export default function NewsletterSection() {
  const emailInputRef = useRef(null);
  const [email, setEmail] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setStatusMessage('');

    const cleaned = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setErrorMessage('Please enter a valid email address.');
      emailInputRef.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/subscribers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleaned }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not subscribe.');
      setEmail('');
      setStatusMessage('Welcome to the Suvarna Royal Circle. Private previews await.');
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="py-20 px-4 md:px-8 border-t border-luxury-border/70 bg-luxury-surface/92">
      <div className="max-w-xl mx-auto text-center space-y-4">
        <p className="text-xs text-gold-400 tracking-[0.2em] uppercase">
          Royal Circle
        </p>
        <h2 className="text-2xl md:text-3xl font-serif text-luxury-ivory">
          Private Trunk Show Invitations
        </h2>
        <p className="text-xs text-luxury-muted">
          Receive early access to Dhanteras, Akshay Tritiya, and seasonal Jaipur bridal editions.
        </p>
        <form onSubmit={handleSubmit} noValidate className="flex flex-col sm:flex-row gap-3 pt-2">
          <label htmlFor="newsletter-email" className="visually-hidden">
            Email address for Royal Circle invitations
          </label>
          <input
            ref={emailInputRef}
            id="newsletter-email"
            name="email"
            type="email"
            aria-label="Email address for Royal Circle invitations"
            inputMode="email"
            autoComplete="email"
            spellCheck={false}
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={errorMessage ? 'true' : 'false'}
            aria-describedby={errorMessage ? 'newsletter-err' : undefined}
            placeholder="yourname@example.in…"
            className="field-control flex-1 min-h-11 px-4 bg-luxury-card border border-[#b89f78] text-sm text-luxury-ivory rounded-sm focus:border-gold-400"
          />
          <button
            type="submit"
            disabled={submitting}
            className="luxury-outline-button disabled:opacity-60"
          >
            {submitting ? 'Joining…' : 'Join Circle'}
          </button>
        </form>
        {errorMessage && (
          <p id="newsletter-err" role="alert" className="text-xs text-red-700">
            {errorMessage}
          </p>
        )}
        {statusMessage && (
          <p role="status" className="text-xs text-emerald-heritage">
            {statusMessage}
          </p>
        )}
      </div>
    </section>
  );
}
