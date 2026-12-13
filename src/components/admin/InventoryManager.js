'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORIES } from '@/lib/catalog';
import { formatINR } from '@/lib/formatters';
import { paginateArray } from '@/lib/pagination';
import PaginationControls from '../PaginationControls';
import { PlusIcon, SearchIcon, SortIcon, TrashIcon } from '../Icons';
import ProductFormModal from './ProductFormModal';

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

export default function InventoryManager({ products, onMutated, onNotify }) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [stockFilter, setStockFilter] = useState('All');
  const [sortCol, setSortCol] = useState('name');
  const [sortDir, setSortDir] = useState('ascending');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const deleteDialogRef = useRef(null);

  const handleSort = (col) => {
    if (sortCol === col) {
      setSortDir((d) => (d === 'ascending' ? 'descending' : 'ascending'));
    } else {
      setSortCol(col);
      setSortDir('ascending');
    }
  };

  const visibleProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = products.filter((p) => {
      if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
      if (stockFilter !== 'All' && p.status !== stockFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.craft.toLowerCase().includes(q)
      );
    });

    const factor = sortDir === 'ascending' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      if (sortCol === 'price' || sortCol === 'weightGrams' || sortCol === 'stock') {
        return factor * (Number(a[sortCol]) - Number(b[sortCol]));
      }
      return factor * collator.compare(String(a[sortCol] || ''), String(b[sortCol] || ''));
    });
  }, [products, search, categoryFilter, stockFilter, sortCol, sortDir]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, categoryFilter, stockFilter, sortCol, sortDir, pageSize]);

  const { items: pagedProducts, pagination } = useMemo(
    () => paginateArray(visibleProducts, currentPage, pageSize),
    [visibleProducts, currentPage, pageSize]
  );

  const handleRestock = async (product) => {
    try {
      const res = await fetch(`/api/products/${product.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stock: product.stock + 1 }),
      });
      if (!res.ok) throw new Error('Failed to restock');
      await onMutated();
      onNotify(`Restocked ${product.name} to ${product.stock + 1} units.`);
    } catch (err) {
      onNotify(err.message);
    }
  };

  const handleToggleFeatured = async (product) => {
    try {
      const res = await fetch(`/api/products/${product.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ featured: !product.featured }),
      });
      if (!res.ok) throw new Error('Failed to update featured flag');
      await onMutated();
      onNotify(
        product.featured
          ? `Removed ${product.name} from featured signatures.`
          : `Featured ${product.name} on storefront.`
      );
    } catch (err) {
      onNotify(err.message);
    }
  };

  const openDeleteConfirm = (product) => {
    setDeleteTarget(product);
    deleteDialogRef.current?.showModal();
  };

  const closeDeleteConfirm = () => {
    deleteDialogRef.current?.close();
    setDeleteTarget(null);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/products/${deleteTarget.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Could not delete piece');
      const deletedName = deleteTarget.name;
      closeDeleteConfirm();
      await onMutated();
      onNotify(`Deleted ${deletedName} from vault catalog.`);
    } catch (err) {
      onNotify(err.message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row gap-4 items-stretch lg:items-center justify-between">
        <search className="flex flex-wrap gap-3 items-center flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <label htmlFor="admin-inv-search" className="visually-hidden">
              Search inventory by name, SKU, or craft
            </label>
            <SearchIcon className="w-4 h-4 text-luxury-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="admin-inv-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              spellCheck={false}
              placeholder="Search piece, SKU, or craft…"
              className="w-full min-h-10 pl-9 pr-3 bg-luxury-card border border-luxury-border text-sm text-luxury-ivory rounded-sm"
            />
          </div>

          <label htmlFor="admin-cat-filter" className="visually-hidden">
            Filter by category
          </label>
          <select
            id="admin-cat-filter"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="min-h-10 px-3 bg-luxury-card border border-luxury-border text-xs text-luxury-ivory rounded-sm"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'All' ? 'All Categories' : cat}
              </option>
            ))}
          </select>

          <label htmlFor="admin-stock-filter" className="visually-hidden">
            Filter by stock status
          </label>
          <select
            id="admin-stock-filter"
            value={stockFilter}
            onChange={(e) => setStockFilter(e.target.value)}
            className="min-h-10 px-3 bg-luxury-card border border-luxury-border text-xs text-luxury-ivory rounded-sm"
          >
            <option value="All">All Stock States</option>
            <option value="In Stock">In Stock</option>
            <option value="Low Stock">Low Stock</option>
            <option value="Out of Stock">Out of Stock</option>
          </select>
        </search>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/api/admin/export?type=inventory"
            className="min-h-11 px-3.5 inline-flex items-center text-xs border border-gold-500/40 text-gold-300 hover:bg-gold-500/15 rounded-sm whitespace-nowrap"
          >
            Export CSV
          </a>
          <button
            type="button"
            onClick={() => {
              setEditingProduct(null);
              setModalOpen(true);
            }}
            className="luxury-button shrink-0"
          >
            <PlusIcon className="w-4 h-4" />
            <span>Add Heritage Piece</span>
          </button>
        </div>
      </div>

      {/* Mobile Inventory Cards (< md) */}
      <div className="md:hidden space-y-3">
        {pagedProducts.length === 0 ? (
          <div className="luxury-card p-6 text-center text-sm text-luxury-muted rounded-sm">
            No pieces match your current search or filter.
          </div>
        ) : (
          pagedProducts.map((product) => (
            <article key={product.id} className="luxury-card p-4 rounded-sm space-y-3">
              <div className="flex items-start gap-3">
                <img
                  src={product.image}
                  alt=""
                  width={56}
                  height={56}
                  className="w-14 h-14 object-cover rounded-sm shrink-0 bg-luxury-black"
                />
                <div className="flex-1 min-w-0">
                  <p className="font-serif text-base text-luxury-ivory leading-snug">{product.name}</p>
                  <p className="text-[11px] text-luxury-muted font-mono truncate">
                    {product.sku} · {product.weightGrams}g · {product.purity}
                  </p>
                  <p className="text-sm font-semibold text-gold-300 tabular-nums mt-1">
                    {formatINR(product.price)}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-luxury-border/70">
                <span className="text-xs text-luxury-ivory">
                  Stock: <strong>{product.stock}</strong> ({product.status})
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleRestock(product)}
                    className="min-w-10 min-h-10 px-2.5 inline-flex items-center justify-center text-xs border border-luxury-border text-luxury-ivory rounded-sm"
                  >
                    +1
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingProduct(product);
                      setModalOpen(true);
                    }}
                    className="min-h-10 px-3 inline-flex items-center justify-center text-xs border border-luxury-border text-gold-300 rounded-sm"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => openDeleteConfirm(product)}
                    aria-label={`Delete ${product.name} (mobile)`}
                    className="min-w-10 min-h-10 inline-flex items-center justify-center border border-luxury-border text-red-700 rounded-sm"
                  >
                    <TrashIcon className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))
        )}
      </div>

      {/* Sortable Semantic Inventory Table */}
      <div tabIndex={0} role="region" aria-labelledby="inventory-caption" className="hidden md:block admin-table-region">
        <table className="admin-table">
          <caption id="inventory-caption" className="visually-hidden">
            Jewelry vault inventory ({visibleProducts.length} pieces shown)
          </caption>
          <thead>
            <tr>
              <th scope="col" aria-sort={sortCol === 'name' ? sortDir : undefined}>
                <button type="button" aria-description="Sortable" onClick={() => handleSort('name')}>
                  <span>Ornament</span>
                  <SortIcon />
                </button>
              </th>
              <th scope="col" aria-sort={sortCol === 'category' ? sortDir : undefined}>
                <button type="button" aria-description="Sortable" onClick={() => handleSort('category')}>
                  <span>Category</span>
                  <SortIcon />
                </button>
              </th>
              <th scope="col" aria-sort={sortCol === 'weightGrams' ? sortDir : undefined}>
                <button type="button" aria-description="Sortable" onClick={() => handleSort('weightGrams')}>
                  <span>Weight</span>
                  <SortIcon />
                </button>
              </th>
              <th scope="col" aria-sort={sortCol === 'price' ? sortDir : undefined}>
                <button type="button" aria-description="Sortable" onClick={() => handleSort('price')}>
                  <span>Price</span>
                  <SortIcon />
                </button>
              </th>
              <th scope="col" aria-sort={sortCol === 'stock' ? sortDir : undefined}>
                <button type="button" aria-description="Sortable" onClick={() => handleSort('stock')}>
                  <span>Stock</span>
                  <SortIcon />
                </button>
              </th>
              <th scope="col">Featured</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {pagedProducts.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-center py-10 text-sm text-luxury-muted">
                  No pieces match your current search or filter.
                </td>
              </tr>
            ) : (
              pagedProducts.map((product) => (
                <tr key={product.id}>
                  <th scope="row" className="text-left font-normal">
                    <div className="flex items-center gap-3">
                      <img
                        src={product.image}
                        alt=""
                        width={44}
                        height={44}
                        className="w-11 h-11 object-cover rounded-sm shrink-0 bg-luxury-black"
                      />
                      <div className="min-w-0 max-w-[230px]">
                        <p className="font-serif text-sm text-luxury-ivory leading-snug">
                          {product.name}
                        </p>
                        <p className="text-[11px] text-luxury-muted font-mono truncate">
                          {product.sku} · {product.craft}
                          {Array.isArray(product.images) && product.images.length > 1
                            ? ` · ${product.images.length} photos`
                            : ''}
                        </p>
                      </div>
                    </div>
                  </th>
                  <td className="text-xs text-luxury-muted">{product.category}</td>
                  <td className="text-xs">
                    <span className="text-luxury-ivory font-medium">{product.weightGrams}g</span>
                    <span className="block text-[11px] text-luxury-muted">{product.purity}</span>
                  </td>
                  <td className="text-sm font-semibold text-gold-300">
                    {formatINR(product.price)}
                  </td>
                  <td>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 text-[11px] rounded-sm border ${
                        product.stock <= 0
                          ? 'border-sindoor/40 bg-sindoor/10 text-red-700'
                          : product.stock <= 2
                            ? 'border-gold-500/50 bg-gold-500/15 text-gold-300'
                            : 'border-emerald-heritage/40 bg-emerald-heritage/10 text-emerald-800'
                      }`}
                    >
                      {product.stock} · {product.status}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      aria-pressed={product.featured}
                      onClick={() => handleToggleFeatured(product)}
                      className={`px-2.5 py-1 text-[11px] rounded-sm border cursor-pointer ${
                        product.featured
                          ? 'border-gold-500 bg-gold-500/20 text-[#1d1610] font-semibold'
                          : 'border-luxury-border text-luxury-muted hover:text-luxury-ivory'
                      }`}
                    >
                      {product.featured ? 'Featured' : 'Standard'}
                    </button>
                  </td>
                  <td>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleRestock(product)}
                        aria-label={`Add 1 unit to ${product.name}`}
                        className="px-2.5 py-1 text-xs border border-luxury-border hover:border-gold-400 text-luxury-ivory rounded-sm cursor-pointer"
                      >
                        +1
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingProduct(product);
                          setModalOpen(true);
                        }}
                        aria-label={`Edit ${product.name}`}
                        className="px-2.5 py-1 text-xs border border-luxury-border hover:border-gold-400 text-gold-300 rounded-sm cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => openDeleteConfirm(product)}
                        aria-label={`Delete ${product.name}`}
                        className="p-1.5 border border-luxury-border hover:border-sindoor text-luxury-muted hover:text-red-700 rounded-sm cursor-pointer"
                      >
                        <TrashIcon className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <PaginationControls
        pagination={pagination}
        onPageChange={setCurrentPage}
        onLimitChange={(next) => setPageSize(next)}
        limitOptions={[5, 10, 25, 50]}
        itemLabel="pieces"
      />

      {/* Add/Edit Modal */}
      <ProductFormModal
        isOpen={modalOpen}
        initialProduct={editingProduct}
        onClose={() => setModalOpen(false)}
        onSaved={async (saved, action) => {
          await onMutated();
          onNotify(`${saved.name} ${action} successfully.`);
        }}
      />

      {/* Delete Confirmation Modal */}
      <dialog
        ref={deleteDialogRef}
        aria-labelledby="delete-confirm-title"
        className="modal-dialog !max-w-md"
        onCancel={(e) => {
          e.preventDefault();
          closeDeleteConfirm();
        }}
        onClick={(e) => {
          if (e.target === deleteDialogRef.current) closeDeleteConfirm();
        }}
      >
        <div className="p-6 bg-luxury-surface text-luxury-ivory space-y-4">
          <h2 id="delete-confirm-title" className="font-serif text-xl text-luxury-ivory">
            Remove Piece From Vault?
          </h2>
          <p className="text-sm text-luxury-muted">
            Are you sure you want to remove{' '}
            <strong className="text-luxury-ivory">{deleteTarget?.name}</strong> ({deleteTarget?.sku}) from the live catalog?
          </p>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={closeDeleteConfirm} className="luxury-outline-button">
              Keep Piece
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={confirmDelete}
              className="px-5 py-2.5 bg-sindoor text-white text-xs font-semibold uppercase tracking-wider rounded-sm hover:brightness-110 cursor-pointer disabled:opacity-60"
            >
              {deleting ? 'Removing…' : 'Confirm Delete'}
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
