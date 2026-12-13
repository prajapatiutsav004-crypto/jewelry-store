'use client';

import { useId, useState } from 'react';
import Link from 'next/link';
import { useStore } from '@/context/StoreContext';
import { formatINR } from '@/lib/formatters';
import { BagIcon, ChevronLeftIcon, ChevronRightIcon, EyeIcon, HeartIcon } from './Icons';

export default function ProductCard({ product }) {
  const { addToCart, toggleWishlist, wishlist, setQuickViewProduct } = useStore();
  const [selectedSize, setSelectedSize] = useState(product.sizes?.[0] || 'Standard Fit');
  const [imageIndex, setImageIndex] = useState(0);
  const instanceId = useId();

  const gallery =
    Array.isArray(product.images) && product.images.length > 0 ? product.images : [product.image];
  const safeIndex = imageIndex < gallery.length ? imageIndex : 0;
  const isWishlisted = wishlist.includes(product.id);
  const outOfStock = product.stock <= 0;
  const selectId = `size-${product.id}-${instanceId}`;

  const stepImage = (delta) => {
    setImageIndex((prev) => (prev + delta + gallery.length) % gallery.length);
  };

  return (
    <article className="group luxury-card rounded-sm overflow-hidden flex flex-col justify-between transition-colors duration-300 hover:border-gold-500/50">
      <div>
        {/* Image Frame */}
        <div className="relative aspect-square overflow-hidden bg-luxury-surface">
          <img
            src={gallery[safeIndex]}
            alt={`${product.name} — ${product.craft} in ${product.purity} (View ${safeIndex + 1})`}
            width={800}
            height={800}
            loading="lazy"
            className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          />

          {/* Top Left Heritage Badge */}
          <span className="absolute top-3 left-3 px-2.5 py-1 bg-luxury-black/85 border border-gold-500/40 text-gold-300 text-[10px] tracking-[0.14em] uppercase">
            {product.badge}
          </span>

          {/* Gallery Switcher Controls when multiple photos exist */}
          {gallery.length > 1 && (
            <>
              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
                <span className="px-2 py-0.5 bg-luxury-black/85 border border-luxury-border text-[10px] text-luxury-ivory tabular-nums rounded-sm">
                  {safeIndex + 1} / {gallery.length}
                </span>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => stepImage(-1)}
                    aria-label={`Previous photo of ${product.name}`}
                    className="min-w-9 min-h-9 rounded-sm bg-luxury-black/85 border border-luxury-border hover:border-gold-400 text-luxury-ivory inline-flex items-center justify-center cursor-pointer touch-manipulation"
                  >
                    <ChevronLeftIcon className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepImage(1)}
                    aria-label={`Next photo of ${product.name}`}
                    className="min-w-9 min-h-9 rounded-sm bg-luxury-black/85 border border-luxury-border hover:border-gold-400 text-luxury-ivory inline-flex items-center justify-center cursor-pointer touch-manipulation"
                  >
                    <ChevronRightIcon className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </>
          )}

          {/* Top Right Action Icons */}
          <div className="absolute top-3 right-3 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => toggleWishlist(product.id)}
              aria-pressed={isWishlisted}
              aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
              className={`min-w-10 min-h-10 rounded-sm border flex items-center justify-center transition-colors cursor-pointer ${
                isWishlisted
                  ? 'bg-gold-500 border-gold-400 text-[#1d1610]'
                  : 'bg-luxury-black/85 border-luxury-border text-luxury-ivory hover:border-gold-400 hover:text-gold-300'
              }`}
            >
              <HeartIcon className="w-4 h-4" filled={isWishlisted} />
            </button>

            <button
              type="button"
              onClick={() => setQuickViewProduct(product)}
              aria-label={`Inspect ${product.name} details`}
              className="min-w-10 min-h-10 rounded-sm bg-luxury-black/80 border border-luxury-border text-luxury-ivory hover:border-gold-400 hover:text-gold-300 flex items-center justify-center transition-colors cursor-pointer"
            >
              <EyeIcon className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Details */}
        <div className="p-5 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-[0.14em]">
            <span className="text-gold-400 truncate">{product.craft}</span>
            <span className="text-luxury-muted shrink-0 tabular-nums">
              {product.weightGrams}g · {product.purity.split(' ')[0]}
            </span>
          </div>

          <h3 className="font-serif text-xl text-luxury-ivory leading-snug line-clamp-2">
            <button
              type="button"
              onClick={() => setQuickViewProduct(product)}
              className="text-left hover:text-gold-300 transition-colors cursor-pointer"
            >
              {product.name}
            </button>
          </h3>

          <div className="flex items-baseline justify-between gap-2 pt-1">
            <p className="text-lg font-semibold text-gold-300 tabular-nums">
              {formatINR(product.price)}
            </p>
            <div className="flex items-center gap-2">
              <span
                className={`text-[11px] font-medium ${
                  outOfStock
                    ? 'text-sindoor'
                    : product.stock <= 2
                      ? 'text-gold-400'
                      : 'text-emerald-heritage'
                }`}
              >
                {outOfStock ? 'Sold Out' : product.stock <= 2 ? `Only ${product.stock} left` : 'In Stock'}
              </span>
              <Link
                href={`/products/${product.id}`}
                aria-label={`View full details for ${product.name}`}
                className="text-[11px] text-gold-400 hover:text-gold-300 underline"
              >
                Details
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Size & Add to Bag */}
      <div className="px-5 pb-5 pt-2 space-y-3 border-t border-luxury-border/60">
        {product.sizes && product.sizes.length > 0 && (
          <div>
            <label htmlFor={selectId} className="block text-[11px] uppercase tracking-wider text-luxury-muted mb-1">
              Fit / Size
            </label>
            <select
              id={selectId}
              value={selectedSize}
              onChange={(e) => setSelectedSize(e.target.value)}
              className="w-full px-3 py-2 bg-luxury-card border border-[#b89f78] text-luxury-ivory text-xs rounded-sm focus:border-gold-400"
            >
              {product.sizes.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </div>
        )}

        <button
          type="button"
          disabled={outOfStock}
          onClick={() => addToCart(product, selectedSize)}
          className={`w-full min-h-11 px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] rounded-sm flex items-center justify-center gap-2 transition-colors ${
            outOfStock
              ? 'bg-luxury-surface text-luxury-muted border border-[#b89f78] cursor-not-allowed'
              : 'luxury-button'
          }`}
        >
          <BagIcon className="w-4 h-4" />
          <span>{outOfStock ? 'Unavailable' : 'Add to Bag'}</span>
        </button>
      </div>
    </article>
  );
}
