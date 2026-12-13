'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useStore } from '@/context/StoreContext';
import { calculateMetalEstimate, formatINR } from '@/lib/formatters';
import { buildProductWhatsAppUrl } from '@/lib/notifications';
import { BagIcon, ChevronLeftIcon, ChevronRightIcon, CloseIcon, HeartIcon, ShieldIcon } from './Icons';

export default function ProductQuickView() {
  const {
    quickViewProduct,
    setQuickViewProduct,
    rates,
    addToCart,
    wishlist,
    toggleWishlist,
  } = useStore();
  const dialogRef = useRef(null);
  const [selectedSize, setSelectedSize] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (quickViewProduct) {
      setSelectedSize(quickViewProduct.sizes?.[0] || 'Standard Fit');
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [quickViewProduct]);

  useEffect(() => {
    setActiveIndex(0);
  }, [quickViewProduct?.id]);

  const handleClose = () => setQuickViewProduct(null);

  const product = quickViewProduct;
  const gallery = product
    ? Array.isArray(product.images) && product.images.length > 0
      ? product.images
      : [product.image]
    : [];
  const safeIndex = activeIndex < gallery.length ? activeIndex : 0;
  const estimate = product ? calculateMetalEstimate(product.weightGrams, product.purity, rates) : null;
  const isWishlisted = product ? wishlist.includes(product.id) : false;

  const stepGallery = (delta) => {
    if (gallery.length <= 1) return;
    setActiveIndex((prev) => (prev + delta + gallery.length) % gallery.length);
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="quick-view-title"
      className="modal-dialog"
      onCancel={(e) => {
        e.preventDefault();
        handleClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) handleClose();
      }}
    >
      {product && (
        <div className="grid md:grid-cols-2 bg-luxury-surface text-luxury-ivory max-h-[calc(100dvh-2rem)] overflow-y-auto">
          <div className="bg-luxury-black p-4 flex flex-col gap-3">
            <div className="relative aspect-square bg-luxury-surface overflow-hidden rounded-sm">
              <img
                src={gallery[safeIndex] || product.image}
                alt={`${product.name} — ${product.craft} (Photo ${safeIndex + 1} of ${gallery.length})`}
                width={800}
                height={800}
                className="w-full h-full object-cover"
              />

              {gallery.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => stepGallery(-1)}
                    aria-label="Previous piece photo"
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-sm bg-luxury-black/80 border border-luxury-border hover:border-gold-400 text-luxury-ivory inline-flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeftIcon className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepGallery(1)}
                    aria-label="Next piece photo"
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-sm bg-luxury-black/80 border border-luxury-border hover:border-gold-400 text-luxury-ivory inline-flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRightIcon className="w-4 h-4" />
                  </button>
                  <span className="absolute bottom-3 left-3 px-2.5 py-1 bg-luxury-black/85 border border-luxury-border text-[11px] text-gold-300 tabular-nums rounded-sm">
                    Photo {safeIndex + 1} of {gallery.length}
                  </span>
                </>
              )}
            </div>

            {gallery.length > 1 && (
              <div className="grid grid-cols-5 gap-2 max-h-48 overflow-y-auto pr-1" role="group" aria-label="Piece photo thumbnails">
                {gallery.map((src, idx) => (
                  <button
                    key={`${src}-${idx}`}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    aria-label={`View photo ${idx + 1} of ${product.name}`}
                    aria-pressed={idx === safeIndex}
                    className={`aspect-square overflow-hidden rounded-sm border transition-colors cursor-pointer ${
                      idx === safeIndex
                        ? 'border-gold-400 ring-1 ring-gold-400'
                        : 'border-luxury-border hover:border-gold-500/60 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={src}
                      alt=""
                      aria-hidden="true"
                      width={120}
                      height={120}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="p-6 md:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-gold-400 uppercase tracking-[0.18em]">
                    {product.craft} · {product.sku}
                  </p>
                  <h2 id="quick-view-title" className="font-serif text-2xl md:text-3xl text-luxury-ivory mt-1">
                    {product.name}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={handleClose}
                  aria-label="Close product details"
                  className="min-w-10 min-h-10 inline-flex items-center justify-center text-luxury-muted hover:text-luxury-ivory cursor-pointer"
                >
                  <CloseIcon />
                </button>
              </div>

              <div className="flex flex-wrap items-baseline gap-3">
                <p className="text-2xl font-semibold text-gold-300 tabular-nums">
                  {formatINR(product.price)}
                </p>
                <span className="text-xs text-luxury-muted">(Incl. making · +3% GST at checkout)</span>
              </div>

              <p className="text-sm text-luxury-muted leading-relaxed">{product.description}</p>

              {/* Craft & Price Transparency Breakdown */}
              <div className="p-4 luxury-card rounded-sm text-xs space-y-2 tabular-nums">
                <div className="flex justify-between gap-3">
                  <span className="text-luxury-muted">Purity &amp; Gross Weight</span>
                  <span className="text-luxury-ivory font-medium">
                    {product.purity} · {product.weightGrams} g
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-luxury-muted">Gemstones &amp; Setting</span>
                  <span className="text-luxury-ivory text-right max-w-[60%]">{product.gemstones}</span>
                </div>
                {estimate && (
                  <div className="flex justify-between gap-3 pt-2 border-t border-luxury-border/70">
                    <span className="text-luxury-muted">
                      Live Metal Value ({formatINR(estimate.perGram)}/g)
                    </span>
                    <span className="text-gold-300">{formatINR(estimate.metalValue)}</span>
                  </div>
                )}
              </div>

              {product.sizes && product.sizes.length > 0 && (
                <div>
                  <label htmlFor="quickview-size" className="block text-xs uppercase tracking-wider text-luxury-muted mb-1.5">
                    Select Fit / Size
                  </label>
                  <select
                    id="quickview-size"
                    value={selectedSize}
                    onChange={(e) => setSelectedSize(e.target.value)}
                    className="w-full min-h-11 px-3 bg-luxury-card border border-[#b89f78] text-sm text-luxury-ivory rounded-sm"
                  >
                    {product.sizes.map((size) => (
                      <option key={size} value={size}>
                        {size}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="space-y-3 pt-2 border-t border-luxury-border">
              <div className="flex items-center gap-2 text-xs text-emerald-heritage">
                <ShieldIcon className="w-4 h-4 shrink-0" />
                <span>{product.deliveryEstimate} · BIS 916 HUID Traceable</span>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  disabled={product.stock <= 0}
                  onClick={() => {
                    handleClose();
                    addToCart(product, selectedSize);
                  }}
                  className="flex-1 luxury-button disabled:opacity-50"
                >
                  <BagIcon className="w-4 h-4" />
                  <span>{product.stock <= 0 ? 'Sold Out' : 'Add to Royal Bag'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleWishlist(product.id)}
                  aria-pressed={isWishlisted}
                  aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
                  className="min-w-11 min-h-11 px-3 border border-[#b89f78] rounded-sm inline-flex items-center justify-center text-gold-300 hover:border-gold-400 cursor-pointer"
                >
                  <HeartIcon filled={isWishlisted} />
                </button>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
                <Link
                  href={`/products/${product.id}`}
                  onClick={handleClose}
                  className="text-gold-400 hover:text-gold-300 underline"
                >
                  Open Full Product Page →
                </Link>
                <a
                  href={buildProductWhatsAppUrl(product)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-emerald-heritage hover:underline"
                >
                  Ask Curator on WhatsApp
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}
