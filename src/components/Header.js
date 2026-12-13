'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useStore } from '@/context/StoreContext';
import { formatINR } from '@/lib/formatters';
import { BagIcon, CloseIcon, HeartIcon, MenuIcon, ShieldIcon } from './Icons';

export default function Header() {
  const pathname = usePathname();
  const isAdmin = pathname?.startsWith('/admin');
  const { rates, cartCount, wishlistProducts, setIsBagOpen, setIsWishlistOpen } = useStore();
  const [scrolled, setScrolled] = useState(false);
  const mobileDialogRef = useRef(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 32);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const openMobileMenu = () => {
    mobileDialogRef.current?.showModal();
    setMobileMenuOpen(true);
  };

  const closeMobileMenu = () => {
    mobileDialogRef.current?.close();
    setMobileMenuOpen(false);
  };

  if (isAdmin) {
    return (
      <header className="sticky top-0 z-40 border-b border-luxury-border bg-luxury-surface/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 md:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Link href="/" className="font-serif text-lg sm:text-xl tracking-[0.14em] gold-text shrink-0" translate="no">
              SUVARNA
            </Link>
            <span className="text-[11px] sm:text-xs px-2 py-0.5 rounded-sm border border-gold-500/40 bg-gold-500/10 text-gold-300 tracking-wider uppercase whitespace-nowrap">
              <span className="sm:hidden">Admin</span>
              <span className="hidden sm:inline">Atelier Admin</span>
            </span>
          </div>

          <div className="flex items-center gap-3 sm:gap-4 text-[11px] sm:text-xs shrink-0">
            {rates && (
              <div className="hidden sm:flex items-center gap-3 text-luxury-muted tabular-nums">
                <span>24K: {formatINR(rates.gold24k)}/g</span>
                <span>22K: {formatINR(rates.gold22k)}/g</span>
              </div>
            )}
            <Link
              href="/"
              className="px-2.5 sm:px-3.5 py-1.5 sm:py-2 border border-gold-500/40 text-gold-300 hover:bg-gold-500/15 transition-colors rounded-sm tracking-wide uppercase font-medium whitespace-nowrap"
            >
              <span className="sm:hidden">Storefront</span>
              <span className="hidden sm:inline">View Storefront</span>
            </Link>
          </div>
        </div>
      </header>
    );
  }

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-40 transition-colors duration-300 ${
          scrolled
            ? 'bg-luxury-black/95 border-b border-luxury-border backdrop-blur-md'
            : 'bg-luxury-black/85 backdrop-blur-sm border-b border-luxury-border/70'
        }`}
      >
        {/* Live Bullion & Hallmark Strip */}
        <div className="border-b border-luxury-border/70 bg-luxury-surface/90 text-[11px] text-luxury-muted">
          <div className="max-w-7xl mx-auto px-4 md:px-8 min-h-8 py-1 flex items-center justify-between gap-2 sm:gap-4">
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 text-gold-300">
              <ShieldIcon className="w-3.5 h-3.5 shrink-0 text-emerald-heritage" />
              <span className="sm:hidden truncate">BIS 916 · IGI Polki</span>
              <span className="hidden sm:inline truncate">BIS 916 Hallmarked · IGI Certified Polki</span>
            </div>
            {rates && (
              <div className="flex items-center gap-4 shrink-0 tabular-nums">
                <span>
                  <span className="hidden sm:inline">Today&apos;s Gold · </span>24K{' '}
                  <strong className="text-luxury-ivory font-medium">{formatINR(rates.gold24k)}/g</strong>
                </span>
                <span className="hidden sm:inline">
                  22K (916){' '}
                  <strong className="text-gold-300 font-medium">{formatINR(rates.gold22k)}/g</strong>
                </span>
                <span className="hidden md:inline">
                  18K{' '}
                  <strong className="text-luxury-ivory font-medium">{formatINR(rates.gold18k)}/g</strong>
                </span>
              </div>
            )}
          </div>
        </div>

        <nav aria-label="Primary" className="max-w-7xl mx-auto px-4 md:px-8">
          <div className="flex items-center justify-between h-16 md:h-20">
            <Link href="/" className="flex flex-col leading-none group">
              <span className="font-serif text-xl md:text-2xl tracking-[0.18em] gold-text" translate="no">
                SUVARNA
              </span>
              <span className="text-[10px] tracking-[0.26em] text-luxury-muted uppercase mt-1">
                Jaipur · Mumbai
              </span>
            </Link>

            <ul className="hidden md:flex items-center gap-8 text-xs tracking-[0.16em] uppercase text-luxury-muted">
              <li>
                <Link href="/#featured" className="hover:text-gold-300 transition-colors py-2">
                  Signatures
                </Link>
              </li>
              <li>
                <Link href="/#collections" className="hover:text-gold-300 transition-colors py-2">
                  Collections
                </Link>
              </li>
              <li>
                <Link href="/#heritage" className="hover:text-gold-300 transition-colors py-2">
                  Karigar Craft
                </Link>
              </li>
              <li>
                <Link href="/#consultation" className="hover:text-gold-300 transition-colors py-2">
                  Bridal Salon
                </Link>
              </li>
              <li>
                <Link
                  href="/admin"
                  prefetch={false}
                  className="px-3 py-1.5 border border-gold-500/40 text-gold-300 hover:bg-gold-500/15 transition-colors rounded-sm"
                >
                  Admin
                </Link>
              </li>
            </ul>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsWishlistOpen(true)}
                aria-label={`Open wishlist (${wishlistProducts.length} saved items)`}
                className="relative min-w-11 min-h-11 inline-flex items-center justify-center text-luxury-ivory hover:text-gold-300 transition-colors cursor-pointer"
              >
                <HeartIcon className="w-5 h-5" filled={wishlistProducts.length > 0} />
                {wishlistProducts.length > 0 && (
                  <span className="absolute top-1.5 right-1.5 min-w-4 h-4 px-1 rounded-full bg-gold-500 text-[#1d1610] text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {wishlistProducts.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setIsBagOpen(true)}
                aria-label={`Open shopping bag (${cartCount} items)`}
                className="relative min-w-11 min-h-11 inline-flex items-center justify-center text-luxury-ivory hover:text-gold-300 transition-colors cursor-pointer"
              >
                <BagIcon className="w-5 h-5" />
                {cartCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 min-w-4 h-4 px-1 rounded-full bg-gold-500 text-[#1d1610] text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {cartCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={openMobileMenu}
                aria-label="Open navigation menu"
                aria-expanded={mobileMenuOpen}
                aria-controls="mobile-nav-drawer"
                className="md:hidden min-w-11 min-h-11 inline-flex items-center justify-center text-luxury-ivory hover:text-gold-300 transition-colors cursor-pointer"
              >
                <MenuIcon className="w-6 h-6" />
              </button>
            </div>
          </div>
        </nav>
      </header>

      <dialog
        id="mobile-nav-drawer"
        ref={mobileDialogRef}
        aria-label="Mobile navigation"
        className="drawer-dialog"
        onCancel={(e) => {
          e.preventDefault();
          closeMobileMenu();
        }}
        onClick={(e) => {
          if (e.target === mobileDialogRef.current) closeMobileMenu();
        }}
      >
        <div className="p-6 flex flex-col h-full justify-between overflow-y-auto">
          <div>
            <div className="flex items-center justify-between pb-6 border-b border-luxury-border">
              <span className="font-serif text-xl tracking-[0.18em] gold-text" translate="no">
                SUVARNA
              </span>
              <button
                type="button"
                onClick={closeMobileMenu}
                aria-label="Close navigation menu"
                className="min-w-11 min-h-11 inline-flex items-center justify-center text-luxury-muted hover:text-luxury-ivory cursor-pointer"
              >
                <CloseIcon />
              </button>
            </div>

            <nav aria-label="Mobile sections" className="mt-6">
              <ul className="space-y-2 text-sm tracking-[0.14em] uppercase">
                <li>
                  <Link href="/#featured" onClick={closeMobileMenu} className="block py-3 text-luxury-ivory hover:text-gold-300">
                    Royal Signatures
                  </Link>
                </li>
                <li>
                  <Link href="/#collections" onClick={closeMobileMenu} className="block py-3 text-luxury-ivory hover:text-gold-300">
                    Collections Gallery
                  </Link>
                </li>
                <li>
                  <Link href="/#heritage" onClick={closeMobileMenu} className="block py-3 text-luxury-ivory hover:text-gold-300">
                    Karigar Craft
                  </Link>
                </li>
                <li>
                  <Link href="/#consultation" onClick={closeMobileMenu} className="block py-3 text-luxury-ivory hover:text-gold-300">
                    Bridal Consultation
                  </Link>
                </li>
                <li className="pt-3 border-t border-luxury-border">
                  <Link href="/admin" prefetch={false} onClick={closeMobileMenu} className="block py-3 text-gold-300 font-semibold">
                    Atelier Admin Console
                  </Link>
                </li>
              </ul>
            </nav>
          </div>

          {rates && (
            <div className="p-4 luxury-card rounded-sm text-xs space-y-1.5 tabular-nums">
              <p className="text-gold-300 uppercase tracking-widest font-medium">Today&apos;s Bullion Rates</p>
              <p className="text-luxury-muted">24K Gold: {formatINR(rates.gold24k)} / gm</p>
              <p className="text-luxury-muted">22K (916): {formatINR(rates.gold22k)} / gm</p>
              <p className="text-luxury-muted">18K Gold: {formatINR(rates.gold18k)} / gm</p>
            </div>
          )}
        </div>
      </dialog>
    </>
  );
}
