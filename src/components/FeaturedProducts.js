'use client';

import { useStore } from '@/context/StoreContext';
import ProductCard from './ProductCard';

export default function FeaturedProducts() {
  const { products } = useStore();
  const featured = products.filter((p) => p.featured).slice(0, 4);

  return (
    <section id="featured" className="py-24 px-4 md:px-8 bg-luxury-black/92 scroll-mt-32">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
          <div>
            <p className="text-gold-400 text-xs tracking-[0.22em] uppercase mb-3">
              Signature Heirlooms
            </p>
            <h2 className="text-3xl md:text-5xl font-serif text-luxury-ivory tracking-tight">
              Royal Indian Treasures
            </h2>
          </div>
          <p className="text-sm text-luxury-muted max-w-md leading-relaxed">
            Each ornament is individually hand-set by fifth-generation Jaipur and Kumbakonam karigars and verified with BIS 916 hallmarking.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {featured.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </div>
    </section>
  );
}
