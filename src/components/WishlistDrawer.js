'use client';

import { useEffect, useRef, useState } from 'react';
import { useStore } from '@/context/StoreContext';
import { formatINR } from '@/lib/formatters';
import { buildWhatsAppUrl } from '@/lib/notifications';
import { BagIcon, CloseIcon, TrashIcon } from './Icons';

export default function WishlistDrawer() {
  const {
    wishlistProducts,
    isWishlistOpen,
    setIsWishlistOpen,
    toggleWishlist,
    addToCart,
  } = useStore();
  const dialogRef = useRef(null);
  const [copiedShare, setCopiedShare] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isWishlistOpen && !dialog.open) dialog.showModal();
    else if (!isWishlistOpen && dialog.open) dialog.close();
  }, [isWishlistOpen]);

  const handleClose = () => {
    setCopiedShare(false);
    setIsWishlistOpen(false);
  };

  const buildShareUrl = () => {
    const ids = wishlistProducts.map((p) => p.id).join(',');
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}/?trousseau=${encodeURIComponent(ids)}`;
  };

  const handleCopyShareLink = async () => {
    if (wishlistProducts.length === 0) return;
    try {
      await navigator.clipboard.writeText(buildShareUrl());
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 3000);
    } catch {
      setCopiedShare(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="wishlist-title"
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
        <div className="px-6 py-5 border-b border-luxury-border flex items-center justify-between gap-4">
          <div>
            <h2 id="wishlist-title" className="font-serif text-2xl gold-text">
              Saved Trousseau ({wishlistProducts.length})
            </h2>
            <p className="text-[11px] text-luxury-muted uppercase tracking-wider mt-0.5">
              Your Curated Bridal &amp; Heritage Wishlist
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close wishlist"
            className="min-w-11 min-h-11 inline-flex items-center justify-center text-luxury-muted hover:text-luxury-ivory cursor-pointer"
          >
            <CloseIcon />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {wishlistProducts.length === 0 ? (
            <div className="py-16 text-center space-y-4">
              <p className="font-serif text-2xl text-luxury-ivory">No saved pieces yet</p>
              <p className="text-sm text-luxury-muted max-w-xs mx-auto">
                Tap the heart icon on any ornament to compare pieces for your bridal or festive collection.
              </p>
              <button type="button" onClick={handleClose} className="luxury-outline-button">
                Browse Pieces
              </button>
            </div>
          ) : (
            <ul className="space-y-4">
              {wishlistProducts.map((product) => (
                <li key={product.id} className="p-3.5 luxury-card rounded-sm flex gap-4">
                  <img
                    src={product.image}
                    alt={product.name}
                    width={84}
                    height={84}
                    className="w-20 h-20 object-cover rounded-sm shrink-0"
                  />
                  <div className="flex-1 min-w-0 space-y-1">
                    <p className="font-serif text-base text-luxury-ivory truncate">{product.name}</p>
                    <p className="text-[11px] text-luxury-muted">
                      {product.craft} · {product.weightGrams}g
                    </p>
                    <p className="text-sm font-semibold text-gold-300 tabular-nums">
                      {formatINR(product.price)}
                    </p>
                    <div className="flex items-center gap-2 pt-2">
                      <button
                        type="button"
                        disabled={product.stock <= 0}
                        onClick={() => {
                          handleClose();
                          addToCart(product, product.sizes?.[0]);
                        }}
                        className="flex-1 min-h-9 px-3 py-1.5 bg-gold-500 text-[#1d1610] text-[11px] font-semibold uppercase tracking-wider rounded-sm inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <BagIcon className="w-3.5 h-3.5" />
                        <span>Move to Bag</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleWishlist(product.id)}
                        aria-label={`Remove ${product.name} from wishlist`}
                        className="w-9 h-9 border border-luxury-border rounded-sm inline-flex items-center justify-center text-luxury-muted hover:text-red-700 cursor-pointer"
                      >
                        <TrashIcon className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {wishlistProducts.length > 0 && (
          <div className="p-5 border-t border-luxury-border bg-luxury-black/60 space-y-2.5">
            <button
              type="button"
              onClick={handleCopyShareLink}
              className="w-full luxury-outline-button text-xs"
            >
              {copiedShare ? 'Trousseau Link Copied ✓' : 'Copy Shareable Trousseau Link'}
            </button>
            <a
              href={buildWhatsAppUrl(
                `Namaste SUVARNA Atelier, here is our shortlisted bridal trousseau (${wishlistProducts.map((p) => p.name).join(', ')}): ${buildShareUrl()}`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="block text-center text-xs text-emerald-heritage hover:underline pt-1"
            >
              Share Trousseau with Family / Curator on WhatsApp →
            </a>
          </div>
        )}
      </div>
    </dialog>
  );
}
