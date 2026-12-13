'use client';

import { useEffect, useRef, useState } from 'react';
import { CATEGORIES, PURITIES, STUDIO_IMAGES } from '@/lib/catalog';
import {
  MAX_PRODUCT_IMAGES,
  isValidImageUrl,
  normalizeProductImages,
  validateProductPayload,
} from '@/lib/formatters';
import { ChevronLeftIcon, ChevronRightIcon, CloseIcon, UploadIcon } from '../Icons';

const EMPTY_FORM = {
  name: '',
  sku: '',
  craft: 'Bikaneri Jadau & Polki',
  category: 'Bridal Necklaces',
  purity: '22K BIS 916',
  weightGrams: '',
  price: '',
  stock: '1',
  badge: 'BIS 916 Hallmarked',
  images: [STUDIO_IMAGES[0].path],
  sizesText: '18" Collar, Custom Bridal Fit',
  gemstones: 'Uncut Polki Diamonds, Zambian Emeralds',
  description: '',
  featured: false,
};

export default function ProductFormModal({ isOpen, initialProduct, onClose, onSaved }) {
  const dialogRef = useRef(null);
  const fileInputRef = useRef(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [urlInput, setUrlInput] = useState('');
  const [showStudioPicker, setShowStudioPicker] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [imageFeedback, setImageFeedback] = useState('');
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (initialProduct) {
      const normalizedImages = normalizeProductImages(
        initialProduct.images,
        initialProduct.image || STUDIO_IMAGES[0].path
      );
      setForm({
        name: initialProduct.name || '',
        sku: initialProduct.sku || '',
        craft: initialProduct.craft || '',
        category: initialProduct.category || 'Bridal Necklaces',
        purity: initialProduct.purity || '22K BIS 916',
        weightGrams: String(initialProduct.weightGrams ?? ''),
        price: String(initialProduct.price ?? ''),
        stock: String(initialProduct.stock ?? 0),
        badge: initialProduct.badge || 'BIS 916 Hallmarked',
        images: normalizedImages.length > 0 ? normalizedImages : [STUDIO_IMAGES[0].path],
        sizesText: Array.isArray(initialProduct.sizes) ? initialProduct.sizes.join(', ') : '',
        gemstones: initialProduct.gemstones || '',
        description: initialProduct.description || '',
        featured: Boolean(initialProduct.featured),
      });
    } else {
      setForm(EMPTY_FORM);
    }
    setUrlInput('');
    setImageFeedback('');
    setShowStudioPicker(false);
    setErrors({});
    setServerError('');
  }, [initialProduct, isOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    else if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
    if (errors[name]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  };

  const appendImages = (incomingUrls) => {
    setImageFeedback('');
    setErrors((prev) => {
      if (!prev.images) return prev;
      const next = { ...prev };
      delete next.images;
      return next;
    });

    setForm((prev) => {
      const merged = [...prev.images];
      let skippedDuplicate = 0;
      let capped = false;
      for (const raw of incomingUrls) {
        const cleaned = String(raw || '').trim();
        if (!cleaned) continue;
        if (merged.includes(cleaned)) {
          skippedDuplicate += 1;
          continue;
        }
        if (merged.length >= MAX_PRODUCT_IMAGES) {
          capped = true;
          break;
        }
        merged.push(cleaned);
      }
      if (capped) {
        setImageFeedback(`Maximum ${MAX_PRODUCT_IMAGES} images allowed per piece.`);
      } else if (skippedDuplicate > 0 && merged.length === prev.images.length) {
        setImageFeedback('Selected image is already attached to this piece.');
      }
      return { ...prev, images: merged };
    });
  };

  const handleFileUpload = async (e) => {
    const chosen = Array.from(e.target.files || []);
    e.target.value = '';
    if (chosen.length === 0) return;

    const remaining = MAX_PRODUCT_IMAGES - form.images.length;
    if (remaining <= 0) {
      setImageFeedback(`Maximum ${MAX_PRODUCT_IMAGES} images reached. Remove one before uploading.`);
      return;
    }

    const batch = chosen.slice(0, remaining);
    setUploading(true);
    setImageFeedback('');

    try {
      const payload = new FormData();
      for (const file of batch) {
        payload.append('files', file);
      }
      const res = await fetch('/api/upload', { method: 'POST', body: payload });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Image upload failed.');
      }
      appendImages(data.urls || []);
      if (chosen.length > remaining) {
        setImageFeedback(`Uploaded ${data.urls?.length || batch.length} image(s); capped at ${MAX_PRODUCT_IMAGES} total.`);
      } else {
        setImageFeedback(`Uploaded ${data.urls?.length || batch.length} image(s) and added to gallery.`);
      }
    } catch (err) {
      setErrors((prev) => ({ ...prev, images: err.message }));
    } finally {
      setUploading(false);
    }
  };

  const handleAddUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    if (!isValidImageUrl(trimmed)) {
      setErrors((prev) => ({
        ...prev,
        images: 'Enter a valid image path (/images/...) or https:// URL.',
      }));
      return;
    }
    if (form.images.length >= MAX_PRODUCT_IMAGES) {
      setImageFeedback(`Maximum ${MAX_PRODUCT_IMAGES} images reached.`);
      return;
    }
    appendImages([trimmed]);
    setUrlInput('');
  };

  const toggleStudioPreset = (path) => {
    if (form.images.includes(path)) {
      setForm((prev) => ({
        ...prev,
        images: prev.images.filter((src) => src !== path),
      }));
      setImageFeedback('');
      return;
    }
    appendImages([path]);
  };

  const handleRemoveImage = (index) => {
    setImageFeedback('');
    setForm((prev) => ({
      ...prev,
      images: prev.images.filter((_, idx) => idx !== index),
    }));
  };

  const handleMakePrimary = (index) => {
    if (index === 0) return;
    setForm((prev) => {
      const next = [...prev.images];
      const [picked] = next.splice(index, 1);
      next.unshift(picked);
      return { ...prev, images: next };
    });
  };

  const handleMoveImage = (index, delta) => {
    const target = index + delta;
    if (target < 0 || target >= form.images.length) return;
    setForm((prev) => {
      const next = [...prev.images];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return { ...prev, images: next };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');

    const cleanedImages = normalizeProductImages(form.images);
    const payload = {
      name: form.name,
      sku: form.sku,
      craft: form.craft,
      category: form.category,
      purity: form.purity,
      weightGrams: Number(form.weightGrams),
      price: Number(form.price),
      stock: Number(form.stock),
      badge: form.badge,
      image: cleanedImages[0] || '',
      images: cleanedImages,
      sizes: form.sizesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      gemstones: form.gemstones,
      description: form.description,
      featured: form.featured,
    };

    const validation = validateProductPayload(payload);
    if (!validation.valid) {
      setErrors(validation.errors);
      const firstKey = Object.keys(validation.errors)[0];
      if (firstKey === 'images') {
        fileInputRef.current?.focus();
      } else {
        e.currentTarget.querySelector(`[name="${firstKey}"]`)?.focus();
      }
      return;
    }

    setSaving(true);
    try {
      const isEdit = Boolean(initialProduct?.id);
      const res = await fetch(
        isEdit ? `/api/products/${initialProduct.id}` : '/api/products',
        {
          method: isEdit ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        if (data.errors) setErrors(data.errors);
        throw new Error(data.error || 'Could not save piece');
      }
      onSaved(data.product, isEdit ? 'updated' : 'created');
      onClose();
    } catch (err) {
      setServerError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="product-modal-title"
      className="modal-dialog"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      <div className="p-6 md:p-8 bg-luxury-surface text-luxury-ivory max-h-[90dvh] overflow-y-auto space-y-6">
        <div className="flex items-center justify-between border-b border-luxury-border pb-4">
          <div>
            <h2 id="product-modal-title" className="font-serif text-2xl gold-text">
              {initialProduct ? `Edit ${initialProduct.name}` : 'Add New Heritage Piece'}
            </h2>
            <p className="text-xs text-luxury-muted mt-0.5">
              Changes and up to {MAX_PRODUCT_IMAGES} photographs sync immediately to the live Storefront.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close piece editor"
            className="min-w-10 min-h-10 inline-flex items-center justify-center text-luxury-muted hover:text-luxury-ivory cursor-pointer"
          >
            <CloseIcon />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {serverError && (
            <div role="alert" className="p-3 bg-sindoor/10 border border-sindoor/40 text-red-700 text-xs rounded-sm">
              {serverError}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prod-name" className="block text-xs uppercase tracking-wider text-luxury-muted mb-1">
                Ornament Name <span aria-hidden="true" className="text-gold-400">*</span>
              </label>
              <input
                id="prod-name"
                name="name"
                type="text"
                required
                value={form.name}
                onChange={handleChange}
                aria-invalid={errors.name ? 'true' : 'false'}
                placeholder="e.g. Padmavati Polki Aad…"
                className="field-control w-full min-h-10 px-3 bg-luxury-card border border-luxury-border text-sm text-luxury-ivory rounded-sm"
              />
              {errors.name && <p className="text-xs text-red-700 mt-1">{errors.name}</p>}
            </div>

            <div>
              <label htmlFor="prod-sku" className="block text-xs uppercase tracking-wider text-luxury-muted mb-1">
                SKU Code
              </label>
              <input
                id="prod-sku"
                name="sku"
                type="text"
                spellCheck={false}
                value={form.sku}
                onChange={handleChange}
                placeholder="e.g. SUV-NK-208…"
                className="w-full min-h-10 px-3 bg-luxury-card border border-luxury-border text-sm text-luxury-ivory rounded-sm font-mono"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="prod-category" className="block text-xs uppercase tracking-wider text-luxury-muted mb-1">
                Category
              </label>
              <select
                id="prod-category"
                name="category"
                value={form.category}
                onChange={handleChange}
                className="w-full min-h-10 px-3 bg-luxury-card border border-luxury-border text-sm text-luxury-ivory rounded-sm"
              >
                {CATEGORIES.filter((c) => c !== 'All').map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="prod-purity" className="block text-xs uppercase tracking-wider text-luxury-muted mb-1">
                Gold Purity
              </label>
              <select
                id="prod-purity"
                name="purity"
                value={form.purity}
                onChange={handleChange}
                className="w-full min-h-10 px-3 bg-luxury-card border border-luxury-border text-sm text-luxury-ivory rounded-sm"
              >
                {PURITIES.map((purity) => (
                  <option key={purity} value={purity}>
                    {purity}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="prod-craft" className="block text-xs uppercase tracking-wider text-luxury-muted mb-1">
                Craft Style
              </label>
              <input
                id="prod-craft"
                name="craft"
                type="text"
                value={form.craft}
                onChange={handleChange}
                placeholder="e.g. Bikaneri Jadau…"
                className="w-full min-h-10 px-3 bg-luxury-card border border-luxury-border text-sm text-luxury-ivory rounded-sm"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="prod-weight" className="block text-xs uppercase tracking-wider text-luxury-muted mb-1">
                Weight (Grams) <span aria-hidden="true" className="text-gold-400">*</span>
              </label>
              <input
                id="prod-weight"
                name="weightGrams"
                type="number"
                step="0.1"
                min="0.1"
                required
                value={form.weightGrams}
                onChange={handleChange}
                aria-invalid={errors.weightGrams ? 'true' : 'false'}
                className="field-control w-full min-h-10 px-3 bg-luxury-card border border-luxury-border text-sm text-luxury-ivory rounded-sm tabular-nums"
              />
              {errors.weightGrams && <p className="text-xs text-red-700 mt-1">{errors.weightGrams}</p>}
            </div>

            <div>
              <label htmlFor="prod-price" className="block text-xs uppercase tracking-wider text-luxury-muted mb-1">
                Price (₹ INR) <span aria-hidden="true" className="text-gold-400">*</span>
              </label>
              <input
                id="prod-price"
                name="price"
                type="number"
                min="1"
                required
                value={form.price}
                onChange={handleChange}
                aria-invalid={errors.price ? 'true' : 'false'}
                className="field-control w-full min-h-10 px-3 bg-luxury-card border border-luxury-border text-sm text-luxury-ivory rounded-sm tabular-nums"
              />
              {errors.price && <p className="text-xs text-red-700 mt-1">{errors.price}</p>}
            </div>

            <div>
              <label htmlFor="prod-stock" className="block text-xs uppercase tracking-wider text-luxury-muted mb-1">
                Vault Stock Qty <span aria-hidden="true" className="text-gold-400">*</span>
              </label>
              <input
                id="prod-stock"
                name="stock"
                type="number"
                min="0"
                required
                value={form.stock}
                onChange={handleChange}
                aria-invalid={errors.stock ? 'true' : 'false'}
                className="field-control w-full min-h-10 px-3 bg-luxury-card border border-luxury-border text-sm text-luxury-ivory rounded-sm tabular-nums"
              />
              {errors.stock && <p className="text-xs text-red-700 mt-1">{errors.stock}</p>}
            </div>
          </div>

          {/* Multi-Image Gallery Manager (1..15 max) */}
          <div className="p-4 luxury-card rounded-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-xs uppercase tracking-wider text-gold-300 font-semibold">
                  Product Photographs ({form.images.length} / {MAX_PRODUCT_IMAGES} max)
                </h3>
                <p className="text-[11px] text-luxury-muted mt-0.5">
                  Upload photos from your computer, paste image URLs, or pick from {STUDIO_IMAGES.length} studio shots. Image #1 is the main storefront cover.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  id="prod-file-upload"
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  onChange={handleFileUpload}
                  className="visually-hidden"
                />
                <label
                  htmlFor="prod-file-upload"
                  className={`inline-flex items-center gap-2 min-h-9 px-3 py-1.5 text-xs border border-gold-500/60 bg-gold-500/15 text-gold-300 hover:bg-gold-500/25 rounded-sm cursor-pointer ${
                    uploading || form.images.length >= MAX_PRODUCT_IMAGES ? 'opacity-50 pointer-events-none' : ''
                  }`}
                >
                  <UploadIcon className="w-3.5 h-3.5" />
                  <span>{uploading ? 'Uploading…' : 'Upload Photos'}</span>
                </label>

                <button
                  type="button"
                  aria-expanded={showStudioPicker}
                  onClick={() => setShowStudioPicker((prev) => !prev)}
                  className="min-h-9 px-3 py-1.5 text-xs border border-luxury-border hover:border-gold-400 text-luxury-ivory rounded-sm cursor-pointer"
                >
                  {showStudioPicker ? 'Hide Studio Library' : `Studio Library (${STUDIO_IMAGES.length})`}
                </button>
              </div>
            </div>

            {/* Paste custom URL row */}
            <div className="flex gap-2">
              <label htmlFor="prod-image-url" className="visually-hidden">
                Add photograph URL or local image path
              </label>
              <input
                id="prod-image-url"
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddUrl();
                  }
                }}
                placeholder="Paste https:// image URL or /images/… path"
                className="flex-1 min-w-0 min-h-9 px-3 bg-luxury-card border border-[#b89f78] text-xs text-luxury-ivory rounded-sm"
              />
              <button
                type="button"
                onClick={handleAddUrl}
                disabled={form.images.length >= MAX_PRODUCT_IMAGES}
                className="min-h-9 px-3.5 text-xs border border-luxury-border hover:border-gold-400 text-gold-300 rounded-sm cursor-pointer disabled:opacity-40"
              >
                Add URL
              </button>
            </div>

            {errors.images && (
              <p role="alert" className="text-xs text-red-700">
                {errors.images}
              </p>
            )}
            {imageFeedback && !errors.images && (
              <p role="status" className="text-xs text-emerald-heritage">
                {imageFeedback}
              </p>
            )}

            {/* Curated Studio Preset Grid (16 built-in studio images) */}
            {showStudioPicker && (
              <div className="p-3 bg-luxury-black/70 border border-luxury-border rounded-sm space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] uppercase tracking-wider text-luxury-muted">
                    Click any studio photo to add or remove from this piece
                  </span>
                  <button
                    type="button"
                    onClick={() => appendImages(STUDIO_IMAGES.slice(0, MAX_PRODUCT_IMAGES).map((s) => s.path))}
                    disabled={form.images.length >= MAX_PRODUCT_IMAGES}
                    className="text-[11px] text-gold-400 hover:text-gold-300 cursor-pointer disabled:opacity-40"
                  >
                    Fill up to 15 from library
                  </button>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-52 overflow-y-auto pr-1">
                  {STUDIO_IMAGES.map((img) => {
                    const selected = form.images.includes(img.path);
                    return (
                      <button
                        key={img.path}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleStudioPreset(img.path)}
                        className={`text-left p-1.5 rounded-sm border transition-colors cursor-pointer ${
                          selected
                            ? 'border-gold-400 bg-gold-500/15'
                            : 'border-luxury-border hover:border-gold-500/50 bg-luxury-surface'
                        }`}
                      >
                        <img
                          src={img.path}
                          alt={img.label}
                          width={140}
                          height={140}
                          className="w-full aspect-square object-cover rounded-sm"
                        />
                        <p className="text-[10px] text-luxury-ivory truncate mt-1">
                          {selected ? '✓ ' : '+ '}
                          {img.label}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Attached Images Preview & Reorder Grid */}
            {form.images.length > 0 && (
              <ul className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {form.images.map((src, index) => (
                  <li
                    key={`${src}-${index}`}
                    className={`p-1.5 rounded-sm border bg-luxury-black space-y-1.5 ${
                      index === 0 ? 'border-gold-400' : 'border-luxury-border'
                    }`}
                  >
                    <div className="relative aspect-square overflow-hidden rounded-sm bg-luxury-surface">
                      <img
                        src={src}
                        alt={`Piece photo ${index + 1}`}
                        width={160}
                        height={160}
                        className="w-full h-full object-cover"
                      />
                      <span
                        className={`absolute top-1 left-1 px-1.5 py-0.5 text-[9px] uppercase tracking-wider rounded-sm ${
                          index === 0
                            ? 'bg-gold-500 text-[#1d1610] font-semibold'
                            : 'bg-luxury-black/85 text-luxury-muted'
                        }`}
                      >
                        {index === 0 ? 'Primary' : `#${index + 1}`}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveImage(index)}
                        aria-label={`Remove photo ${index + 1}`}
                        className="absolute top-1 right-1 min-w-8 min-h-8 bg-luxury-black/85 border border-luxury-border hover:border-sindoor text-luxury-ivory hover:text-red-700 rounded-sm inline-flex items-center justify-center text-sm cursor-pointer"
                      >
                        ×
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-1 text-[10px]">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => handleMoveImage(index, -1)}
                        aria-label={`Move photo ${index + 1} left`}
                        className="min-w-8 min-h-9 inline-flex items-center justify-center p-1 border border-luxury-border rounded-sm text-luxury-muted hover:text-luxury-ivory disabled:opacity-30 cursor-pointer"
                      >
                        <ChevronLeftIcon className="w-3 h-3" />
                      </button>

                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => handleMakePrimary(index)}
                        className="flex-1 min-w-0 min-h-9 px-1 text-center border border-luxury-border rounded-sm text-gold-300 hover:border-gold-400 disabled:opacity-40 cursor-pointer truncate"
                      >
                        {index === 0 ? 'Cover' : 'Set Cover'}
                      </button>

                      <button
                        type="button"
                        disabled={index === form.images.length - 1}
                        onClick={() => handleMoveImage(index, 1)}
                        aria-label={`Move photo ${index + 1} right`}
                        className="min-w-8 min-h-9 inline-flex items-center justify-center p-1 border border-luxury-border rounded-sm text-luxury-muted hover:text-luxury-ivory disabled:opacity-30 cursor-pointer"
                      >
                        <ChevronRightIcon className="w-3 h-3" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prod-sizes" className="block text-xs uppercase tracking-wider text-luxury-muted mb-1">
                Sizes / Fits (Comma-Separated)
              </label>
              <input
                id="prod-sizes"
                name="sizesText"
                type="text"
                value={form.sizesText}
                onChange={handleChange}
                placeholder="2.4 Anna, 2.6 Anna…"
                className="w-full min-h-10 px-3 bg-luxury-card border border-luxury-border text-sm text-luxury-ivory rounded-sm"
              />
            </div>

            <div>
              <label htmlFor="prod-badge" className="block text-xs uppercase tracking-wider text-luxury-muted mb-1">
                Hallmark / Feature Badge
              </label>
              <input
                id="prod-badge"
                name="badge"
                type="text"
                value={form.badge}
                onChange={handleChange}
                placeholder="e.g. BIS 916 Hallmarked…"
                className="w-full min-h-10 px-3 bg-luxury-card border border-luxury-border text-sm text-luxury-ivory rounded-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="prod-gemstones" className="block text-xs uppercase tracking-wider text-luxury-muted mb-1">
              Gemstones &amp; Enamel Details
            </label>
            <input
              id="prod-gemstones"
              name="gemstones"
              type="text"
              value={form.gemstones}
              onChange={handleChange}
              className="w-full min-h-10 px-3 bg-luxury-card border border-luxury-border text-sm text-luxury-ivory rounded-sm"
            />
          </div>

          <div>
            <label htmlFor="prod-description" className="block text-xs uppercase tracking-wider text-luxury-muted mb-1">
              Curator Description
            </label>
            <textarea
              id="prod-description"
              name="description"
              rows={3}
              value={form.description}
              onChange={handleChange}
              placeholder="Karigar hours, setting craftsmanship, reverse Meenakari finish…"
              className="w-full px-3 py-2 bg-luxury-card border border-luxury-border text-sm text-luxury-ivory rounded-sm"
            />
          </div>

          <label className="inline-flex items-center gap-2.5 text-sm text-luxury-ivory cursor-pointer pt-1">
            <input
              type="checkbox"
              name="featured"
              checked={form.featured}
              onChange={handleChange}
              className="accent-gold-500 w-4 h-4"
            />
            <span>Feature in &ldquo;Royal Indian Treasures&rdquo; Hero Grid</span>
          </label>

          <div className="flex justify-end gap-3 pt-4 border-t border-luxury-border">
            <button type="button" onClick={onClose} className="luxury-outline-button">
              Cancel
            </button>
            <button type="submit" disabled={saving || uploading} className="luxury-button disabled:opacity-60">
              {saving ? 'Saving…' : initialProduct ? 'Save Changes' : 'Create Piece'}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
