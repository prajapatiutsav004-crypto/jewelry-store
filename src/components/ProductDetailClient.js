'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useStore } from '@/context/StoreContext';
import { calculateMetalEstimate, formatINR } from '@/lib/formatters';
import { buildProductWhatsAppUrl } from '@/lib/notifications';
import { BagIcon, ChevronLeftIcon, ChevronRightIcon, HeartIcon, ShieldIcon } from './Icons';

export default function ProductDetailClient({ product }) {
  const { rates, addToCart, toggleWishlist, wishlist } = useStore();
  const gallery =
    Array.isArray(product.images) && product.images.length > 0 ? product.images : [product.image];

  const [activeIndex, setActiveIndex] = useState(0);
  const [selectedSize, setSelectedSize] = useState(product.sizes?.[0] || 'Standard Fit');
  const safeIndex = activeIndex < gallery.length ? activeIndex : 0;
  const isWishlisted = wishlist.includes(product.id);
  const outOfStock = product.stock <= 0;
  const estimate = calculateMetalEstimate(product.weightGrams, product.purity, rates);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [product.id]);

  const stepGallery = (delta) => {
    if (gallery.length <= 1) return;
    setActiveIndex((prev) => (prev + delta + gallery.length) % gallery.length);
  };

  return (
    <div className="pt-32 md:pt-36 pb-24 px-4 md:px-8">
      <div className="max-w-6xl mx-auto space-y-8">
        <nav aria-label="Breadcrumb" className="text-xs text-luxury-muted flex flex-wrap items-center gap-2">
          <Link href="/" className="hover:text-gold-300">
            Storefront
          </Link>
          <span aria-hidden="true">/</span>
          <Link href={`/?category=${encodeURIComponent(product.category)}#collections`} className="hover:text-gold-300">
            {product.category}
          </Link>
          <span aria-hidden="true">/</span>
          <span className="text-gold-300">{product.name}</span>
        </nav>

        <div className="grid lg:grid-cols-12 gap-10 items-start">
          {/* Gallery */}
          <div className="lg:col-span-6 space-y-3">
            <div className="relative aspect-square bg-luxury-surface border border-luxury-border rounded-sm overflow-hidden">
              <img
                src={gallery[safeIndex] || product.image}
                alt={`${product.name} — ${product.craft} in ${product.purity} (Photo ${safeIndex + 1} of ${gallery.length})`}
                width={900}
                height={900}
                className="w-full h-full object-cover"
              />
              {gallery.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => stepGallery(-1)}
                    aria-label="Previous piece photo"
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-sm bg-luxury-black/80 border border-luxury-border hover:border-gold-400 text-luxury-ivory inline-flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeftIcon className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepGallery(1)}
                    aria-label="Next piece photo"
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-sm bg-luxury-black/80 border border-luxury-border hover:border-gold-400 text-luxury-ivory inline-flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRightIcon className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>

            {gallery.length > 1 && (
              <div className="grid grid-cols-5 gap-2" role="group" aria-label="Product gallery thumbnails">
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
                      width={140}
                      height={140}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Details */}
          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-[0.2em] text-gold-400">
                {product.craft} · {product.sku}
              </p>
              <h1 className="font-serif text-3xl md:text-4xl text-luxury-ivory">{product.name}</h1>
              <div className="flex flex-wrap items-baseline gap-3 pt-1">
                <p className="text-2xl font-semibold text-gold-300 tabular-nums">
                  {formatINR(product.price)}
                </p>
                <span className="text-xs text-luxury-muted">(Incl. karigar making · +3% GST)</span>
                <span
                  className={`text-xs font-medium ${
                    outOfStock
                      ? 'text-sindoor'
                      : product.stock <= 2
                        ? 'text-gold-400'
                        : 'text-emerald-heritage'
                  }`}
                >
                  {outOfStock ? 'Sold Out' : product.stock <= 2 ? `Only ${product.stock} left` : 'In Stock'}
                </span>
              </div>
            </div>

            <p className="text-sm text-luxury-muted leading-relaxed">{product.description}</p>

            {/* Craft & Bullion Transparency */}
            <div className="luxury-card p-5 rounded-sm text-xs space-y-2.5 tabular-nums">
              <div className="flex justify-between gap-4">
                <span className="text-luxury-muted">Purity &amp; Gross Weight</span>
                <span className="text-luxury-ivory font-medium">
                  {product.purity} · {product.weightGrams} g
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-luxury-muted">Gemstones &amp; Setting</span>
                <span className="text-luxury-ivory text-right">{product.gemstones}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-luxury-muted">HSN Classification</span>
                <span className="text-luxury-ivory">7113 · BIS 916 HUID Traceable</span>
              </div>
              {estimate.perGram > 0 && (
                <div className="flex justify-between gap-4 pt-2 border-t border-luxury-border/70">
                  <span className="text-luxury-muted">
                    Live Bullion Value ({formatINR(estimate.perGram)}/g)
                  </span>
                  <span className="text-gold-300">{formatINR(estimate.metalValue)}</span>
                </div>
              )}
            </div>

            {product.sizes && product.sizes.length > 0 && (
              <div>
                <label htmlFor="pdp-size" className="block text-xs uppercase tracking-wider text-luxury-muted mb-1.5">
                  Select Fit / Size
                </label>
                <select
                  id="pdp-size"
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

            <div className="space-y-3 pt-2">
              <div className="flex gap-3">
                <button
                  type="button"
                  disabled={outOfStock}
                  onClick={() => addToCart(product, selectedSize)}
                  className="flex-1 luxury-button disabled:opacity-50"
                >
                  <BagIcon className="w-4 h-4" />
                  <span>{outOfStock ? 'Sold Out' : 'Add to Royal Bag'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleWishlist(product.id)}
                  aria-pressed={isWishlisted}
                  aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
                  className="min-w-11 min-h-11 px-3 border border-[#b89f78] rounded-sm inline-flex items-center justify-center text-gold-300 hover:border-gold-400 cursor-pointer"
                >
                  <HeartIcon filled={isWishlisted} />
                </button>
              </div>

              <a
                href={buildProductWhatsAppUrl(product)}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full luxury-outline-button text-center"
              >
                Ask Jaipur / Mumbai Curator on WhatsApp
              </a>

              <div className="flex items-center gap-2 text-xs text-emerald-heritage pt-1">
                <ShieldIcon className="w-4 h-4 shrink-0" />
                <span>{product.deliveryEstimate} · 100% Gold Exchange Buyback</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
