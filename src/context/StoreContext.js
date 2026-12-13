'use client';

import { createContext, use, useCallback, useEffect, useState } from 'react';

const StoreContext = createContext(null);

const CART_STORAGE_KEY = 'suvarna:cart:v1';
const WISHLIST_STORAGE_KEY = 'suvarna:wishlist:v1';
const SYNC_CHANNEL_NAME = 'suvarna-store-sync';

export function broadcastStoreSync() {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
  try {
    const channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
    channel.postMessage('updated');
    channel.close();
  } catch {
    // Ignore unsupported environments
  }
}

export function StoreProvider({ children, initialProducts = [], initialRates = null }) {
  const [products, setProducts] = useState(initialProducts);
  const [rates, setRates] = useState(initialRates);
  const [cart, setCart] = useState([]);
  const [wishlist, setWishlist] = useState([]);
  const [hydrated, setHydrated] = useState(false);

  const [isBagOpen, setIsBagOpen] = useState(false);
  const [isWishlistOpen, setIsWishlistOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [lastOrder, setLastOrder] = useState(null);
  const [announcement, setAnnouncement] = useState('');

  const announce = useCallback((message) => {
    setAnnouncement('');
    requestAnimationFrame(() => setAnnouncement(message));
  }, []);

  // Load persisted cart/wishlist client-side after hydration
  useEffect(() => {
    try {
      const savedCart = localStorage.getItem(CART_STORAGE_KEY);
      if (savedCart) {
        const parsed = JSON.parse(savedCart);
        if (Array.isArray(parsed)) setCart(parsed);
      }
      const savedWishlist = localStorage.getItem(WISHLIST_STORAGE_KEY);
      const baseWishlist = savedWishlist ? JSON.parse(savedWishlist) : [];
      const nextWishlist = Array.isArray(baseWishlist) ? [...baseWishlist] : [];

      const params = new URLSearchParams(window.location.search);
      const sharedTrousseau = params.get('trousseau');
      if (sharedTrousseau) {
        const sharedIds = sharedTrousseau
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        let addedAny = false;
        for (const id of sharedIds) {
          if (!nextWishlist.includes(id)) {
            nextWishlist.push(id);
            addedAny = true;
          }
        }
        setWishlist(nextWishlist);
        if (sharedIds.length > 0) {
          setIsWishlistOpen(true);
          if (addedAny) announce('Loaded shared bridal trousseau wishlist.');
        }
        params.delete('trousseau');
        const nextQuery = params.toString();
        window.history.replaceState(
          {},
          '',
          window.location.pathname + (nextQuery ? `?${nextQuery}` : '') + window.location.hash
        );
      } else if (nextWishlist.length > 0) {
        setWishlist(nextWishlist);
      }
    } catch {
      // Ignore corrupt storage
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota issues
    }
  }, [cart, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlist));
    } catch {
      // Ignore storage quota issues
    }
  }, [wishlist, hydrated]);

  const refreshStore = useCallback(async () => {
    try {
      const res = await fetch('/api/store', { cache: 'no-store' });
      if (!res.ok) return null;
      const data = await res.json();
      if (Array.isArray(data.products)) {
        setProducts(data.products);
        setCart((prev) =>
          prev
            .map((item) => {
              const live = data.products.find((p) => p.id === item.productId);
              if (!live || live.stock <= 0) return null;
              return {
                ...item,
                name: live.name,
                price: live.price,
                image: live.image,
                maxStock: live.stock,
                quantity: Math.min(item.quantity, live.stock),
              };
            })
            .filter(Boolean)
        );
        setQuickViewProduct((prev) =>
          prev ? data.products.find((p) => p.id === prev.id) || null : null
        );
      }
      if (data.rates) setRates(data.rates);
      return data;
    } catch {
      return null;
    }
  }, []);

  // Cross-tab & focus sync so Admin image/item edits reflect live on open Storefront tabs
  useEffect(() => {
    const onFocus = () => refreshStore();
    window.addEventListener('focus', onFocus);

    let channel;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
        channel.onmessage = () => refreshStore();
      } catch {
        // Ignore
      }
    }

    return () => {
      window.removeEventListener('focus', onFocus);
      channel?.close();
    };
  }, [refreshStore]);

  const addToCart = useCallback(
    (product, size) => {
      if (!product || product.stock <= 0) return;
      const chosenSize = size || product.sizes?.[0] || 'Standard Fit';
      setLastOrder(null);
      let reachedStockLimit = false;
      setCart((prev) => {
        const totalInCartForProduct = prev
          .filter((item) => item.productId === product.id)
          .reduce((sum, item) => sum + item.quantity, 0);
        if (totalInCartForProduct >= product.stock) {
          reachedStockLimit = true;
          return prev;
        }

        const existingIndex = prev.findIndex(
          (item) => item.productId === product.id && item.size === chosenSize
        );
        if (existingIndex >= 0) {
          const updated = [...prev];
          updated[existingIndex] = {
            ...updated[existingIndex],
            quantity: updated[existingIndex].quantity + 1,
          };
          return updated;
        }
        return [
          ...prev,
          {
            productId: product.id,
            name: product.name,
            craft: product.craft,
            purity: product.purity,
            weightGrams: product.weightGrams,
            price: product.price,
            image: product.image,
            size: chosenSize,
            quantity: 1,
            maxStock: product.stock,
          },
        ];
      });
      announce(
        reachedStockLimit
          ? `Maximum available stock (${product.stock}) for ${product.name} is already in your bag.`
          : `${product.name} (${chosenSize}) added to your shopping bag.`
      );
      setIsBagOpen(true);
    },
    [announce]
  );

  const updateCartQuantity = useCallback(
    (productId, size, delta) => {
      const liveProduct = products.find((p) => p.id === productId);
      setCart((prev) => {
        const otherSizesQty = prev
          .filter((item) => item.productId === productId && item.size !== size)
          .reduce((sum, item) => sum + item.quantity, 0);

        return prev
          .map((item) => {
            if (item.productId !== productId || item.size !== size) return item;
            const nextQty = item.quantity + delta;
            if (nextQty <= 0) return null;
            const maxAllowed = Math.max(
              0,
              (liveProduct ? liveProduct.stock : item.maxStock || 10) - otherSizesQty
            );
            const clamped = Math.min(maxAllowed, nextQty);
            if (clamped <= 0) return null;
            return { ...item, maxStock: liveProduct ? liveProduct.stock : item.maxStock, quantity: clamped };
          })
          .filter(Boolean);
      });
    },
    [products]
  );

  const removeFromCart = useCallback(
    (productId, size) => {
      setCart((prev) => prev.filter((item) => !(item.productId === productId && item.size === size)));
      announce('Item removed from shopping bag.');
    },
    [announce]
  );

  const toggleWishlist = useCallback(
    (productId) => {
      setWishlist((prev) => {
        const exists = prev.includes(productId);
        const next = exists ? prev.filter((id) => id !== productId) : [...prev, productId];
        announce(exists ? 'Removed from wishlist.' : 'Saved to wishlist.');
        return next;
      });
    },
    [announce]
  );

  const completeExternalOrder = useCallback(
    async (order) => {
      setCart([]);
      setLastOrder(order);
      await refreshStore();
      announce(`Order ${order.id} confirmed.`);
      return order;
    },
    [refreshStore, announce]
  );

  const placeOrder = useCallback(
    async (customerDetails) => {
      const payload = {
        ...customerDetails,
        items: cart.map((item) => ({
          productId: item.productId,
          size: item.size,
          quantity: item.quantity,
        })),
      };
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        const err = new Error(data.error || 'Could not place order');
        err.errors = data.errors;
        throw err;
      }
      return completeExternalOrder(data.order);
    },
    [cart, completeExternalOrder]
  );

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const wishlistProducts = products.filter((p) => wishlist.includes(p.id));

  return (
    <StoreContext.Provider
      value={{
        products,
        setProducts,
        rates,
        setRates,
        refreshStore,
        cart,
        cartCount,
        wishlist,
        wishlistProducts,
        isBagOpen,
        setIsBagOpen,
        isWishlistOpen,
        setIsWishlistOpen,
        quickViewProduct,
        setQuickViewProduct,
        selectedCategory,
        setSelectedCategory,
        lastOrder,
        setLastOrder,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        toggleWishlist,
        placeOrder,
        completeExternalOrder,
        announce,
      }}
    >
      {children}
      <div aria-live="polite" aria-atomic="true" className="visually-hidden">
        {announcement}
      </div>
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = use(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used inside StoreProvider');
  }
  return ctx;
}
