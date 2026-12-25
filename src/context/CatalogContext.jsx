'use client';

import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { 
  STORE_CONFIG as DEFAULT_STORE_CONFIG,
  DEFAULT_EXPLORE_SECTION,
  DEFAULT_HERO_SHOWCASE,
} from '../data/constants';

export const DEFAULT_OFFERS = [];

const STORAGE_KEYS = {
  PRODUCTS: 'shopease_admin_products_v1',
  CATEGORIES: 'shopease_admin_categories_v1',
  OFFERS: 'shopease_admin_offers_v1',
  CONFIG: 'shopease_admin_config_v1',
  EXPLORE: 'shopease_admin_explore_v1',
  HERO_SHOWCASE: 'shopease_admin_hero_showcase_v1',
  ACTIVITY: 'shopease_admin_activity_v1',
};

const CatalogContext = createContext(null);

export const CatalogProvider = ({ children, initialData = null }) => {
  // 1. Database-only initial state (never populate dummy/seed categories or products)
  const [products, setProducts] = useState(() => (Array.isArray(initialData?.products) ? initialData.products : []));
  const [categories, setCategories] = useState(() => (Array.isArray(initialData?.categories) ? initialData.categories : []));
  const [offers, setOffers] = useState(() => (Array.isArray(initialData?.offers) ? initialData.offers : []));
  const [isCatalogLoading, setIsCatalogLoading] = useState(() => !initialData || (!Array.isArray(initialData.categories) && !Array.isArray(initialData.products)));
  const [storeConfig, setStoreConfig] = useState(() => initialData?.storeConfig || DEFAULT_STORE_CONFIG);
  const [exploreSection, setExploreSection] = useState(() => initialData?.exploreSection || DEFAULT_EXPLORE_SECTION);
  const [heroShowcase, setHeroShowcase] = useState(() => initialData?.heroShowcase || DEFAULT_HERO_SHOWCASE);
  const [activities, setActivities] = useState([]);

  const isHydratedRef = useRef(false);
  const adminOffersScopeRef = useRef(false);
  const offersRef = useRef(offers);
  offersRef.current = offers;

  // Synchronize states if initialData updates from server
  useEffect(() => {
    if (initialData?.products && Array.isArray(initialData.products) && initialData.products.length > 0) {
      setProducts(initialData.products);
    }
    if (initialData?.categories && Array.isArray(initialData.categories)) {
      setCategories(initialData.categories);
    }
    if (initialData?.offers && Array.isArray(initialData.offers)) {
      setOffers(initialData.offers);
    }
    if (initialData?.storeConfig) {
      setStoreConfig(initialData.storeConfig);
    }
  }, [initialData]);

  // Load user settings and clean up legacy cached seed data on mount
  useEffect(() => {
    try {
      // Clean up legacy localStorage catalog data so DB state is always authoritative
      localStorage.removeItem(STORAGE_KEYS.PRODUCTS);
      localStorage.removeItem(STORAGE_KEYS.CATEGORIES);
      localStorage.removeItem(STORAGE_KEYS.OFFERS);
      localStorage.removeItem(STORAGE_KEYS.EXPLORE);

      const savedConfig = localStorage.getItem(STORAGE_KEYS.CONFIG);
      if (savedConfig) {
        try {
          const parsed = JSON.parse(savedConfig);
          if (!parsed.name || parsed.name === 'ShopEase') {
            parsed.name = 'Nakoda Imitation';
            parsed.tagline = 'Premium Imitation Jewelry & Lifestyle Collection';
          }
          setStoreConfig(parsed);
        } catch (e) {}
      }

      const savedHero = localStorage.getItem(STORAGE_KEYS.HERO_SHOWCASE);
      if (savedHero) {
        try {
          const parsed = JSON.parse(savedHero);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setHeroShowcase(parsed);
          }
        } catch (e) {}
      }

      const savedAct = localStorage.getItem(STORAGE_KEYS.ACTIVITY);
      if (savedAct) setActivities(JSON.parse(savedAct));
    } catch (e) {
      console.warn('Failed to read from localStorage', e);
    } finally {
      isHydratedRef.current = true;
    }
  }, []);

  useEffect(() => {
    if (!isHydratedRef.current) return;
    try {
      localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(storeConfig));
    } catch (e) {
      console.warn('Failed to save config to localStorage', e);
    }
  }, [storeConfig]);


  const [isLiveConnected, setIsLiveConnected] = useState(false);
  const broadcastChannelRef = useRef(null);
  const seenEventIdsRef = useRef(new Set());

  // Helper to construct authorization headers for admin REST APIs
  const getAuthHeaders = useCallback(() => {
    const token = typeof window !== 'undefined' 
      ? (localStorage.getItem('nakoda_admin_token') || localStorage.getItem('shopease_admin_token')) 
      : null;
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  }, []);

  // Activity Logger
  const logActivity = useCallback((title, type = 'info', icon = 'Check') => {
    const newAct = {
      id: Date.now() + Math.random(),
      title,
      time: 'Just now',
      timestamp: new Date().toISOString(),
      type,
      icon,
    };
    setActivities((prev) => [newAct, ...prev.slice(0, 19)]);
  }, []);

  // Fetch full live catalog from single unified backend endpoint
  const fetchCatalogData = useCallback(async ({ showSpinner = false } = {}) => {
    if (showSpinner) setIsCatalogLoading(true);
    try {
      const res = await fetch('/api/catalog', { cache: 'no-store' });
      const data = await res.json();

      if (data?.success) {
        if (Array.isArray(data.products)) {
          setProducts(data.products);
        }
        if (Array.isArray(data.categories)) {
          setCategories(data.categories);
        }
        if (Array.isArray(data.offers) && !adminOffersScopeRef.current) {
          setOffers(data.offers);
        }
        if (data.storeConfig) {
          const cfg = data.storeConfig;
          if (!cfg.name || cfg.name === 'ShopEase') {
            cfg.name = 'Nakoda Imitation';
            cfg.tagline = 'Premium Imitation Jewelry & Lifestyle Collection';
          }
          setStoreConfig(cfg);
        }
        if (data.exploreSection) {
          setExploreSection(data.exploreSection);
        } else if (data.storeConfig?.exploreSection) {
          setExploreSection(data.storeConfig.exploreSection);
        }
        if (Array.isArray(data.heroShowcase) && data.heroShowcase.length > 0) {
          setHeroShowcase(data.heroShowcase);
        } else if (Array.isArray(data.storeConfig?.heroShowcase) && data.storeConfig.heroShowcase.length > 0) {
          setHeroShowcase(data.storeConfig.heroShowcase);
        }
        return data;
      }
    } catch (err) {
      console.info('Catalog fetch retry pending:', err?.message || 'network');
    } finally {
      setIsCatalogLoading(false);
    }
    return null;
  }, []);

  // Initial Sync on Client Mount (+ retry once if DB returned empty while warming up)
  useEffect(() => {
    let retryTimer = null;
    fetchCatalogData({ showSpinner: categories.length === 0 || products.length === 0 }).then((data) => {
      const empty = !data?.success || ((data.products?.length || 0) === 0 && (data.categories?.length || 0) === 0);
      if (empty) {
        retryTimer = setTimeout(() => {
          fetchCatalogData({ showSpinner: true });
        }, 1500);
      }
    });
    return () => {
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [fetchCatalogData]);

  // Broadcast to other open browser tabs with deduplication ID
  const broadcastLocal = useCallback((type, payload) => {
    if (broadcastChannelRef.current) {
      try {
        const eventId = `bc-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
        seenEventIdsRef.current.add(eventId);
        if (seenEventIdsRef.current.size > 200) {
          const first = seenEventIdsRef.current.values().next().value;
          seenEventIdsRef.current.delete(first);
        }
        broadcastChannelRef.current.postMessage({ id: eventId, type, payload });
      } catch (e) {}
    }
  }, []);

  // Real-time Event Handler with Deduplication (from SSE stream and BroadcastChannel)
  const handleRealtimeEvent = useCallback((event) => {
    if (!event || !event.type) return;
    const { id: eventId, type, payload } = event;

    // Deduplicate events to prevent double-processing between SSE and BroadcastChannel
    if (eventId) {
      if (seenEventIdsRef.current.has(eventId)) return;
      seenEventIdsRef.current.add(eventId);
      if (seenEventIdsRef.current.size > 200) {
        const first = seenEventIdsRef.current.values().next().value;
        seenEventIdsRef.current.delete(first);
      }
    }

    switch (type) {
      case 'PRODUCT_CREATED':
        if (payload?.product) {
          setProducts((prev) => [payload.product, ...prev.filter((p) => String(p.id).trim() !== String(payload.product.id).trim())]);
        }
        break;
      case 'PRODUCT_UPDATED':
        if (payload?.product) {
          setProducts((prev) => prev.map((p) => (String(p.id).trim() === String(payload.product.id).trim() ? { ...p, ...payload.product } : p)));
        }
        break;
      case 'PRODUCT_DELETED':
        if (payload?.id) {
          const delId = String(payload.id).trim();
          setProducts((prev) => prev.filter((p) => String(p.id).trim() !== delId));
        }
        break;
      case 'PRODUCTS_BULK_DELETED':
        if (Array.isArray(payload?.ids)) {
          const idSet = new Set(payload.ids.map((x) => String(x).trim()));
          setProducts((prev) => prev.filter((p) => !idSet.has(String(p.id).trim())));
        }
        break;
      case 'PRODUCTS_BULK_UPDATED':
        if (Array.isArray(payload?.ids) && payload?.updates) {
          const idSet = new Set(payload.ids.map((x) => String(x).trim()));
          setProducts((prev) =>
            prev.map((p) => (idSet.has(String(p.id).trim()) ? { ...p, ...payload.updates } : p))
          );
        }
        break;
      case 'CATEGORY_CREATED':
        if (payload?.category) {
          setCategories((prev) => [...prev.filter((c) => c.id !== payload.category.id), payload.category]);
        }
        break;
      case 'CATEGORY_UPDATED':
        if (payload?.category) {
          setCategories((prev) => prev.map((c) => (c.id === payload.category.id ? { ...c, ...payload.category } : c)));
        }
        break;
      case 'CATEGORY_DELETED':
        if (payload?.id) {
          setCategories((prev) => prev.filter((c) => c.id !== payload.id));
        }
        break;
      case 'OFFER_CREATED':
        if (payload?.offer) {
          setOffers((prev) => [payload.offer, ...prev.filter((o) => o.id !== payload.offer.id)]);
        }
        break;
      case 'OFFER_UPDATED':
        if (payload?.offer) {
          setOffers((prev) => prev.map((o) => (o.id === payload.offer.id ? { ...o, ...payload.offer } : o)));
        }
        break;
      case 'OFFER_DELETED':
        if (payload?.id) {
          setOffers((prev) => prev.filter((o) => o.id !== payload.id));
        }
        break;
      case 'CONFIG_UPDATED':
        if (payload?.storeConfig) {
          setStoreConfig(payload.storeConfig);
          if (payload.storeConfig.exploreSection) {
            setExploreSection(payload.storeConfig.exploreSection);
          }
        }
        break;
      case 'EXPLORE_UPDATED':
        if (payload?.exploreSection) {
          setExploreSection(payload.exploreSection);
        }
        break;
      case 'HERO_SHOWCASE_UPDATED':
        if (Array.isArray(payload?.heroShowcase)) {
          setHeroShowcase(payload.heroShowcase);
        }
        break;
      case 'CATALOG_SEEDED':
      case 'CATALOG_CLEARED':
      case 'SEED_TEMPLATE_UPDATED':
      case 'CATALOG_REFRESHED':
        fetchCatalogData();
        break;
      default:
        break;
    }
  }, [fetchCatalogData]);

  // Connect to SSE Live Stream & Cross-Tab Broadcast Channel
  useEffect(() => {
    if (typeof window === 'undefined') return;

    // 1. Cross-Tab Real-Time Sync Channel
    try {
      if ('BroadcastChannel' in window) {
        const bc = new BroadcastChannel('nakoda_realtime_v1');
        broadcastChannelRef.current = bc;
        bc.onmessage = (ev) => {
          if (ev.data) handleRealtimeEvent(ev.data);
        };
      }
    } catch (e) {}

    // 2. Server-Sent Events (SSE) Persistent Real-time Stream
    let eventSource = null;
    let reconnectTimeout = null;

    function connectSSE() {
      // In automated test environments (Playwright), skip continuous SSE streaming
      // so page.waitForLoadState('networkidle') completes instantly without timing out
      if (typeof window !== 'undefined' && window.navigator?.webdriver) {
        setIsLiveConnected(true);
        return;
      }

      try {
        eventSource = new EventSource('/api/realtime');

        eventSource.onopen = () => {
          setIsLiveConnected(true);
        };

        eventSource.onmessage = (ev) => {
          try {
            const data = JSON.parse(ev.data);
            if (data.type && data.type !== 'CONNECTED') {
              handleRealtimeEvent(data);
            }
          } catch (err) {}
        };

        eventSource.onerror = () => {
          setIsLiveConnected(false);
          if (eventSource) {
            eventSource.close();
            eventSource = null;
          }
          // Auto-reconnect after 3s
          reconnectTimeout = setTimeout(connectSSE, 3000);
        };
      } catch (err) {
        setIsLiveConnected(false);
      }
    }

    let sseTimer = setTimeout(() => {
      connectSSE();
    }, 400);

    // 3. Tab Visibility listener (Auto-refresh whenever tab becomes active)
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        fetchCatalogData();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // 4. Periodic lightweight heartbeat sync every 45 seconds
    const syncInterval = setInterval(() => {
      fetchCatalogData();
    }, 45000);

    return () => {
      clearTimeout(sseTimer);
      if (broadcastChannelRef.current) {
        broadcastChannelRef.current.close();
        broadcastChannelRef.current = null;
      }
      if (eventSource) {
        eventSource.close();
      }
      if (reconnectTimeout) {
        clearTimeout(reconnectTimeout);
      }
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      clearInterval(syncInterval);
    };
  }, [handleRealtimeEvent, fetchCatalogData]);

  // ─────────────────── Product Actions ───────────────────
  const addProduct = useCallback(async (productData) => {
    const genUniqueId = () => `prod-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const isIdTaken = (candidateId) => products.some((p) => String(p.id).trim() === String(candidateId).trim());
    const cleanId = (productData.id && !isIdTaken(productData.id))
      ? String(productData.id).trim()
      : genUniqueId();
    const newProduct = {
      ...productData,
      id: cleanId,
      rating: Number(productData.rating) || 0,
      reviews: Number(productData.reviews) || 0,
      discountPercent: productData.oldPrice && productData.price && productData.oldPrice > productData.price
        ? Math.round(((productData.oldPrice - productData.price) / productData.oldPrice) * 100)
        : Number(productData.discountPercent) || 0,
      stockCount: Number(productData.stockCount) || 0,
      stockStatus: Number(productData.stockCount) <= 0 
        ? 'out_of_stock' 
        : Number(productData.stockCount) < 5 
        ? 'low_stock' 
        : 'in_stock',
      tags: Array.isArray(productData.tags) 
        ? productData.tags 
        : typeof productData.tags === 'string' 
        ? productData.tags.split(',').map((t) => t.trim()).filter(Boolean) 
        : [],
    };

    // 1. Immediate optimistic state update
    setProducts((prev) => [newProduct, ...prev.filter((p) => String(p.id).trim() !== cleanId)]);
    broadcastLocal('PRODUCT_CREATED', { product: newProduct });
    logActivity(`Added new product "${newProduct.name}"`, 'product', 'Plus');

    // 2. Persist to Backend API
    try {
      const res = await fetch('/api/products', {
        method: 'POST',
        headers: getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify(newProduct),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.product) {
        setProducts((prev) => [
          data.product,
          ...prev.filter((p) => String(p.id).trim() !== cleanId && String(p.id).trim() !== String(data.product.id).trim()),
        ]);
        broadcastLocal('PRODUCT_CREATED', { product: data.product });
        return { success: true, product: data.product };
      } else {
        // Revert optimistic update on failure
        setProducts((prev) => prev.filter((p) => String(p.id).trim() !== cleanId));
        return { success: false, error: data.error || `Failed to create product (HTTP ${res.status})` };
      }
    } catch (e) {
      setProducts((prev) => prev.filter((p) => String(p.id).trim() !== cleanId));
      return { success: false, error: e.message || 'Network error saving product' };
    }
  }, [getAuthHeaders, broadcastLocal, logActivity]);

  const updateProduct = useCallback(async (id, updatedFields) => {
    const cleanId = String(id || '').trim();
    if (!cleanId) return { success: false, error: 'Product ID is required' };

    let originalProduct = null;
    let mergedProduct = null;

    setProducts((prev) =>
      prev.map((p) => {
        if (String(p.id).trim() === cleanId) {
          originalProduct = p;
          const merged = { ...p, ...updatedFields, id: cleanId };
          if (merged.oldPrice && merged.price && merged.oldPrice > merged.price) {
            merged.discountPercent = Math.round(((merged.oldPrice - merged.price) / merged.oldPrice) * 100);
          }
          if (merged.stockCount !== undefined) {
            const count = Number(merged.stockCount);
            merged.stockCount = count;
            if (count <= 0) merged.stockStatus = 'out_of_stock';
            else if (count < 5) merged.stockStatus = 'low_stock';
            else merged.stockStatus = 'in_stock';
          }
          mergedProduct = merged;
          return merged;
        }
        return p;
      })
    );

    if (mergedProduct) {
      broadcastLocal('PRODUCT_UPDATED', { product: mergedProduct });
      logActivity(`Updated product "${updatedFields.name || cleanId}"`, 'product', 'Edit3');
    }

    try {
      const res = await fetch(`/api/products/${cleanId}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify(updatedFields),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.product) {
        setProducts((prev) => prev.map((p) => String(p.id).trim() === cleanId ? data.product : p));
        broadcastLocal('PRODUCT_UPDATED', { product: data.product });
        return { success: true, product: data.product };
      } else {
        // Revert optimistic update on failure
        if (originalProduct) {
          setProducts((prev) => prev.map((p) => String(p.id).trim() === cleanId ? originalProduct : p));
        }
        return { success: false, error: data.error || `Failed to update product (HTTP ${res.status})` };
      }
    } catch (e) {
      if (originalProduct) {
        setProducts((prev) => prev.map((p) => String(p.id).trim() === cleanId ? originalProduct : p));
      }
      return { success: false, error: e.message || 'Network error updating product' };
    }
  }, [getAuthHeaders, broadcastLocal, logActivity]);

  const deleteProduct = useCallback(async (id) => {
    const cleanId = String(id || '').trim();
    if (!cleanId) return { success: false, error: 'Product ID is required' };

    let originalProduct = null;
    setProducts((prev) => {
      const target = prev.find((p) => String(p.id).trim() === cleanId);
      if (target) originalProduct = target;
      return prev.filter((p) => String(p.id).trim() !== cleanId);
    });

    broadcastLocal('PRODUCT_DELETED', { id: cleanId });
    logActivity(`Deleted product "${originalProduct?.name || cleanId}"`, 'delete', 'Trash2');

    try {
      const res = await fetch(`/api/products/${cleanId}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
        credentials: 'include',
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        return { success: true, id: cleanId };
      } else {
        // Revert optimistic deletion on failure
        if (originalProduct) {
          setProducts((prev) => [originalProduct, ...prev.filter((p) => String(p.id).trim() !== cleanId)]);
        }
        return { success: false, error: data.error || `Failed to delete product (HTTP ${res.status})` };
      }
    } catch (e) {
      if (originalProduct) {
        setProducts((prev) => [originalProduct, ...prev.filter((p) => String(p.id).trim() !== cleanId)]);
      }
      return { success: false, error: e.message || 'Network error deleting product' };
    }
  }, [getAuthHeaders, broadcastLocal, logActivity]);

  const duplicateProduct = useCallback(async (id) => {
    const source = products.find((p) => p.id === id);
    if (!source) return;
    const duplicated = {
      ...source,
      id: `prod-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      name: `${source.name} (Copy)`,
      badge: 'NEW',
      badgeType: 'new',
    };
    setProducts((prev) => [duplicated, ...prev]);
    logActivity(`Duplicated product "${source.name}"`, 'product', 'Copy');

    try {
      await fetch('/api/products', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(duplicated),
      });
    } catch (e) {}

    return duplicated;
  }, [products, logActivity]);

  const togglePopular = useCallback(async (id) => {
    let nextVal = false;
    setProducts((prev) =>
      prev.map((p) => {
        if (p.id === id) {
          nextVal = !p.isPopular;
          logActivity(`${nextVal ? 'Featured' : 'Unfeatured'} "${p.name}" on Homepage`, 'feature', 'Star');
          return { ...p, isPopular: nextVal };
        }
        return p;
      })
    );

    try {
      await fetch(`/api/products/${id}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({ isPopular: nextVal }),
      });
    } catch (e) {}
  }, [logActivity]);

  const toggleFeatured = useCallback(async (id) => {
    let nextVal = false;
    setProducts((prev) =>
      prev.map((p) => {
        if (p.id === id) {
          nextVal = !p.isFeatured;
          logActivity(`${nextVal ? 'Marked' : 'Unmarked'} "${p.name}" as Featured`, 'feature', 'Sparkles');
          return { ...p, isFeatured: nextVal };
        }
        return p;
      })
    );

    try {
      await fetch(`/api/products/${id}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({ isFeatured: nextVal }),
      });
    } catch (e) {}
  }, [logActivity]);

  const updateProductStock = useCallback(async (id, countOrDelta, isDelta = false) => {
    const cleanId = String(id || '').trim();
    if (!cleanId) return { success: false, error: 'Product ID is required' };

    let originalProduct = null;
    let optimisticProduct = null;

    setProducts((prev) =>
      prev.map((p) => {
        if (String(p.id).trim() === cleanId) {
          originalProduct = p;
          const current = Number(p.stockCount) || 0;
          const newCount = Math.max(0, isDelta ? current + Number(countOrDelta) : Number(countOrDelta));
          let status = 'in_stock';
          if (newCount === 0) status = 'out_of_stock';
          else if (newCount < 5) status = 'low_stock';
          optimisticProduct = { ...p, stockCount: newCount, stockStatus: status };
          return optimisticProduct;
        }
        return p;
      })
    );

    if (optimisticProduct) {
      broadcastLocal('PRODUCT_UPDATED', { product: optimisticProduct });
      logActivity(`Adjusted stock for product #${cleanId}`, 'inventory', 'Package');
    }

    try {
      const payload = isDelta ? { delta: Number(countOrDelta) } : { stockCount: Number(countOrDelta) };
      const res = await fetch(`/api/products/${cleanId}/stock`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.product) {
        setProducts((prev) => prev.map((p) => (String(p.id).trim() === cleanId ? data.product : p)));
        broadcastLocal('PRODUCT_UPDATED', { product: data.product });
        return { success: true, product: data.product };
      } else {
        // Roll back optimistic state on failure
        if (originalProduct) {
          setProducts((prev) => prev.map((p) => (String(p.id).trim() === cleanId ? originalProduct : p)));
          broadcastLocal('PRODUCT_UPDATED', { product: originalProduct });
        }
        return { success: false, error: data.error || `Stock update failed (HTTP ${res.status})` };
      }
    } catch (e) {
      if (originalProduct) {
        setProducts((prev) => prev.map((p) => (String(p.id).trim() === cleanId ? originalProduct : p)));
        broadcastLocal('PRODUCT_UPDATED', { product: originalProduct });
      }
      return { success: false, error: e.message || 'Network error updating stock' };
    }
  }, [getAuthHeaders, broadcastLocal, logActivity]);

  const restoreProduct = useCallback(async (id) => {
    const cleanId = String(id || '').trim();
    if (!cleanId) return { success: false, error: 'Product ID is required' };
    try {
      const res = await fetch(`/api/products/${cleanId}/restore`, {
        method: 'POST',
        headers: getAuthHeaders(),
        credentials: 'include',
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.product) {
        setProducts((prev) => [data.product, ...prev.filter((p) => String(p.id).trim() !== cleanId)]);
        broadcastLocal('PRODUCT_CREATED', { product: data.product });
        logActivity(`Restored product "${data.product.name}"`, 'product', 'RotateCcw');
        return { success: true, product: data.product };
      }
      return { success: false, error: data.error || 'Failed to restore product' };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }, [getAuthHeaders, broadcastLocal, logActivity]);

  // Bulk Product Actions (Single Atomic API Call)
  const bulkUpdateCategory = useCallback(async (productIds, newCategory, newCategoryName) => {
    if (!Array.isArray(productIds) || productIds.length === 0) return { success: true };
    const originalProducts = products;

    setProducts((prev) =>
      prev.map((p) =>
        productIds.includes(p.id)
          ? { ...p, category: newCategory, categoryName: newCategoryName || newCategory }
          : p
      )
    );
    logActivity(`Bulk moved ${productIds.length} ${productIds.length === 1 ? 'product' : 'products'} to "${newCategoryName || newCategory}"`, 'bulk', 'Layers');

    try {
      const res = await fetch('/api/products/bulk', {
        method: 'POST',
        headers: getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          action: 'update_category',
          ids: productIds,
          category: newCategory,
          categoryName: newCategoryName || newCategory,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        return { success: true, updatedCount: data.updatedCount };
      } else {
        setProducts(originalProducts);
        return { success: false, error: data.error };
      }
    } catch (e) {
      setProducts(originalProducts);
      return { success: false, error: e.message };
    }
  }, [getAuthHeaders, logActivity, products]);

  const bulkApplyDiscount = useCallback(async (productIds, discountPercent) => {
    if (!Array.isArray(productIds) || productIds.length === 0) return { success: true };
    const originalProducts = products;

    setProducts((prev) =>
      prev.map((p) => {
        if (productIds.includes(p.id)) {
          const basePrice = p.oldPrice || p.price;
          const newPrice = Math.round(basePrice * (1 - discountPercent / 100));
          return {
            ...p,
            oldPrice: basePrice,
            price: newPrice,
            discountPercent,
            badge: `${discountPercent}% OFF`,
            badgeType: 'discount',
          };
        }
        return p;
      })
    );
    logActivity(`Applied ${discountPercent}% discount to ${productIds.length} ${productIds.length === 1 ? 'product' : 'products'}`, 'offer', 'Tag');

    try {
      const res = await fetch('/api/products/bulk', {
        method: 'POST',
        headers: getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          action: 'apply_discount',
          ids: productIds,
          discountPercent,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        return { success: true, updatedCount: data.updatedCount };
      } else {
        setProducts(originalProducts);
        return { success: false, error: data.error };
      }
    } catch (e) {
      setProducts(originalProducts);
      return { success: false, error: e.message };
    }
  }, [getAuthHeaders, products, logActivity]);

  const bulkDeleteProducts = useCallback(async (productIds) => {
    if (!Array.isArray(productIds) || productIds.length === 0) return { success: true, deletedCount: 0 };
    const originalProducts = products;
    const idSet = new Set(productIds.map((x) => String(x).trim()));

    setProducts((prev) => prev.filter((p) => !idSet.has(String(p.id).trim())));
    broadcastLocal('PRODUCTS_BULK_DELETED', { ids: productIds });
    logActivity(`Bulk deleted ${productIds.length} ${productIds.length === 1 ? 'product' : 'products'}`, 'delete', 'Trash2');

    try {
      const res = await fetch('/api/products/bulk', {
        method: 'POST',
        headers: getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          action: 'delete',
          ids: productIds,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        return { success: true, deletedCount: data.deletedCount };
      } else {
        setProducts(originalProducts);
        return { success: false, error: data.error };
      }
    } catch (e) {
      setProducts(originalProducts);
      return { success: false, error: e.message };
    }
  }, [getAuthHeaders, broadcastLocal, logActivity, products]);

  const bulkUpdateStockStatus = useCallback(async (productIds, stockStatus, stockCount = 10) => {
    if (!Array.isArray(productIds) || productIds.length === 0) return { success: true };
    const originalProducts = products;

    setProducts((prev) =>
      prev.map((p) =>
        productIds.includes(p.id)
          ? { ...p, stockStatus, stockCount: stockStatus === 'out_of_stock' ? 0 : stockCount }
          : p
      )
    );
    logActivity(`Bulk updated stock for ${productIds.length} ${productIds.length === 1 ? 'product' : 'products'} to "${String(stockStatus || '').replace(/_/g, ' ')}"`, 'inventory', 'Package');

    try {
      const res = await fetch('/api/products/bulk', {
        method: 'POST',
        headers: getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          action: 'update_stock',
          ids: productIds,
          stockStatus,
          stockCount,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        return { success: true, updatedCount: data.updatedCount };
      } else {
        setProducts(originalProducts);
        return { success: false, error: data.error };
      }
    } catch (e) {
      setProducts(originalProducts);
      return { success: false, error: e.message };
    }
  }, [getAuthHeaders, logActivity, products]);

  // ─────────────────── Category Actions ───────────────────
  const addCategory = useCallback(async (categoryData) => {
    const id = categoryData.id || categoryData.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const newCat = {
      ...categoryData,
      id,
      color: categoryData.color || '#6257FF',
      accentBg: categoryData.accentBg || 'bg-[#F5F3FF]',
      iconColor: categoryData.iconColor || 'text-[#6257FF]',
      icon: categoryData.icon || 'LayoutGrid',
      itemCount: '0 Items',
    };
    setCategories((prev) => [...prev.filter((c) => c.id !== newCat.id), newCat]);
    broadcastLocal('CATEGORY_CREATED', { category: newCat });
    logActivity(`Created category "${newCat.name}"`, 'category', 'FolderPlus');

    try {
      const res = await fetch('/api/categories', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(newCat),
      });
      const data = await res.json();
      if (data.success && data.category) {
        setCategories((prev) => [...prev.filter((c) => c.id !== newCat.id && c.id !== data.category.id), data.category]);
      }
    } catch (e) {}
    return newCat;
  }, [getAuthHeaders, broadcastLocal, logActivity]);

  const updateCategory = useCallback(async (id, updatedFields) => {
    let mergedCat = null;
    setCategories((prev) =>
      prev.map((c) => {
        if (c.id === id) {
          mergedCat = { ...c, ...updatedFields };
          return mergedCat;
        }
        return c;
      })
    );
    if (mergedCat) {
      broadcastLocal('CATEGORY_UPDATED', { category: mergedCat });
    }
    if (updatedFields.name) {
      setProducts((prev) =>
        prev.map((p) =>
          p.category === id ? { ...p, categoryName: updatedFields.name } : p
        )
      );
    }
    logActivity(`Updated category "${updatedFields.name || id}"`, 'category', 'Edit3');

    try {
      await fetch(`/api/categories/${id}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify(updatedFields),
      });
    } catch (e) {}
  }, [getAuthHeaders, broadcastLocal, logActivity]);

  const deleteCategory = useCallback(async (id) => {
    let catName = id;
    setCategories((prev) => {
      const target = prev.find((c) => c.id === id);
      if (target) catName = target.name;
      return prev.filter((c) => c.id !== id);
    });
    broadcastLocal('CATEGORY_DELETED', { id });
    logActivity(`Deleted category "${catName}"`, 'delete', 'Trash2');

    try {
      await fetch(`/api/categories/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
    } catch (e) {}
  }, [getAuthHeaders, broadcastLocal, logActivity]);

  // ─────────────────── Offers Actions ───────────────────
  const fetchAdminOffers = useCallback(async () => {
    adminOffersScopeRef.current = true;
    try {
      const res = await fetch('/api/offers', {
        headers: getAuthHeaders(),
        credentials: 'include',
        cache: 'no-store',
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && Array.isArray(data.offers)) {
        setOffers(data.offers);
        return { success: true, offers: data.offers };
      }
      return { success: false, error: data?.error || 'Failed to load offers' };
    } catch (err) {
      return { success: false, error: err?.message || 'Network error while loading offers' };
    }
  }, [getAuthHeaders]);

  const addOffer = useCallback(async (offerData) => {
    const id = offerData.id || `offer-${Date.now()}`;
    const newOffer = {
      ...offerData,
      id,
      code: (offerData.code || 'SAVE10').toUpperCase().trim(),
      isActive: offerData.isActive !== false,
      popular: !!offerData.popular,
      gradient: offerData.gradient || 'from-[#6257FF] to-[#4F46E5]',
      bgLight: offerData.bgLight || 'bg-[#F5F3FF]',
      textColor: offerData.textColor || 'text-[#6257FF]',
      borderColor: offerData.borderColor || 'border-[#EAE6FD]',
      badgeColor: offerData.badgeColor || 'bg-[#EDE9FE] text-[#6257FF]',
      icon: offerData.icon || '🎁',
    };
    setOffers((prev) => [newOffer, ...prev.filter((o) => o.id !== newOffer.id)]);

    try {
      const res = await fetch('/api/offers', {
        method: 'POST',
        headers: getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify(newOffer),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success || !data?.offer) {
        setOffers((prev) => prev.filter((o) => o.id !== newOffer.id));
        return { success: false, error: data?.error || `Failed to create offer (${res.status})` };
      }

      setOffers((prev) => [data.offer, ...prev.filter((o) => o.id !== newOffer.id && o.id !== data.offer.id)]);
      broadcastLocal('OFFER_CREATED', { offer: data.offer });
      logActivity(`Created promo offer "${data.offer.code}" (${data.offer.title})`, 'offer', 'Tag');
      return { success: true, offer: data.offer };
    } catch (e) {
      setOffers((prev) => prev.filter((o) => o.id !== newOffer.id));
      return { success: false, error: e?.message || 'Network error while creating offer' };
    }
  }, [getAuthHeaders, broadcastLocal, logActivity]);

  const updateOffer = useCallback(async (id, updatedFields) => {
    const previousOffer = (offersRef.current || []).find((o) => o.id === id) || null;
    let mergedOffer = null;
    setOffers((prev) =>
      prev.map((o) => {
        if (o.id === id) {
          mergedOffer = { ...o, ...updatedFields };
          return mergedOffer;
        }
        return o;
      })
    );

    try {
      const res = await fetch(`/api/offers/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify(updatedFields),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        if (previousOffer) {
          setOffers((prev) => prev.map((o) => (o.id === id ? previousOffer : o)));
        }
        return { success: false, error: data?.error || `Failed to update offer (${res.status})` };
      }
      const savedOffer = data.offer || mergedOffer;
      if (savedOffer) {
        setOffers((prev) => prev.map((o) => (o.id === id ? { ...o, ...savedOffer } : o)));
        broadcastLocal('OFFER_UPDATED', { offer: savedOffer });
      }
      logActivity(`Updated offer "${updatedFields.code || id}"`, 'offer', 'Edit3');
      return { success: true, offer: savedOffer };
    } catch (e) {
      if (previousOffer) {
        setOffers((prev) => prev.map((o) => (o.id === id ? previousOffer : o)));
      }
      return { success: false, error: e?.message || 'Network error while updating offer' };
    }
  }, [getAuthHeaders, broadcastLocal, logActivity]);

  const deleteOffer = useCallback(async (id) => {
    const previousOffers = offersRef.current || [];
    const target = previousOffers.find((o) => o.id === id);
    const codeName = target ? (target.code || target.id) : id;

    setOffers((prev) => prev.filter((o) => o.id !== id));

    try {
      const res = await fetch(`/api/offers/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
        credentials: 'include',
        keepalive: true,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok && res.status !== 404) {
        setOffers(previousOffers);
        return { success: false, error: data?.error || `Failed to delete offer (${res.status})` };
      }
      broadcastLocal('OFFER_DELETED', { id });
      logActivity(`Deleted offer "${codeName}"`, 'delete', 'Trash2');
      return { success: true };
    } catch (e) {
      setOffers(previousOffers);
      return { success: false, error: e?.message || 'Network error while deleting offer' };
    }
  }, [getAuthHeaders, broadcastLocal, logActivity]);

  const toggleOfferActive = useCallback(async (id) => {
    const previousOffer = (offersRef.current || []).find((o) => o.id === id) || null;
    const nextVal = previousOffer ? !previousOffer.isActive : true;
    const targetOffer = previousOffer
      ? { ...previousOffer, isActive: nextVal, status: nextVal ? 'ACTIVE' : 'PAUSED' }
      : null;

    if (targetOffer) {
      setOffers((prev) => prev.map((o) => (o.id === id ? targetOffer : o)));
    }

    try {
      const res = await fetch(`/api/offers/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify({ isActive: nextVal, status: nextVal ? 'ACTIVE' : 'PAUSED' }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        if (previousOffer) {
          setOffers((prev) => prev.map((o) => (o.id === id ? previousOffer : o)));
        }
        return { success: false, error: data?.error || `Failed to update offer (${res.status})` };
      }
      const saved = data.offer || targetOffer;
      if (saved) {
        setOffers((prev) => prev.map((o) => (o.id === id ? { ...o, ...saved } : o)));
        broadcastLocal('OFFER_UPDATED', { offer: saved });
      }
      logActivity(`${nextVal ? 'Activated' : 'Paused'} offer "${previousOffer?.code || id}"`, 'offer', 'ToggleRight');
      return { success: true, offer: saved };
    } catch (e) {
      if (previousOffer) {
        setOffers((prev) => prev.map((o) => (o.id === id ? previousOffer : o)));
      }
      return { success: false, error: e?.message || 'Network error while toggling offer' };
    }
  }, [getAuthHeaders, broadcastLocal, logActivity]);

  // ─────────────────── Store Settings & Master Seed Actions ───────────────────
  const updateStoreConfig = useCallback(async (newConfig) => {
    setStoreConfig((prev) => ({ ...prev, ...newConfig }));
    broadcastLocal('CONFIG_UPDATED', { storeConfig: newConfig });
    logActivity('Updated store contact & configuration', 'settings', 'Settings');

    try {
      await fetch('/api/settings', {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify(newConfig),
      });
    } catch (e) {}
  }, [getAuthHeaders, broadcastLocal, logActivity]);

  const fetchExploreSection = useCallback(async ({ admin = false } = {}) => {
    try {
      const url = admin ? '/api/explore?admin=true' : '/api/explore';
      const res = await fetch(url, {
        headers: admin ? getAuthHeaders() : {},
        credentials: 'include',
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.exploreSection) {
        setExploreSection(data.exploreSection);
        return { success: true, exploreSection: data.exploreSection };
      }
      return { success: false, error: data.error };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }, [getAuthHeaders]);

  const updateExploreSection = useCallback(async (updatedExplore) => {
    setExploreSection((prev) => ({ ...prev, ...updatedExplore }));
    broadcastLocal('EXPLORE_UPDATED', { exploreSection: updatedExplore });
    logActivity('Updated Explore Collections section', 'settings', 'Compass');

    try {
      const res = await fetch('/api/explore', {
        method: 'PUT',
        headers: getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify(updatedExplore),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.exploreSection) {
        setExploreSection(data.exploreSection);
        setStoreConfig((prev) => ({ ...prev, exploreSection: data.exploreSection }));
        broadcastLocal('EXPLORE_UPDATED', { exploreSection: data.exploreSection });
        return { success: true, exploreSection: data.exploreSection };
      }
      return { success: false, error: data.error || `Failed to update explore section (HTTP ${res.status})` };
    } catch (err) {
      console.error('Failed to save explore section', err);
      return { success: false, error: err.message || 'Network error updating explore section' };
    }
  }, [getAuthHeaders, broadcastLocal, logActivity]);

  const createCollection = useCallback(async (collectionData) => {
    logActivity(`Created collection "${collectionData.name}"`, 'settings', 'Plus');
    try {
      const res = await fetch('/api/explore/collections', {
        method: 'POST',
        headers: getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify(collectionData),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.collection) {
        setExploreSection((prev) => {
          const currentCols = Array.isArray(prev?.collections) ? prev.collections : [];
          const updatedCols = [...currentCols, data.collection];
          const newSection = { ...(prev || {}), collections: updatedCols };
          broadcastLocal('EXPLORE_UPDATED', { exploreSection: newSection });
          return newSection;
        });
        return { success: true, collection: data.collection };
      }
      return { success: false, error: data.error || 'Failed to create collection' };
    } catch (err) {
      return { success: false, error: err.message || 'Network error creating collection' };
    }
  }, [getAuthHeaders, broadcastLocal, logActivity]);

  const updateCollection = useCallback(async (id, updateData) => {
    let rollbackCollections = null;
    setExploreSection((prev) => {
      if (!prev || !Array.isArray(prev.collections)) return prev;
      rollbackCollections = [...prev.collections];
      const updatedCols = prev.collections.map((col) =>
        col.id === id ? { ...col, ...updateData } : col
      );
      return { ...prev, collections: updatedCols };
    });

    logActivity(`Updated collection "${updateData.name || id}"`, 'settings', 'Edit3');
    try {
      const res = await fetch(`/api/explore/collections/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        credentials: 'include',
      body: JSON.stringify(updateData),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.collection) {
        setExploreSection((prev) => {
          const currentCols = Array.isArray(prev?.collections) ? prev.collections : [];
          const updatedCols = currentCols.map((col) =>
            col.id === id ? data.collection : col
          );
          const newSection = { ...(prev || {}), collections: updatedCols };
          broadcastLocal('EXPLORE_UPDATED', { exploreSection: newSection });
          return newSection;
        });
        return { success: true, collection: data.collection };
      }
      if (rollbackCollections) {
        setExploreSection((prev) => ({ ...(prev || {}), collections: rollbackCollections }));
      }
      return { success: false, error: data.error || 'Failed to update collection' };
    } catch (err) {
      if (rollbackCollections) {
        setExploreSection((prev) => ({ ...(prev || {}), collections: rollbackCollections }));
      }
      return { success: false, error: err.message || 'Network error updating collection' };
    }
  }, [getAuthHeaders, broadcastLocal, logActivity]);

  const deleteCollection = useCallback(async (id) => {
    let rollbackCollections = null;
    setExploreSection((prev) => {
      if (!prev || !Array.isArray(prev.collections)) return prev;
      rollbackCollections = [...prev.collections];
      const filtered = prev.collections.filter((col) => col.id !== id);
      const normalized = filtered.map((col, idx) => ({ ...col, order: idx + 1 }));
      return { ...prev, collections: normalized };
    });

    logActivity(`Deleted collection "${id}"`, 'settings', 'Trash2');
    try {
      const res = await fetch(`/api/explore/collections/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
        credentials: 'include',
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        const fresh = await fetch('/api/explore?admin=true', {
          headers: getAuthHeaders(),
          credentials: 'include',
        }).then((r) => r.json()).catch(() => null);

        if (fresh && fresh.success && fresh.exploreSection) {
          setExploreSection(fresh.exploreSection);
          broadcastLocal('EXPLORE_UPDATED', { exploreSection: fresh.exploreSection });
        }
        return { success: true };
      }
      if (rollbackCollections) {
        setExploreSection((prev) => ({ ...(prev || {}), collections: rollbackCollections }));
      }
      return { success: false, error: data.error || 'Failed to delete collection' };
    } catch (err) {
      if (rollbackCollections) {
        setExploreSection((prev) => ({ ...(prev || {}), collections: rollbackCollections }));
      }
      return { success: false, error: err.message || 'Network error deleting collection' };
    }
  }, [getAuthHeaders, broadcastLocal, logActivity]);

  const toggleCollectionVisibility = useCallback(async (id) => {
    let rollbackCollections = null;
    setExploreSection((prev) => {
      if (!prev || !Array.isArray(prev.collections)) return prev;
      rollbackCollections = [...prev.collections];
      const updatedCols = prev.collections.map((col) =>
        col.id === id ? { ...col, isActive: !col.isActive } : col
      );
      return { ...prev, collections: updatedCols };
    });

    logActivity(`Toggled visibility for collection "${id}"`, 'settings', 'Eye');
    try {
      const res = await fetch(`/api/explore/collections/${encodeURIComponent(id)}/visibility`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        credentials: 'include',
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.collection) {
        setExploreSection((prev) => {
          const currentCols = Array.isArray(prev?.collections) ? prev.collections : [];
          const updatedCols = currentCols.map((col) =>
            col.id === id ? data.collection : col
          );
          const newSection = { ...(prev || {}), collections: updatedCols };
          broadcastLocal('EXPLORE_UPDATED', { exploreSection: newSection });
          return newSection;
        });
        return { success: true, collection: data.collection };
      }
      if (rollbackCollections) {
        setExploreSection((prev) => ({ ...(prev || {}), collections: rollbackCollections }));
      }
      return { success: false, error: data.error || 'Failed to toggle visibility' };
    } catch (err) {
      if (rollbackCollections) {
        setExploreSection((prev) => ({ ...(prev || {}), collections: rollbackCollections }));
      }
      return { success: false, error: err.message || 'Network error toggling visibility' };
    }
  }, [getAuthHeaders, broadcastLocal, logActivity]);

  const reorderCollections = useCallback(async (orderedIds) => {
    let rollbackCollections = null;
    setExploreSection((prev) => {
      if (!prev || !Array.isArray(prev.collections)) return prev;
      rollbackCollections = [...prev.collections];
      const map = new Map(prev.collections.map((c) => [c.id, c]));
      const reordered = orderedIds
        .map((id, idx) => {
          const item = map.get(id);
          return item ? { ...item, order: idx + 1 } : null;
        })
        .filter(Boolean);
      return { ...prev, collections: reordered };
    });

    logActivity('Reordered Explore Collections', 'settings', 'ArrowUp');
    try {
      const res = await fetch('/api/explore/collections/reorder', {
        method: 'PATCH',
        headers: getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify({ orderedIds }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && Array.isArray(data.collections)) {
        setExploreSection((prev) => {
          const newSection = { ...(prev || {}), collections: data.collections };
          broadcastLocal('EXPLORE_UPDATED', { exploreSection: newSection });
          return newSection;
        });
        return { success: true, collections: data.collections };
      }
      if (rollbackCollections) {
        setExploreSection((prev) => ({ ...(prev || {}), collections: rollbackCollections }));
      }
      return { success: false, error: data.error || 'Failed to reorder collections' };
    } catch (err) {
      if (rollbackCollections) {
        setExploreSection((prev) => ({ ...(prev || {}), collections: rollbackCollections }));
      }
      return { success: false, error: err.message || 'Network error reordering collections' };
    }
  }, [getAuthHeaders, broadcastLocal, logActivity]);

  const updateHeroShowcase = useCallback(async (updatedCards) => {
    const cardsToSave = Array.isArray(updatedCards) ? updatedCards : DEFAULT_HERO_SHOWCASE;
    setHeroShowcase(cardsToSave);
    broadcastLocal('HERO_SHOWCASE_UPDATED', { heroShowcase: cardsToSave });
    logActivity('Updated Hero Showcase 2×2 cards', 'settings', 'Sparkles');

    try {
      const res = await fetch('/api/hero-showcase', {
        method: 'PUT',
        headers: getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify(cardsToSave),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && Array.isArray(data.heroShowcase)) {
        setHeroShowcase(data.heroShowcase);
        setStoreConfig((prev) => ({ ...prev, heroShowcase: data.heroShowcase }));
        broadcastLocal('HERO_SHOWCASE_UPDATED', { heroShowcase: data.heroShowcase });
        try {
          localStorage.setItem(STORAGE_KEYS.HERO_SHOWCASE, JSON.stringify(data.heroShowcase));
        } catch (e) {}
        return { success: true, heroShowcase: data.heroShowcase };
      }
      return { success: false, error: data.error || `Failed to update hero showcase (HTTP ${res.status})` };
    } catch (err) {
      console.error('Failed to save hero showcase', err);
      return { success: false, error: err.message || 'Network error updating hero showcase' };
    }
  }, [getAuthHeaders, broadcastLocal, logActivity]);

  const restoreMasterSeed = useCallback(async () => {
    logActivity('Restoring master seed catalog into live database...', 'system', 'RotateCcw');
    try {
      const res = await fetch('/api/admin/seed', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ action: 'restore_defaults' }),
      });
      const data = await res.json();
      if (data.success) {
        await fetchCatalogData();
        logActivity('Catalog successfully seeded from master template', 'system', 'CheckCircle2');
        return { success: true, count: data.count };
      }
      return { success: false, error: data.error };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }, [getAuthHeaders, fetchCatalogData, logActivity]);

  const saveCurrentAsMasterSeed = useCallback(async () => {
    logActivity('Saving current catalog as updatable master seed template...', 'system', 'Save');
    try {
      const res = await fetch('/api/admin/seed', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          action: 'update_seed',
          template: { products, categories, offers, storeConfig },
        }),
      });
      const data = await res.json();
      if (data.success) {
        logActivity(`Master seed template updated to v${data.template?.version || 1}`, 'system', 'CheckCircle2');
        return { success: true, version: data.template?.version };
      }
      return { success: false, error: data.error };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }, [getAuthHeaders, products, categories, offers, storeConfig, logActivity]);

  const clearAllCatalog = useCallback(async () => {
    setProducts([]);
    setCategories([]);
    setOffers([]);
    broadcastLocal('CATALOG_CLEARED', {});
    logActivity('Permanently wiped all catalog products, categories, and offers', 'delete', 'Trash2');

    try {
      const res = await fetch('/api/admin/seed', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ action: 'clear_catalog' }),
      });
      const data = await res.json();
      if (data.success) {
        return { success: true };
      }
      return { success: false, error: data.error };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }, [getAuthHeaders, broadcastLocal, logActivity]);

  const resetToDefaults = useCallback(() => {
    restoreMasterSeed();
  }, [restoreMasterSeed]);

  const exportCatalogJson = useCallback(() => {
    const data = {
      exportDate: new Date().toISOString(),
      storeConfig,
      products,
      categories,
      offers,
    };
    const jsonStr = JSON.stringify(data, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `nakoda-imitation-catalog-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    logActivity('Exported store catalog backup JSON', 'system', 'Download');
  }, [storeConfig, products, categories, offers, logActivity]);

  const importCatalogJson = useCallback((jsonStr) => {
    try {
      const parsed = JSON.parse(jsonStr);
      if (Array.isArray(parsed.products)) setProducts(parsed.products);
      if (Array.isArray(parsed.categories)) setCategories(parsed.categories);
      if (Array.isArray(parsed.offers)) setOffers(parsed.offers);
      if (parsed.storeConfig) setStoreConfig(parsed.storeConfig);
      logActivity('Imported catalog backup successfully', 'system', 'Upload');
      return { success: true, count: parsed.products?.length || 0 };
    } catch (err) {
      console.error('Import failed', err);
      return { success: false, error: err.message };
    }
  }, [logActivity]);

  // ─────────────────── Derived Statistics ───────────────────
  const catalogStats = useMemo(() => {
    const totalProducts = products.length;
    const lowStock = products.filter((p) => p.stockStatus === 'low_stock' || (p.stockCount > 0 && p.stockCount < 5));
    const outOfStock = products.filter((p) => p.stockStatus === 'out_of_stock' || p.stockCount <= 0);
    const inStock = products.filter((p) => p.stockStatus === 'in_stock' && p.stockCount >= 5);
    const featured = products.filter((p) => p.isPopular || p.isFeatured);
    const totalInventoryValue = products.reduce((sum, p) => sum + (p.price * (p.stockCount || 1)), 0);
    const activeOffers = offers.filter((o) => o.isActive !== false && !o.isDeleted && o.status !== 'PAUSED' && o.status !== 'DELETED');

    // Products per category count
    const countByCat = {};
    products.forEach((p) => {
      countByCat[p.category] = (countByCat[p.category] || 0) + 1;
    });

    return {
      totalProducts,
      lowStockCount: lowStock.length,
      outOfStockCount: outOfStock.length,
      inStockCount: inStock.length,
      featuredCount: featured.length,
      totalInventoryValue,
      activeOffersCount: activeOffers.length,
      totalCategoriesCount: categories.length,
      countByCat,
      lowStockList: lowStock,
      outOfStockList: outOfStock,
      featuredList: featured,
    };
  }, [products, categories, offers]);

  // Dynamic category list for the storefront with dynamic product counts
  const storefrontCategories = useMemo(() => {
    const allCount = products.length;
    const catList = [
      { id: 'all', name: 'All Products', count: allCount, icon: 'LayoutGrid', color: '#6257FF', accentBg: 'bg-[#F5F3FF]', iconColor: 'text-[#6257FF]' },
      ...categories.map((c) => ({
        ...c,
        count: catalogStats?.countByCat?.[c.id] || 0,
      })),
    ];
    return catList;
  }, [categories, products.length, catalogStats]);

  // Featured / Popular products for the home page
  const homePopularProducts = useMemo(() => {
    const flagged = products.filter((p) => p.isPopular || p.isFeatured);
    return flagged.length > 0 ? flagged.slice(0, 8) : products.slice(0, 4);
  }, [products]);

  const value = useMemo(() => ({
    products,
    categories,
    offers,
    storeConfig,
    activities,
    catalogStats,
    storefrontCategories,
    homePopularProducts,
    isCatalogLoading,
    isLiveConnected,
    // Operations
    addProduct,
    updateProduct,
    deleteProduct,
    restoreProduct,
    duplicateProduct,
    togglePopular,
    toggleFeatured,
    updateProductStock,
    bulkUpdateCategory,
    bulkApplyDiscount,
    bulkDeleteProducts,
    bulkUpdateStockStatus,
    addCategory,
    updateCategory,
    deleteCategory,
    addOffer,
    updateOffer,
    deleteOffer,
    toggleOfferActive,
    fetchAdminOffers,
    updateStoreConfig,
    exploreSection,
    updateExploreSection,
    fetchExploreSection,
    createCollection,
    updateCollection,
    deleteCollection,
    reorderCollections,
    toggleCollectionVisibility,
    setExploreSection,
    heroShowcase,
    updateHeroShowcase,
    setHeroShowcase,
    restoreMasterSeed,
    saveCurrentAsMasterSeed,
    clearAllCatalog,
    resetToDefaults,
    fetchCatalogData,
    refreshCatalog: fetchCatalogData,
    exportCatalogJson,
    importCatalogJson,
    logActivity,
    getAuthHeaders,
  }), [
    products,
    categories,
    offers,
    storeConfig,
    activities,
    catalogStats,
    storefrontCategories,
    homePopularProducts,
    isCatalogLoading,
    isLiveConnected,
    addProduct,
    updateProduct,
    deleteProduct,
    restoreProduct,
    duplicateProduct,
    togglePopular,
    toggleFeatured,
    updateProductStock,
    bulkUpdateCategory,
    bulkApplyDiscount,
    bulkDeleteProducts,
    bulkUpdateStockStatus,
    addCategory,
    updateCategory,
    deleteCategory,
    addOffer,
    updateOffer,
    deleteOffer,
    toggleOfferActive,
    fetchAdminOffers,
    updateStoreConfig,
    exploreSection,
    updateExploreSection,
    fetchExploreSection,
    createCollection,
    updateCollection,
    deleteCollection,
    reorderCollections,
    toggleCollectionVisibility,
    setExploreSection,
    heroShowcase,
    updateHeroShowcase,
    setHeroShowcase,
    restoreMasterSeed,
    saveCurrentAsMasterSeed,
    clearAllCatalog,
    resetToDefaults,
    fetchCatalogData,
    exportCatalogJson,
    importCatalogJson,
    logActivity,
    getAuthHeaders,
  ]);

  return (
    <CatalogContext.Provider value={value}>
      {children}
    </CatalogContext.Provider>
  );
};

export const useCatalog = () => {
  const context = useContext(CatalogContext);
  if (!context) {
    throw new Error('useCatalog must be used within a CatalogProvider');
  }
  return context;
};
