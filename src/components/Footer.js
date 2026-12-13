'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ShieldIcon } from './Icons';

export default function Footer() {
  const pathname = usePathname();
  if (pathname?.startsWith('/admin')) {
    return (
      <footer className="relative z-10 border-t border-luxury-border bg-luxury-surface py-6 px-4 md:px-8 text-xs text-luxury-muted">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <p>
            <span translate="no" className="text-gold-300 font-serif tracking-widest">SUVARNA</span>{' '}
            Atelier Operations Console
          </p>
          <p>Encrypted Atelier Vault Storage</p>
        </div>
      </footer>
    );
  }

  return (
    <footer className="relative z-10 bg-luxury-surface border-t border-luxury-border">
      <div className="max-w-7xl mx-auto px-4 md:px-8 py-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-10 mb-12">
          <div className="sm:col-span-2 md:col-span-1 space-y-3">
            <p className="font-serif text-xl tracking-[0.18em] gold-text" translate="no">
              SUVARNA
            </p>
            <p className="text-xs text-luxury-muted leading-relaxed">
              Handcrafted 22K BIS 916 Kundan, Polki, Meenakari, and Nakshi Temple jewelry from Jaipur &amp; Mumbai since 1958.
            </p>
            <div className="inline-flex items-center gap-1.5 text-[11px] text-emerald-heritage pt-1">
              <ShieldIcon className="w-3.5 h-3.5" />
              <span>BIS 916 HUID Certified</span>
            </div>
          </div>

          <div>
            <h2 className="text-xs uppercase tracking-[0.16em] text-gold-300 mb-4 font-semibold">
              Collections
            </h2>
            <ul className="space-y-2.5 text-xs text-luxury-muted">
              <li><Link href="/#featured" className="hover:text-luxury-ivory transition-colors">Royal Signatures</Link></li>
              <li><Link href="/#collections" className="hover:text-luxury-ivory transition-colors">Bridal Kundan &amp; Polki</Link></li>
              <li><Link href="/#collections" className="hover:text-luxury-ivory transition-colors">Temple Jhumkas</Link></li>
              <li><Link href="/#collections" className="hover:text-luxury-ivory transition-colors">Jadau Kangans</Link></li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs uppercase tracking-[0.16em] text-gold-300 mb-4 font-semibold">
              The Atelier
            </h2>
            <ul className="space-y-2.5 text-xs text-luxury-muted">
              <li><Link href="/#heritage" className="hover:text-luxury-ivory transition-colors">Karigar Heritage</Link></li>
              <li><Link href="/#consultation" className="hover:text-luxury-ivory transition-colors">Jaipur &amp; Mumbai Salons</Link></li>
              <li><Link href="/#consultation" className="hover:text-luxury-ivory transition-colors">Bespoke Bridal Orders</Link></li>
              <li><Link href="/orders" className="hover:text-luxury-ivory transition-colors">Track Your Order</Link></li>
              <li><Link href="/admin" prefetch={false} className="hover:text-gold-300 transition-colors">Atelier Admin Portal</Link></li>
            </ul>
          </div>

          <div className="min-w-0 break-words">
            <h2 className="text-xs uppercase tracking-[0.16em] text-gold-300 mb-4 font-semibold">
              Client Assurances
            </h2>
            <ul className="space-y-2.5 text-xs text-luxury-muted">
              <li><Link href="/shipping-returns" className="hover:text-luxury-ivory transition-colors">Insured Vault Delivery &amp; Buyback</Link></li>
              <li><Link href="/privacy" className="hover:text-luxury-ivory transition-colors">Privacy Policy</Link></li>
              <li><Link href="/terms" className="hover:text-luxury-ivory transition-colors">Terms &amp; Conditions</Link></li>
              <li className="break-words">studio@suvarna-jewels.in</li>
            </ul>
          </div>
        </div>

        <div className="pt-8 border-t border-luxury-border/70 flex flex-col sm:flex-row justify-between items-center gap-4 text-xs text-luxury-muted">
          <p>© 2026 SUVARNA Heritage Jewels Pvt. Ltd. All rights reserved.</p>
          <p>Handcrafted in India · Johari Bazaar &amp; Zaveri Bazaar</p>
        </div>
      </div>
    </footer>
  );
}
