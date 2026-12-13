const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const dateFormatter = new Intl.DateTimeFormat('en-IN', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

export function formatINR(amount) {
  const numeric = Number(amount);
  return inrFormatter.format(Number.isFinite(numeric) ? numeric : 0);
}

export function formatDateIN(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return dateFormatter.format(date);
}

export function computeStockStatus(stock) {
  const qty = Number(stock) || 0;
  if (qty <= 0) return 'Out of Stock';
  if (qty <= 2) return 'Low Stock';
  return 'In Stock';
}

export function calculateOrderTotals(items) {
  const subtotal = (items || []).reduce((sum, item) => {
    const price = Number(item.price) || 0;
    const quantity = Math.max(1, Number(item.quantity) || 1);
    return sum + price * quantity;
  }, 0);

  const gstAmount = Math.round(subtotal * 0.03);
  const shippingFee = subtotal === 0 || subtotal >= 50000 ? 0 : 750;
  const total = subtotal + gstAmount + shippingFee;

  return { subtotal, gstAmount, shippingFee, total };
}

export function getRatePerGram(purity, rates) {
  if (!rates) return 0;
  const normalized = String(purity || '').toLowerCase();
  if (normalized.includes('24k')) return Number(rates.gold24k) || 0;
  if (normalized.includes('18k')) return Number(rates.gold18k) || 0;
  return Number(rates.gold22k) || 0;
}

export function calculateMetalEstimate(weightGrams, purity, rates) {
  const weight = Number(weightGrams) || 0;
  const perGram = getRatePerGram(purity, rates);
  const makingPct = Number(rates?.makingPct) || 14;
  const metalValue = Math.round(weight * perGram);
  const makingCharge = Math.round(metalValue * (makingPct / 100));
  const gstAmount = Math.round((metalValue + makingCharge) * 0.03);
  return {
    perGram,
    metalValue,
    makingCharge,
    gstAmount,
    estimatedTotal: metalValue + makingCharge + gstAmount,
  };
}

export const MAX_PRODUCT_IMAGES = 15;

export function isValidImageUrl(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.includes('..') || trimmed.includes('\\')) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function normalizeProductImages(imagesInput, fallbackImage = '') {
  const candidates = [];
  if (Array.isArray(imagesInput)) {
    candidates.push(...imagesInput);
  } else if (typeof imagesInput === 'string' && imagesInput.trim()) {
    candidates.push(imagesInput);
  }
  if (candidates.length === 0 && typeof fallbackImage === 'string' && fallbackImage.trim()) {
    candidates.push(fallbackImage);
  }
  const seen = new Set();
  const result = [];
  for (const item of candidates) {
    if (typeof item !== 'string') continue;
    const cleaned = item.trim();
    if (!cleaned || seen.has(cleaned)) continue;
    seen.add(cleaned);
    result.push(cleaned);
  }
  return result;
}

function trimStr(value) {
  return typeof value === 'string' ? value.trim() : '';
}

export function validateProductPayload(data) {
  const errors = {};
  if (!trimStr(data?.name)) errors.name = 'Piece name is required.';
  if (!trimStr(data?.category)) errors.category = 'Category is required.';
  if (!Number.isFinite(Number(data?.price)) || Number(data.price) <= 0) {
    errors.price = 'Price must be greater than ₹0.';
  }
  if (!Number.isFinite(Number(data?.weightGrams)) || Number(data.weightGrams) <= 0) {
    errors.weightGrams = 'Gold weight in grams must be greater than 0.';
  }
  const stockNum = Number(data?.stock);
  if (!Number.isInteger(stockNum) || stockNum < 0) {
    errors.stock = 'Stock count must be a non-negative whole number.';
  }

  const rawImages = normalizeProductImages(data?.images, data?.image);
  if (Array.isArray(data?.images) && rawImages.length === 0) {
    errors.images = 'Add at least 1 product photograph (up to 15 max).';
  } else if (rawImages.length > MAX_PRODUCT_IMAGES) {
    errors.images = `A piece can include at most ${MAX_PRODUCT_IMAGES} images.`;
  } else if (rawImages.some((src) => !isValidImageUrl(src))) {
    errors.images = 'Each image must be a valid local path (/...) or http(s) URL.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateOrderPayload(data) {
  const errors = {};
  if (!trimStr(data?.customerName)) errors.customerName = 'Full name is required.';
  const phoneDigits = trimStr(data?.phone).replace(/\D/g, '');
  if (phoneDigits.length < 10) {
    errors.phone = 'Enter a valid 10-digit mobile number.';
  }
  const email = trimStr(data?.email);
  if (data?.email !== undefined && data?.email !== '' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Enter a valid email address.';
  }
  if (trimStr(data?.address).length < 10) {
    errors.address = 'Enter a complete delivery address with PIN code.';
  }
  if (!Array.isArray(data?.items) || data.items.length === 0) {
    errors.items = 'Add at least one piece to your bag before placing an order.';
  } else {
    for (const item of data.items) {
      if (!item?.productId || typeof item.productId !== 'string') {
        errors.items = 'Each order item must specify a valid piece.';
        break;
      }
      const qty = item.quantity === undefined ? 1 : Number(item.quantity);
      if (!Number.isInteger(qty) || qty < 1 || qty > 50) {
        errors.items = 'Each item quantity must be a whole number between 1 and 50.';
        break;
      }
    }
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateConsultationPayload(data) {
  const errors = {};
  if (trimStr(data?.name).length < 2) {
    errors.name = 'Please enter your full name.';
  }
  const email = trimStr(data?.email);
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Please enter a valid email address.';
  }
  if (data?.phone) {
    const digits = trimStr(data.phone).replace(/\D/g, '');
    if (digits.length < 10) errors.phone = 'Enter a valid 10-digit phone number.';
  }
  if (trimStr(data?.message).length < 5) {
    errors.message = 'Tell us briefly about the bridal or bespoke piece you envision.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateRatesPayload(data) {
  const errors = {};
  for (const field of ['gold24k', 'gold22k', 'gold18k']) {
    const val = Number(data?.[field]);
    if (!Number.isFinite(val) || val <= 0) {
      errors[field] = 'Rate per gram must be a positive amount.';
    }
  }
  const making = Number(data?.makingPct);
  if (!Number.isFinite(making) || making < 0 || making > 50) {
    errors.makingPct = 'Making charge percentage must be between 0% and 50%.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}
