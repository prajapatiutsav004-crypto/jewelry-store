'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ShieldIcon } from '../Icons';

export default function AdminLoginForm({ showLocalHint = false }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !password) {
      setError('Enter both your curator email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to sign in.');
      }
      window.location.assign('/admin');
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[82dvh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md luxury-card p-7 md:p-9 rounded-sm space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 border border-gold-500/40 bg-gold-500/10 text-gold-300 text-[10px] uppercase tracking-[0.2em] rounded-sm">
            <ShieldIcon className="w-3.5 h-3.5 text-emerald-heritage" />
            <span>Atelier Vault Access</span>
          </div>
          <h1 className="font-serif text-3xl text-luxury-ivory">
            Curator Sign In
          </h1>
          <p className="text-xs text-luxury-muted">
            Sign in to manage jewelry inventory, gold rates, orders, and private bridal consultations.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {error && (
            <div
              role="alert"
              className="p-3 bg-sindoor/10 border border-sindoor/40 text-red-700 text-xs rounded-sm"
            >
              {error}
            </div>
          )}

          <div>
            <label htmlFor="admin-email" className="block text-xs uppercase tracking-wider text-luxury-muted mb-1.5">
              Admin Email
            </label>
            <input
              id="admin-email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              spellCheck={false}
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@suvarna-jewels.in…"
              className="field-control w-full min-h-11 px-3.5 bg-luxury-card border border-[#b89f78] text-sm text-luxury-ivory rounded-sm focus:border-gold-400"
            />
          </div>

          <div>
            <label htmlFor="admin-password" className="block text-xs uppercase tracking-wider text-luxury-muted mb-1.5">
              Password
            </label>
            <input
              id="admin-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter atelier password…"
              className="field-control w-full min-h-11 px-3.5 bg-luxury-card border border-[#b89f78] text-sm text-luxury-ivory rounded-sm focus:border-gold-400"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full luxury-button disabled:opacity-60"
          >
            {submitting ? 'Verifying Session…' : 'Sign In to Atelier Console'}
          </button>
        </form>

        {showLocalHint && (
          <div className="p-3.5 bg-gold-500/10 border border-gold-500/30 rounded-sm text-[11px] text-luxury-muted space-y-1">
            <p className="text-gold-300 font-medium">Default Studio Credentials Active</p>
            <p className="font-mono text-luxury-ivory">
              admin@suvarna-jewels.in · Suvarna@1958
            </p>
            <p>Change this password inside the console or via environment variables before going live.</p>
          </div>
        )}

        <div className="text-center pt-2 border-t border-luxury-border">
          <Link href="/" className="text-xs text-gold-400 hover:text-gold-300 underline">
            ← Return to Storefront
          </Link>
        </div>
      </div>
    </div>
  );
}
