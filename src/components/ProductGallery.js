'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORIES, PURITIES } from '@/lib/catalog';
import { paginateArray } from '@/lib/pagination';
import { useStore } from '@/context/StoreContext';
import PaginationControls from './PaginationControls';
import ProductCard from './ProductCard';
import { SearchIcon } from './Icons';

export default function ProductGallery() {
  const { products, selectedCategory, setSelectedCategory } = useStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPurity, setSelectedPurity] = useState('All');
  const [selectedBudget, setSelectedBudget] = useState('All');
  const [sortBy, setSortBy] = useState('featured');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);
  const urlReadyRef = useRef(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const cat = params.get('category');
    const pur = params.get('purity');
    const bud = params.get('budget');
    if (cat && CATEGORIES.includes(cat)) setSelectedCategory(cat);
    if (pur && (pur === 'All' || PURITIES.includes(pur))) setSelectedPurity(pur);
    if (bud && ['All', 'under-2l', '2l-5l', 'above-5l'].includes(bud)) setSelectedBudget(bud);
    urlReadyRef.current = true;
  }, [setSelectedCategory]);

  useEffect(() => {
    if (!urlReadyRef.current) return;
    const url = new URL(window.location.href);
    if (selectedCategory && selectedCategory !== 'All') url.searchParams.set('category', selectedCategory);
    else url.searchParams.delete('category');
    if (selectedPurity && selectedPurity !== 'All') url.searchParams.set('purity', selectedPurity);
    else url.searchParams.delete('purity');
    if (selectedBudget && selectedBudget !== 'All') url.searchParams.set('budget', selectedBudget);
    else url.searchParams.delete('budget');
    window.history.replaceState({}, '', url.pathname + url.search + url.hash);
  }, [selectedCategory, selectedPurity, selectedBudget]);

  const availablePurities = useMemo(() => {
    const present = new Set(products.map((p) => p.purity).filter(Boolean));
    const ordered = PURITIES.filter((p) => present.has(p));
    for (const p of present) {
      if (!ordered.includes(p)) ordered.push(p);
    }
    return ordered;
  }, [products]);

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list = products.filter((product) => {
      if (selectedCategory !== 'All' && product.category !== selectedCategory) return false;
      if (selectedPurity !== 'All' && product.purity !== selectedPurity) return false;
      if (selectedBudget === 'under-2l' && product.price >= 200000) return false;
      if (selectedBudget === '2l-5l' && (product.price < 200000 || product.price > 500000)) return false;
      if (selectedBudget === 'above-5l' && product.price <= 500000) return false;
      if (!query) return true;
      return (
        product.name.toLowerCase().includes(query) ||
        product.craft.toLowerCase().includes(query) ||
        product.category.toLowerCase().includes(query) ||
        product.gemstones?.toLowerCase().includes(query)
      );
    });

    if (sortBy === 'price-asc') return [...list].sort((a, b) => a.price - b.price);
    if (sortBy === 'price-desc') return [...list].sort((a, b) => b.price - a.price);
    if (sortBy === 'weight-desc') return [...list].sort((a, b) => b.weightGrams - a.weightGrams);
    return [...list].sort((a, b) => Number(b.featured) - Number(a.featured));
  }, [products, selectedCategory, selectedPurity, selectedBudget, searchQuery, sortBy]);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedCategory, selectedPurity, selectedBudget, searchQuery, sortBy, pageSize]);

  const { items: pagedProducts, pagination } = useMemo(
    () => paginateArray(filteredProducts, currentPage, pageSize),
    [filteredProducts, currentPage, pageSize]
  );

  const handlePageChange = (nextPage) => {
    setCurrentPage(nextPage);
    document.getElementById('collections')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const resetFilters = () => {
    setSelectedCategory('All');
    setSelectedPurity('All');
    setSelectedBudget('All');
    setSearchQuery('');
    setSortBy('featured');
    setCurrentPage(1);
  };

  return (
    <section
      id="collections"
      className="py-24 px-4 md:px-8 bg-gradient-to-b from-luxury-black/92 via-luxury-surface/90 to-luxury-black/92 scroll-mt-32"
    >
      <div className="max-w-7xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <p className="text-gold-400 text-xs tracking-[0.22em] uppercase mb-3">
            The Vault Catalogue
          </p>
          <h2 className="text-3xl md:text-5xl font-serif text-luxury-ivory tracking-tight mb-4">
            Curated Heritage Gallery
          </h2>
          <p className="text-sm text-luxury-muted">
            Explore bridal Kundan haars, Nakshi temple jhumkas, Meenakari kangans, and uncut Polki solitaires.
          </p>
        </div>

        {/* Search & Filter Controls */}
        <search className="mb-10 space-y-6">
          <div className="flex flex-col lg:flex-row gap-4 items-stretch lg:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <label htmlFor="catalog-search" className="visually-hidden">
                Search jewelry by piece, craft, or gemstone
              </label>
              <SearchIcon className="w-4 h-4 text-luxury-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="catalog-search"
                type="search"
                aria-label="Search jewelry by piece, craft, or gemstone"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Kundan, Polki, Jhumka, Emerald…"
                spellCheck={false}
                className="w-full min-h-11 pl-10 pr-4 bg-luxury-card border border-[#b89f78] text-sm text-luxury-ivory placeholder:text-luxury-muted rounded-sm focus:border-gold-400"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label htmlFor="purity-filter" className="visually-hidden">
                  Filter by gold purity
                </label>
                <select
                  id="purity-filter"
                  aria-label="Filter by gold purity"
                  value={selectedPurity}
                  onChange={(e) => setSelectedPurity(e.target.value)}
                  className="min-h-11 px-3.5 bg-luxury-card border border-[#b89f78] text-xs uppercase tracking-wider text-luxury-ivory rounded-sm focus:border-gold-400"
                >
                  <option value="All">All Purities</option>
                  {availablePurities.map((purity) => (
                    <option key={purity} value={purity}>
                      {purity}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="budget-filter" className="visually-hidden">
                  Filter by budget
                </label>
                <select
                  id="budget-filter"
                  aria-label="Filter by budget"
                  value={selectedBudget}
                  onChange={(e) => setSelectedBudget(e.target.value)}
                  className="min-h-11 px-3.5 bg-luxury-card border border-[#b89f78] text-xs uppercase tracking-wider text-luxury-ivory rounded-sm focus:border-gold-400"
                >
                  <option value="All">All Budgets</option>
                  <option value="under-2l">Under ₹2 Lakh</option>
                  <option value="2l-5l">₹2L – ₹5 Lakh</option>
                  <option value="above-5l">Bridal ₹5 Lakh+</option>
                </select>
              </div>

              <div>
                <label htmlFor="sort-filter" className="visually-hidden">
                  Sort jewelry catalogue
                </label>
                <select
                  id="sort-filter"
                  aria-label="Sort jewelry catalogue"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="min-h-11 px-3.5 bg-luxury-card border border-[#b89f78] text-xs uppercase tracking-wider text-luxury-ivory rounded-sm focus:border-gold-400"
                >
                  <option value="featured">Sort: Featured</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                  <option value="weight-desc">Gold Weight: High to Low</option>
                </select>
              </div>
            </div>
          </div>

          {/* Category Tabs */}
          <div className="flex items-center justify-center gap-2 flex-wrap" role="group" aria-label="Filter by jewelry category">
            {CATEGORIES.map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedCategory(category)}
                  className={`min-h-10 px-4 py-2 text-xs uppercase tracking-[0.12em] rounded-sm border transition-colors cursor-pointer ${
                    active
                      ? 'bg-gold-500 text-[#1d1610] border-gold-400 font-semibold'
                      : 'bg-luxury-card/85 text-luxury-muted border-luxury-border hover:border-gold-500/50 hover:text-luxury-ivory'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>
        </search>

        {/* Results Count */}
        <p className="text-xs text-luxury-muted mb-6 tabular-nums">
          Showing {filteredProducts.length} of {products.length} handcrafted pieces
        </p>

        {/* Product Grid or Empty State */}
        {filteredProducts.length === 0 ? (
          <div className="luxury-card p-12 text-center rounded-sm space-y-4">
            <p className="font-serif text-2xl text-luxury-ivory">
              No pieces matched your current selection.
            </p>
            <p className="text-sm text-luxury-muted">
              Try clearing your filters or contact our Jaipur atelier for bespoke custom crafting.
            </p>
            <button type="button" onClick={resetFilters} className="luxury-outline-button">
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="space-y-8">
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {pagedProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
            <PaginationControls
              pagination={pagination}
              onPageChange={handlePageChange}
              onLimitChange={(nextSize) => setPageSize(nextSize)}
              limitOptions={[4, 8, 12, 24]}
              itemLabel="pieces"
            />
          </div>
        )}
      </div>
    </section>
  );
}
