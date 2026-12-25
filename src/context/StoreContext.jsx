'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useCatalog } from '@/context/CatalogContext';
import { Toast } from '@/components/common/Toast';
import { ShareProductModal } from '@/components/product/ShareProductModal';
import { getProductAvailableSizes } from '@/utils/productOptions';

const StoreContext = createContext(null);
const GUEST_CART_SESSION_KEY = 'nakoda_guest_cart_v1';

export const StoreProvider = ({ children }) => {
  const { user, openAuthModal } = useAuth();
  const { products } = useCatalog();

  const [cartItems, setCartItems] = useState({});
  const [wishlist, setWishlist] = useState({});
  const [recentlyViewedIds, setRecentlyViewedIds] = useState([]);
  const [orders, setOrders] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [shareModalProduct, setShareModalProduct] = useState(null);
  const [isClientStorageLoaded, setIsClientStorageLoaded] = useState(false);

  const prevUserRef = useRef(user);
  const isCartSyncedWithBackendRef = useRef(false);
  const pendingGuestCartRef = useRef(null);
  const cartItemsRef = useRef(cartItems);
  cartItemsRef.current = cartItems;
  const lastToastRef = useRef({ key: '', ts: 0 });
  const productsRef = useRef(products);
  productsRef.current = products;

  // Clean mount: purge legacy un-scoped keys & load recently viewed history
  useEffect(() => {
    try {
      const keysToPurge = [
        'nakoda_cart_v2',
        'nakoda_wishlist_v2',
        'nakoda_cart',
        'nakoda_wishlist',
        'shopease_cart',
        'shopease_cart_v1',
        'shopease_wishlist',
        'cart',
        'cartItems',
        'wishlist',
        'nakoda_recent_v2',
        'nakoda_recent',
        'nakoda_orders_v2',
        'nakoda_orders',
      ];
      keysToPurge.forEach((k) => localStorage.removeItem(k));

      const savedRecent = localStorage.getItem('nakoda_recent_v3');
      if (savedRecent) {
        try {
          setRecentlyViewedIds(JSON.parse(savedRecent));
        } catch {}
      }

      if (!user && typeof sessionStorage !== 'undefined') {
        const savedGuestCart = sessionStorage.getItem(GUEST_CART_SESSION_KEY);
        if (savedGuestCart) {
          try {
            const parsed = JSON.parse(savedGuestCart);
            if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
              setCartItems((prev) => ({ ...parsed, ...prev }));
            }
          } catch {}
        }
      }
    } catch (e) {
      console.warn('Failed to load user activity storage', e);
    } finally {
      setIsClientStorageLoaded(true);
    }
  }, []);

  // Persist guest cart across full-page navigations/reloads until login or logout
  useEffect(() => {
    if (!isClientStorageLoaded || user || typeof sessionStorage === 'undefined') return;
    try {
      const activeGuestItems = {};
      Object.entries(cartItems || {}).forEach(([id, item]) => {
        if (item && Number(item.quantity) > 0) {
          activeGuestItems[id] = item;
        }
      });
      if (Object.keys(activeGuestItems).length > 0) {
        sessionStorage.setItem(GUEST_CART_SESSION_KEY, JSON.stringify(activeGuestItems));
      } else {
        sessionStorage.removeItem(GUEST_CART_SESSION_KEY);
      }
    } catch {}
  }, [cartItems, user, isClientStorageLoaded]);

  // Persist recently viewed history
  useEffect(() => {
    if (!isClientStorageLoaded) return;
    try {
      localStorage.setItem('nakoda_recent_v3', JSON.stringify(recentlyViewedIds));
    } catch {}
  }, [recentlyViewedIds, isClientStorageLoaded]);

  // Isolate user sessions cleanly on login/logout/user-switch while preserving guest-added cart items on sign-in
  useEffect(() => {
    const prevUserId = prevUserRef.current ? (prevUserRef.current.id || prevUserRef.current._id || prevUserRef.current.email) : null;
    const currentUserId = user ? (user.id || user._id || user.email) : null;

    if (prevUserId && !currentUserId) {
      pendingGuestCartRef.current = null;
      setCartItems({});
      setWishlist({});
      setOrders([]);
      isCartSyncedWithBackendRef.current = false;
      try {
        if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(GUEST_CART_SESSION_KEY);
        localStorage.removeItem('nakoda_cart_v2');
        localStorage.removeItem('nakoda_wishlist_v2');
        localStorage.removeItem('nakoda_orders_v2');
        localStorage.removeItem(`nakoda_cart_${prevUserId}`);
        localStorage.removeItem(`nakoda_wishlist_${prevUserId}`);
      } catch {}
    } else if (prevUserId !== currentUserId && currentUserId) {
      if (prevUserId) {
        // Direct account switch: enforce strict isolation
        pendingGuestCartRef.current = null;
        setCartItems({});
        setWishlist({});
        try {
          if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(GUEST_CART_SESSION_KEY);
        } catch {}
      } else {
        // Guest -> Authenticated login: snapshot guest cart items so they are preserved into checkout
        const guestSnapshot = {};
        try {
          if (typeof sessionStorage !== 'undefined') {
            const rawSession = sessionStorage.getItem(GUEST_CART_SESSION_KEY);
            if (rawSession) {
              const parsed = JSON.parse(rawSession);
              if (parsed && typeof parsed === 'object') {
                Object.entries(parsed).forEach(([id, item]) => {
                  if (item && Number(item.quantity) > 0) guestSnapshot[id] = item;
                });
              }
            }
            sessionStorage.removeItem(GUEST_CART_SESSION_KEY);
          }
        } catch {}
        Object.entries(cartItemsRef.current || {}).forEach(([id, item]) => {
          if (item && Number(item.quantity) > 0) {
            guestSnapshot[id] = item;
          }
        });
        pendingGuestCartRef.current = Object.keys(guestSnapshot).length > 0 ? guestSnapshot : null;
      }
      setOrders([]);
      isCartSyncedWithBackendRef.current = false;
    }

    prevUserRef.current = user;
  }, [user]);

  // Synchronize wishlist and cart from backend (authenticated only)
  useEffect(() => {
    if (!user) {
      isCartSyncedWithBackendRef.current = false;
      return;
    }

    let isMounted = true;

    fetch('/api/wishlist')
      .then((res) => res.json())
      .then((data) => {
        if (!isMounted) return;
        if (data.success && Array.isArray(data.wishlist)) {
          const freshWishlist = {};
          data.wishlist.forEach((item) => {
            if (item.productId) freshWishlist[item.productId] = true;
          });
          setWishlist((prev) => ({ ...freshWishlist, ...prev }));
        }
      })
      .catch(() => {});

    fetch('/api/cart')
      .then((res) => res.json())
      .then((data) => {
        if (!isMounted) return;
        const freshCart = {};
        if (data.success && data.cart && Array.isArray(data.cart.items)) {
          data.cart.items.forEach((it) => {
            if (it.productId) {
              const catalogProd = (productsRef.current || []).find((p) => p.id === it.productId);
              const resolvedPrice =
                catalogProd && Number(catalogProd.price) > 0
                  ? Number(catalogProd.price)
                  : (typeof it.price === 'number' && it.price > 0 ? it.price : Number(it.price) || 0);
              freshCart[it.productId] = {
                ...(catalogProd || {}),
                id: it.productId,
                productId: it.productId,
                name: catalogProd ? catalogProd.name : (it.name || 'Product'),
                price: resolvedPrice,
                image: (catalogProd && (catalogProd.image || catalogProd.images?.[0])) || it.image || '',
                category: catalogProd?.category || it.category || '',
                categoryName: catalogProd?.categoryName || it.categoryName || '',
                quantity: Math.max(1, Math.min(99, parseInt(it.quantity, 10) || 1)),
                selectedColor: it.selectedColor || '',
                selectedSize: it.selectedSize || '',
              };
            }
          });
        }

        const guestItems = pendingGuestCartRef.current;
        pendingGuestCartRef.current = null;

        if (guestItems && Object.keys(guestItems).length > 0) {
          const mergedCart = { ...freshCart };
          Object.entries(guestItems).forEach(([prodId, gItem]) => {
            const existing = mergedCart[prodId];
            if (existing) {
              const catalogProd = (productsRef.current || []).find((p) => p.id === prodId);
              const maxStock = catalogProd && typeof catalogProd.stockCount === 'number' ? Math.max(1, catalogProd.stockCount) : 99;
              mergedCart[prodId] = {
                ...existing,
                ...gItem,
                price: Number(gItem.price) > 0 ? Number(gItem.price) : (existing.price || 0),
                quantity: Math.min(maxStock, Math.max(1, (existing.quantity || 0) + (gItem.quantity || 1))),
              };
            } else {
              mergedCart[prodId] = gItem;
            }
          });
          setCartItems(mergedCart);
        } else {
          setCartItems(freshCart);
        }

        isCartSyncedWithBackendRef.current = true;
      })
      .catch(() => {
        if (!isMounted) return;
        // Preserve any guest items already in memory on network failure
        pendingGuestCartRef.current = null;
        isCartSyncedWithBackendRef.current = true;
      });

    return () => {
      isMounted = false;
    };
  }, [user]);

  // Debounced sync of cart changes to MongoDB Atlas (authenticated only)
  const cartSyncTimeoutRef = useRef(null);
  useEffect(() => {
    if (!user || !isCartSyncedWithBackendRef.current) return;

    if (cartSyncTimeoutRef.current) clearTimeout(cartSyncTimeoutRef.current);
    cartSyncTimeoutRef.current = setTimeout(() => {
      const itemsList = Object.entries(cartItems)
        .filter(([_, item]) => item && item.quantity > 0)
        .map(([id, item]) => ({
          productId: id,
          quantity: Math.max(1, Math.min(99, item.quantity || 1)),
          selectedColor: typeof item.selectedColor === 'string' ? item.selectedColor : (item.selectedColor?.name || ''),
          selectedSize: item.selectedSize || '',
          name: item.name || '',
          price: item.price || 0,
          image: item.image || '',
        }));

      fetch('/api/cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: itemsList }),
      }).catch((err) => {
        console.warn('Cart background synchronization failed:', err);
      });
    }, 800);

    return () => {
      if (cartSyncTimeoutRef.current) clearTimeout(cartSyncTimeoutRef.current);
    };
  }, [cartItems, user]);

  const addToast = useCallback((type, title, message) => {
    const key = `${title}-${message}`;
    const now = Date.now();
    if (lastToastRef.current.key === key && now - lastToastRef.current.ts < 500) {
      return;
    }
    lastToastRef.current = { key, ts: now };

    const id = now + Math.random();
    setToasts((prev) => [...prev, { id, type, title, message }]);

    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 6000);
  }, []);

  const handleDismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const recordRecentlyViewed = useCallback((productId) => {
    if (!productId) return;
    setRecentlyViewedIds((prev) => {
      const filtered = prev.filter((id) => id !== productId);
      return [productId, ...filtered].slice(0, 8);
    });
  }, []);

  const handleClearRecentlyViewed = useCallback(() => {
    setRecentlyViewedIds([]);
    try {
      localStorage.removeItem('nakoda_recent_v3');
      localStorage.removeItem('nakoda_recent_v2');
    } catch {}
    addToast('info', 'History Cleared', 'Recently viewed items have been cleared.');
  }, [addToast]);

  const handleAddToCart = useCallback((product) => {
    if (!product || !product.id) return false;
    const qtyToAdd = Math.max(1, parseInt(product.quantity, 10) || 1);

    const fullProd = (productsRef.current || []).find((p) => String(p.id).trim() === String(product.id).trim()) || product;
    const stockLimit = typeof fullProd.stockCount === 'number'
      ? Math.max(0, fullProd.stockCount)
      : (typeof product.stockCount === 'number' ? Math.max(0, product.stockCount) : 99);

    if (fullProd.stockStatus === 'out_of_stock' || stockLimit <= 0) {
      addToast('error', 'Out of Stock ⚠️', `${product.name} is currently out of stock.`);
      return false;
    }

    const existing = cartItems[product.id];
    const currentQty = existing ? existing.quantity : 0;
    if (currentQty >= stockLimit) {
      addToast('info', 'Stock Limit Reached ⚠️', `You already have the maximum available stock (${stockLimit}) in your bag.`);
      return false;
    }

    const availableSizes = getProductAvailableSizes(fullProd);
    if (availableSizes.length > 0 && !product.selectedSize && !product.selectedVariant) {
      addToast('error', 'Select Size First ⚠️', `Please select a size for "${product.name}" before adding it to your cart.`);
      return false;
    }

    const chosenSize = product.selectedSize || product.selectedVariant || '';
    const actualQtyToAdd = Math.min(qtyToAdd, stockLimit - currentQty);

    setCartItems((prev) => {
      const prevItem = prev[product.id];
      const prevQty = prevItem ? prevItem.quantity : 0;
      const newQty = Math.min(stockLimit, prevQty + actualQtyToAdd);

      return {
        ...prev,
        [product.id]: {
          ...fullProd,
          ...product,
          id: product.id,
          productId: product.id,
          name: product.name || fullProd.name || prevItem?.name || 'Product',
          price: typeof product.price === 'number' ? product.price : (fullProd.price || prevItem?.price || 0),
          image: product.image || fullProd.image || prevItem?.image || '',
          quantity: newQty,
          selectedColor: product.selectedColor || prevItem?.selectedColor || '',
          selectedSize: chosenSize || prevItem?.selectedSize || '',
        },
      };
    });

    addToast(
      'success',
      'Added to Cart! 🛍️',
      `${product.name} (x${actualQtyToAdd}) has been added to your shopping cart.`
    );
    return true;
  }, [cartItems, addToast]);

  const handleUpdateQuantity = useCallback((productId, newQuantity) => {
    setCartItems((prev) => {
      const current = prev[productId];
      if (!current) return prev;

      if (newQuantity <= 0) {
        const next = { ...prev };
        delete next[productId];
        addToast('info', 'Item Removed 🗑️', `${current.name} was removed from your cart.`);
        return next;
      }

      const fullProd = (productsRef.current || []).find((p) => String(p.id).trim() === String(productId).trim()) || current;
      const stockLimit = typeof fullProd.stockCount === 'number'
        ? Math.max(0, fullProd.stockCount)
        : (typeof current.stockCount === 'number' ? Math.max(0, current.stockCount) : 99);

      if (newQuantity > stockLimit) {
        addToast('info', 'Maximum Stock Reached ⚠️', `Only ${stockLimit} ${stockLimit === 1 ? 'product is' : 'products are'} available in stock for ${current.name}.`);
        return prev;
      }

      const cappedQty = Math.min(stockLimit, Math.max(1, newQuantity));
      if (cappedQty > (current.quantity || 0) && stockLimit > 0 && stockLimit < 5) {
        addToast('info', 'Limited Stock ⚠️', `Only ${stockLimit} ${stockLimit === 1 ? 'product' : 'products'} left in stock for ${current.name}.`);
      }

      return {
        ...prev,
        [productId]: {
          ...current,
          quantity: cappedQty,
        },
      };
    });
  }, [addToast]);

  const handleUpdateSize = useCallback((productId, newSize) => {
    setCartItems((prev) => {
      const current = prev[productId];
      if (!current) return prev;
      return {
        ...prev,
        [productId]: { ...current, selectedSize: newSize },
      };
    });
    addToast('info', 'Size Updated 📏', `Size set to ${newSize}.`);
  }, [addToast]);

  const handleUpdateColor = useCallback((productId, newColor) => {
    setCartItems((prev) => {
      const current = prev[productId];
      if (!current) return prev;
      return {
        ...prev,
        [productId]: { ...current, selectedColor: newColor },
      };
    });
    addToast('info', 'Color Updated 🎨', `Color set to ${newColor}.`);
  }, [addToast]);

  const handleToggleFavorite = useCallback((productOrId) => {
    const productId = typeof productOrId === 'string' ? productOrId : productOrId?.id;
    if (!productId) return;
    const foundProduct = typeof productOrId === 'object' && productOrId?.name
      ? productOrId
      : (productsRef.current || []).find((p) => p.id === productId);
    const productName = foundProduct?.name || 'Item';

    if (!user) {
      setWishlist((prev) => ({ ...prev, [productId]: true }));
      addToast(
        'info',
        'Sign In Required 🔒',
        'Please sign in or create an account to save products to your wishlist.'
      );
      openAuthModal(
        async () => {
          setWishlist((prev) => ({ ...prev, [productId]: true }));
          try {
            const res = await fetch('/api/wishlist', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ productId }),
            });
            const data = await res.json();
            if (data.success) {
              addToast('success', 'Saved to Wishlist ❤️', `${productName} added to your wishlist.`);
            } else {
              setWishlist((prev) => {
                const next = { ...prev };
                delete next[productId];
                return next;
              });
              addToast('error', 'Error', data.error || 'Failed to save to wishlist.');
            }
          } catch {
            setWishlist((prev) => {
              const next = { ...prev };
              delete next[productId];
              return next;
            });
            addToast('error', 'Error', 'Failed to connect to wishlist service.');
          }
        },
        {
          title: 'Save to Your Wishlist ❤️',
          subtitle: 'Please sign in or create an account to save products to your wishlist.',
          defaultTab: 'login',
          onCancel: () => {
            setWishlist((prev) => {
              const next = { ...prev };
              delete next[productId];
              return next;
            });
          },
        }
      );
      return;
    }

    const isCurrentlyFav = !!wishlist[productId];
    setWishlist((prev) => {
      const next = { ...prev };
      if (isCurrentlyFav) delete next[productId];
      else next[productId] = true;
      return next;
    });

    if (isCurrentlyFav) {
      addToast('info', 'Removed from Wishlist 💔', `${productName} was removed from favorites.`);
      fetch(`/api/wishlist?productId=${encodeURIComponent(productId)}`, { method: 'DELETE' })
        .then((res) => res.json())
        .then((data) => {
          if (!data.success) {
            setWishlist((prev) => ({ ...prev, [productId]: true }));
            addToast('error', 'Error', 'Failed to remove from wishlist. Changes reverted.');
          }
        })
        .catch(() => {
          setWishlist((prev) => ({ ...prev, [productId]: true }));
          addToast('error', 'Error', 'Connection failed. Changes reverted.');
        });
    } else {
      addToast('success', 'Saved to Wishlist ❤️', `${productName} added to your favorites.`);
      fetch('/api/wishlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId }),
      })
        .then((res) => res.json())
        .then((data) => {
          if (!data.success) {
            setWishlist((prev) => {
              const next = { ...prev };
              delete next[productId];
              return next;
            });
            addToast('error', 'Error', data.error || 'Failed to add to wishlist. Changes reverted.');
          }
        })
        .catch(() => {
          setWishlist((prev) => {
            const next = { ...prev };
            delete next[productId];
            return next;
          });
          addToast('error', 'Error', 'Connection failed. Changes reverted.');
        });
    }
  }, [user, wishlist, openAuthModal, addToast]);

  const handlePlaceOrder = useCallback((orderData) => {
    setOrders((prev) => [orderData, ...prev]);
    addToast(
      'success',
      'Order Confirmed! 🎉',
      `Order ${orderData.id} has been placed. We'll update you as soon as it ships!`
    );
  }, [addToast]);

  const { totalCartCount, totalCartAmount, cartItemsList, totalWishlistCount } = useMemo(() => {
    const list = Object.values(cartItems).filter((item) => item.quantity > 0);
    const count = list.reduce((sum, item) => sum + item.quantity, 0);
    const amount = list.reduce((sum, item) => sum + (item.price || 0) * item.quantity, 0);
    const wishlistCount = Object.values(wishlist).filter(Boolean).length;
    return {
      totalCartCount: count,
      totalCartAmount: amount,
      cartItemsList: list,
      totalWishlistCount: wishlistCount,
    };
  }, [cartItems, wishlist]);

  const openShareModal = useCallback((product) => {
    if (!product) return;
    setShareModalProduct(product);
  }, []);

  const closeShareModal = useCallback(() => {
    setShareModalProduct(null);
  }, []);

  const value = useMemo(() => ({
    cartItems,
    wishlist,
    recentlyViewedIds,
    orders,
    toasts,
    totalCartCount,
    totalCartAmount,
    cartItemsList,
    totalWishlistCount,
    addToast,
    handleDismissToast,
    recordRecentlyViewed,
    handleClearRecentlyViewed,
    handleAddToCart,
    handleUpdateQuantity,
    handleUpdateSize,
    handleUpdateColor,
    handleToggleFavorite,
    handlePlaceOrder,
    openShareModal,
    closeShareModal,
  }), [
    cartItems,
    wishlist,
    recentlyViewedIds,
    orders,
    toasts,
    totalCartCount,
    totalCartAmount,
    cartItemsList,
    totalWishlistCount,
    addToast,
    handleDismissToast,
    recordRecentlyViewed,
    handleClearRecentlyViewed,
    handleAddToCart,
    handleUpdateQuantity,
    handleUpdateSize,
    handleUpdateColor,
    handleToggleFavorite,
    handlePlaceOrder,
    openShareModal,
    closeShareModal,
  ]);

  return (
    <StoreContext.Provider value={value}>
      {children}
      <Toast toasts={toasts} onDismiss={handleDismissToast} />
      <ShareProductModal
        product={shareModalProduct}
        isOpen={!!shareModalProduct}
        onClose={closeShareModal}
        onNotify={addToast}
      />
    </StoreContext.Provider>
  );
};

export const useStore = () => useContext(StoreContext);
export default StoreContext;
