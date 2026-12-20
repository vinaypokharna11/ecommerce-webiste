'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Heart,
  ShoppingBag,
  Share2,
  ZoomIn,
  ZoomOut,
  X,
  Star,
  Plus,
  Minus,
  Truck,
  ShieldCheck,
  RefreshCw,
  Ruler,
  Check,
  Tag,
  Package,
  Sparkles,
  MessageCircle,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { ProductReviews } from '@/components/product/ProductReviews';
import { useCatalog } from '@/context/CatalogContext';
import { useStore } from '@/context/StoreContext';
import { STORE_CONFIG } from '@/data/constants';
import { formatPrice } from '@/utils/formatPrice';
import { createProductWhatsAppUrl } from '@/utils/whatsapp';
import {
  getAllProductSizes,
  getProductAvailableSizes,
  isProductSizeAvailable,
  getProductColors,
  isFootwearProduct,
} from '@/utils/productOptions';

const CLOTHING_SIZE_GUIDE = [
  { size: 'S', chest: '36–38 in', waist: '28–30 in', length: '26.5 in' },
  { size: 'M', chest: '38–40 in', waist: '30–32 in', length: '27.5 in' },
  { size: 'L', chest: '40–42 in', waist: '32–34 in', length: '28.5 in' },
  { size: 'XL', chest: '42–44 in', waist: '34–36 in', length: '29.5 in' },
  { size: 'XXL', chest: '44–46 in', waist: '36–38 in', length: '30.5 in' },
  { size: 'XXXL', chest: '46–48 in', waist: '38–40 in', length: '31.5 in' },
];

const FOOTWEAR_SIZE_GUIDE = [
  { size: 'UK 7', eu: '41', footLength: '25.5 cm' },
  { size: 'UK 8', eu: '42', footLength: '26.2 cm' },
  { size: 'UK 9', eu: '43', footLength: '27.0 cm' },
  { size: 'UK 10', eu: '44', footLength: '27.8 cm' },
  { size: 'UK 11', eu: '45', footLength: '28.5 cm' },
];

export function ProductDetailClient({ product, initialRelatedProducts = [] }) {
  const router = useRouter();
  const { products: catalogProducts, storeConfig } = useCatalog();
  const store = useStore();

  const effectiveStoreConfig = storeConfig || STORE_CONFIG;
  const currency = effectiveStoreConfig.currency || STORE_CONFIG.currency || '₹';

  // Normalize image array (primary + additional images, deduplicated)
  const allImages = useMemo(() => {
    const raw = [];
    if (product?.image && typeof product.image === 'string' && product.image.trim()) {
      raw.push(product.image.trim());
    }
    if (Array.isArray(product?.images)) {
      for (const img of product.images) {
        if (img && typeof img === 'string' && img.trim() && !raw.includes(img.trim())) {
          raw.push(img.trim());
        }
      }
    }
    return raw.length > 0 ? raw : ['/assets/images/prod_backpack.jpg'];
  }, [product]);

  // Variants
  const colors = useMemo(() => getProductColors(product), [product]);
  const allSizes = useMemo(() => getAllProductSizes(product), [product]);
  const availableSizes = useMemo(() => getProductAvailableSizes(product), [product]);

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [selectedColor, setSelectedColor] = useState(() => (colors.length > 0 ? colors[0].name : null));
  const [selectedSize, setSelectedSize] = useState(() => (availableSizes.length === 1 ? availableSizes[0] : null));
  const [quantity, setQuantity] = useState(1);
  const [showSizeWarning, setShowSizeWarning] = useState(false);

  // Interactive modals & tabs
  const [activeDetailTab, setActiveDetailTab] = useState('details');
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [isLightboxZoomed, setIsLightboxZoomed] = useState(false);
  const [isDesktopHoverZoom, setIsDesktopHoverZoom] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });
  const [isSizeGuideOpen, setIsSizeGuideOpen] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [liveReviewStats, setLiveReviewStats] = useState(null);
  const [showMobileStickyBar, setShowMobileStickyBar] = useState(false);

  const inlineCtaRef = useRef(null);
  const touchStartXRef = useRef(null);
  const thumbRailRef = useRef(null);

  // Reset selections when product changes
  useEffect(() => {
    setActiveImageIdx(0);
    setSelectedColor(colors.length > 0 ? colors[0].name : null);
    setSelectedSize(availableSizes.length === 1 ? availableSizes[0] : null);
    setQuantity(1);
    setShowSizeWarning(false);
    setActiveDetailTab('details');
    setIsLightboxOpen(false);
    setIsLightboxZoomed(false);
    setIsDesktopHoverZoom(false);
    setLiveReviewStats(null);
  }, [product?.id]);

  // Show mobile sticky Add to Bag bar ONLY when inline CTA scrolls out of viewport
  useEffect(() => {
    const el = inlineCtaRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setShowMobileStickyBar(!entry.isIntersecting && entry.boundingClientRect.top < 0);
      },
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Keyboard support for modals (Escape closes, ArrowLeft/ArrowRight switches lightbox photo)
  useEffect(() => {
    if (!isLightboxOpen && !isSizeGuideOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsLightboxOpen(false);
        setIsLightboxZoomed(false);
        setIsSizeGuideOpen(false);
      } else if (isLightboxOpen && allImages.length > 1) {
        if (e.key === 'ArrowRight') {
          setActiveImageIdx((prev) => (prev + 1) % allImages.length);
        } else if (e.key === 'ArrowLeft') {
          setActiveImageIdx((prev) => (prev - 1 + allImages.length) % allImages.length);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isLightboxOpen, isSizeGuideOpen, allImages.length]);

  // Stock & pricing math
  const isOutOfStock =
    product.stockStatus === 'out_of_stock' ||
    (typeof product.stockCount === 'number' && product.stockCount <= 0);

  const maxStock = typeof product.stockCount === 'number'
    ? Math.max(0, product.stockCount)
    : (isOutOfStock ? 0 : 99);

  const unitPrice = Number(product.price) || 0;
  const oldUnitPrice = Number(product.oldPrice) || 0;
  const computedDiscount =
    Number(product.discountPercent) > 0
      ? Number(product.discountPercent)
      : oldUnitPrice > unitPrice
      ? Math.round(((oldUnitPrice - unitPrice) / oldUnitPrice) * 100)
      : 0;

  const totalPrice = unitPrice * quantity;
  const totalOldPrice = oldUnitPrice > unitPrice ? oldUnitPrice * quantity : 0;

  const totalReviews = (liveReviewStats !== null ? liveReviewStats.totalReviews : product.reviews) || 0;
  const averageRating =
    liveReviewStats !== null
      ? Number(liveReviewStats.averageRating || 0)
      : Number(product.rating || 0);

  const isFavorite = !!store?.wishlist?.[product.id];
  const cartQty = store?.cartItems?.[product.id]?.quantity || 0;
  const totalCartCount = store?.totalCartCount || 0;

  // Related products: exclude self, prioritize same category, active & non-deleted only
  const relatedProducts = useMemo(() => {
    const source = (catalogProducts && catalogProducts.length > 0 ? catalogProducts : initialRelatedProducts) || [];
    const filtered = source.filter(
      (p) =>
        p &&
        p.id !== product.id &&
        p.isDeleted !== true &&
        p.status !== 'inactive' &&
        p.status !== 'archived'
    );
    const sameCategory = filtered.filter(
      (p) =>
        p.category &&
        product.category &&
        p.category.toLowerCase() === product.category.toLowerCase()
    );
    const others = filtered.filter((p) => !sameCategory.includes(p));
    return [...sameCategory, ...others].slice(0, 4);
  }, [catalogProducts, initialRelatedProducts, product.id, product.category]);

  // Dynamic Details tabs based strictly on real product data
  const detailTabs = useMemo(() => {
    const tabs = [{ id: 'details', label: 'Details' }];
    const hasSpecs =
      Boolean(product.sku) ||
      Boolean(product.categoryName || product.category) ||
      colors.length > 0 ||
      (Array.isArray(product.variants) && product.variants.length > 0) ||
      (Array.isArray(product.tags) && product.tags.length > 0);
    if (hasSpecs) {
      tabs.push({ id: 'specs', label: 'Specifications' });
    }
    if (allSizes.length > 0) {
      tabs.push({ id: 'size-fit', label: 'Size & Fit' });
    }
    tabs.push({ id: 'shipping', label: 'Shipping & Returns' });
    return tabs;
  }, [product, colors.length, allSizes.length]);

  const activeImage = allImages[activeImageIdx] || allImages[0];

  // Handlers
  const handleBackNavigation = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
    } else {
      router.push('/?tab=catalog');
    }
  };

  const handleShare = async () => {
    if (store?.openShareModal) {
      store.openShareModal(product);
      return;
    }
    if (typeof window === 'undefined') return;
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: product.name,
          text: `Check out ${product.name} at ${effectiveStoreConfig.name || 'Nakoda Imitation'}`,
          url: shareUrl,
        });
        return;
      } catch {
        // User cancelled or share unsupported — fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedShare(true);
      store?.addToast?.('info', 'Product link copied!', 'Product link copied to clipboard.');
      setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      store?.addToast?.('info', 'Share', shareUrl);
    }
  };

  const handleSelectColor = (col, idx) => {
    setSelectedColor(col.name);
    if (allImages[idx]) {
      setActiveImageIdx(idx);
    }
  };

  const handleAddToCartClick = () => {
    if (isOutOfStock) {
      const url = createProductWhatsAppUrl(product, effectiveStoreConfig.whatsappNumber);
      window.open(url, '_blank');
      return;
    }

    if (availableSizes.length > 0 && !selectedSize) {
      setShowSizeWarning(true);
      store?.addToast?.('error', 'Select Size First ⚠️', `Please select a size for "${product.name}".`);
      return;
    }

    setShowSizeWarning(false);
    if (store?.handleAddToCart) {
      store.handleAddToCart({
        ...product,
        quantity,
        selectedSize: selectedSize || '',
        selectedColor: selectedColor || '',
      });
    }
  };

  const handleBuyNowClick = () => {
    if (isOutOfStock) return;
    if (availableSizes.length > 0 && !selectedSize) {
      setShowSizeWarning(true);
      store?.addToast?.('error', 'Select Size First ⚠️', `Please select a size for "${product.name}".`);
      return;
    }

    setShowSizeWarning(false);
    if (store?.handleAddToCart) {
      store.handleAddToCart({
        ...product,
        quantity,
        selectedSize: selectedSize || '',
        selectedColor: selectedColor || '',
      });
    }
    router.push('/?tab=cart');
  };

  const handleToggleWishlist = (targetProduct = product) => {
    if (store?.handleToggleFavorite) {
      store.handleToggleFavorite(targetProduct);
    }
  };

  const handleStepImage = useCallback(
    (dir) => {
      if (allImages.length <= 1) return;
      setActiveImageIdx((prev) => (prev + dir + allImages.length) % allImages.length);
    },
    [allImages.length]
  );

  const handleTouchStart = (e) => {
    touchStartXRef.current = e.touches?.[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e) => {
    if (touchStartXRef.current === null || allImages.length <= 1) return;
    const endX = e.changedTouches?.[0]?.clientX;
    if (typeof endX !== 'number') return;
    const delta = endX - touchStartXRef.current;
    if (Math.abs(delta) > 45) {
      handleStepImage(delta < 0 ? 1 : -1);
    }
    touchStartXRef.current = null;
  };

  const handleMouseMoveZoom = (e) => {
    if (!isDesktopHoverZoom) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    setZoomOrigin({ x, y });
  };

  const scrollToReviews = () => {
    const el = document.getElementById('product-reviews');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Feature bullet points synthesized purely from real product fields
  const featureHighlights = useMemo(() => {
    const bullets = [];
    if (product.categoryName || product.category) {
      bullets.push({ icon: Tag, text: `Category: ${product.categoryName || product.category}` });
    }
    if (product.sku) {
      bullets.push({ icon: Package, text: `SKU / Style Code: ${product.sku}` });
    }
    if (colors.length > 0) {
      bullets.push({ icon: Sparkles, text: `Available Finishes: ${colors.map((c) => c.name).join(', ')}` });
    }
    if (availableSizes.length > 0) {
      bullets.push({ icon: Ruler, text: `Available Sizes: ${availableSizes.join(', ')}` });
    }
    if (Array.isArray(product.tags) && product.tags.length > 0) {
      bullets.push({ icon: Check, text: `Highlights: ${product.tags.join(' · ')}` });
    }
    if (bullets.length < 3) {
      bullets.push({
        icon: ShieldCheck,
        text: isOutOfStock
          ? 'Currently out of stock — available on inquiry'
          : `Ready for dispatch (${typeof product.stockCount === 'number' ? `${product.stockCount} units available` : 'In Stock'})`,
      });
    }
    return bullets;
  }, [product, colors, availableSizes, isOutOfStock]);

  return (
    <div className="min-h-screen bg-white text-[#1D1D1F] flex flex-col font-sans overflow-x-clip">
      {/* Desktop & Tablet Header */}
      <div className="hidden md:block">
        <Navbar activeTab="catalog" />
      </div>

      <main className="flex-1 w-full">
        {/* Desktop & Tablet Breadcrumb + Back to Catalog */}
        <div className="hidden md:flex items-center justify-between gap-4 max-w-[1200px] mx-auto px-6 lg:px-10 pt-3 pb-1">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[#6E6E73] min-w-0">
            <Link href="/" className="hover:text-[#1D1D1F] transition-colors shrink-0">
              Home
            </Link>
            <ChevronRight className="w-3.5 h-3.5 text-[#C7C7CC] shrink-0" aria-hidden="true" />
            <Link
              href={product.category ? `/?tab=catalog&category=${encodeURIComponent(product.category)}` : '/?tab=catalog'}
              className="hover:text-[#1D1D1F] transition-colors capitalize shrink-0"
            >
              {product.categoryName || product.category || 'Catalog'}
            </Link>
            <ChevronRight className="w-3.5 h-3.5 text-[#C7C7CC] shrink-0" aria-hidden="true" />
            <span className="text-[#1D1D1F] font-medium truncate max-w-[320px]" aria-current="page">
              {product.name}
            </span>
          </nav>

          <Link
            href="/?tab=catalog"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D1D1F] hover:text-[#0071E3] transition-colors shrink-0"
          >
            <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to Catalog</span>
          </Link>
        </div>

        {/* ══════════════════════════════════════════════════════════════════
            MAIN PRODUCT SECTION
            Compact responsive layout covering the screen cleanly without overflow
           ══════════════════════════════════════════════════════════════════ */}
        <section
          aria-label="Product overview"
          className="max-w-[1200px] mx-auto md:px-6 lg:px-10 md:py-4 lg:py-6"
        >
          <div className="flex flex-col md:grid md:grid-cols-12 md:gap-7 lg:gap-10 items-start md:items-center">

            {/* ── MOBILE GALLERY (Compact half-screen height, clean fit) ── */}
            <div
              className="md:hidden relative w-full h-[230px] xs:h-[260px] sm:h-[300px] bg-[#F5F5F7] overflow-hidden select-none"
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
            >
              <Image
                src={activeImage}
                alt={product.name || 'Product image'}
                fill
                preload
                loading="eager"
                fetchPriority="high"
                sizes="100vw"
                className="object-contain p-3 transition-opacity duration-300"
              />

              {/* Compact Mobile Top Overlay Actions: Back (Left) & Share + Cart (Right) */}
              <div className="absolute top-3.5 inset-x-3.5 z-20 flex items-center justify-between pointer-events-none">
                <button
                  type="button"
                  onClick={handleBackNavigation}
                  aria-label="Back to products"
                  className="pointer-events-auto w-10 h-10 rounded-full bg-white/90 backdrop-blur-sm text-[#1D1D1F] border border-black/5 shadow-sm flex items-center justify-center active:scale-95 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D1D1F]"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>

                <div className="flex items-center gap-2 pointer-events-auto">
                  <button
                    type="button"
                    onClick={handleShare}
                    aria-label="Share product"
                    className="w-10 h-10 rounded-full bg-white/90 backdrop-blur-sm text-[#1D1D1F] border border-black/5 shadow-sm flex items-center justify-center active:scale-95 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D1D1F]"
                  >
                    {copiedShare ? <Check className="w-4 h-4 text-[#059669]" /> : <Share2 className="w-4 h-4" />}
                  </button>

                  <Link
                    href="/?tab=cart"
                    aria-label={`Shopping bag (${totalCartCount} items)`}
                    className="relative w-10 h-10 rounded-full bg-white/90 backdrop-blur-sm text-[#1D1D1F] border border-black/5 shadow-sm flex items-center justify-center active:scale-95 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D1D1F]"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    {totalCartCount > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#1D1D1F] text-white text-[10px] font-bold flex items-center justify-center">
                        {totalCartCount}
                      </span>
                    )}
                  </Link>
                </div>
              </div>

              {/* Mobile Vertical Thumbnail Strip on Right Edge (Reference 1) */}
              {allImages.length > 1 && (
                <div
                  className="absolute right-3 top-1/2 -translate-y-1/2 z-20 flex flex-col gap-2 max-h-[70%] overflow-y-auto no-scrollbar py-1"
                  aria-label="Product image thumbnails"
                >
                  {allImages.map((imgUrl, idx) => {
                    const isSelected = idx === activeImageIdx;
                    return (
                      <button
                        key={`${imgUrl}-${idx}`}
                        type="button"
                        onClick={() => setActiveImageIdx(idx)}
                        aria-label={`View image ${idx + 1} of ${allImages.length}`}
                        aria-pressed={isSelected}
                        className={`relative w-11 h-11 rounded-xl overflow-hidden bg-white shadow-sm shrink-0 transition-all cursor-pointer ${
                          isSelected
                            ? 'ring-2 ring-[#1D1D1F] border border-white scale-105'
                            : 'border border-black/15 opacity-80 hover:opacity-100'
                        }`}
                      >
                        <Image
                          src={imgUrl}
                          alt={`${product.name} angle ${idx + 1}`}
                          fill
                          sizes="44px"
                          className="object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Bottom-left Expand / Zoom button on Mobile */}
              <button
                type="button"
                onClick={() => setIsLightboxOpen(true)}
                aria-label="Open full-screen image preview"
                className="absolute bottom-8 left-3.5 z-20 w-9 h-9 rounded-full bg-white/90 backdrop-blur-sm text-[#1D1D1F] border border-black/5 shadow-sm flex items-center justify-center active:scale-95 transition-transform"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>

            {/* ── DESKTOP & TABLET GALLERY (Compact Half-Size Framing) ── */}
            <div className="hidden md:flex md:col-span-5 lg:col-span-5 gap-3 w-full items-start justify-center">
              {/* Vertical Thumbnail Strip */}
              {allImages.length > 1 && (
                <div className="w-14 lg:w-16 shrink-0 flex flex-col items-center gap-2">
                  <div
                    ref={thumbRailRef}
                    className="flex flex-col gap-2 max-h-[340px] lg:max-h-[380px] overflow-y-auto no-scrollbar w-full"
                    aria-label="Product thumbnails"
                  >
                    {allImages.map((imgUrl, idx) => {
                      const isSelected = idx === activeImageIdx;
                      return (
                        <button
                          key={`${imgUrl}-${idx}`}
                          type="button"
                          onClick={() => setActiveImageIdx(idx)}
                          aria-label={`Select image ${idx + 1}`}
                          aria-pressed={isSelected}
                          className={`relative aspect-square w-full rounded-xl overflow-hidden bg-[#F5F5F7] transition-all cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D1D1F] ${
                            isSelected
                              ? 'border-2 border-[#1D1D1F] shadow-xs'
                              : 'border border-black/10 opacity-75 hover:opacity-100 hover:border-black/30'
                          }`}
                        >
                          <Image
                            src={imgUrl}
                            alt={`${product.name} view ${idx + 1}`}
                            fill
                            sizes="64px"
                            className="object-contain p-0.5"
                          />
                        </button>
                      );
                    })}
                  </div>

                  {allImages.length > 4 && (
                    <button
                      type="button"
                      onClick={() => handleStepImage(1)}
                      aria-label="Next product thumbnail"
                      className="w-7 h-7 rounded-full border border-black/15 bg-white hover:bg-[#F5F5F7] flex items-center justify-center text-[#1D1D1F] transition-colors cursor-pointer"
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}

              {/* Compact Main Image Stage (Half Height/Width, No Cropping) */}
              <div
                onMouseMove={handleMouseMoveZoom}
                onMouseLeave={() => setIsDesktopHoverZoom(false)}
                className="relative w-full max-w-[300px] lg:max-w-[360px] h-[280px] md:h-[310px] lg:h-[360px] rounded-2xl bg-[#F5F5F7] overflow-hidden border border-black/[0.06] group select-none"
              >
                <Image
                  src={activeImage}
                  alt={product.name || 'Product image'}
                  fill
                  preload
                  loading="eager"
                  fetchPriority="high"
                  sizes="(max-width: 1024px) 320px, 360px"
                  style={
                    isDesktopHoverZoom
                      ? { transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`, transform: 'scale(1.85)' }
                      : undefined
                  }
                  className={`object-contain p-3 transition-transform duration-300 ease-out ${
                    isDesktopHoverZoom ? 'cursor-zoom-out' : 'cursor-zoom-in'
                  }`}
                  onClick={() => setIsDesktopHoverZoom((prev) => !prev)}
                />

                {/* Previous / Next Overlay Navigation */}
                {allImages.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleStepImage(-1);
                      }}
                      aria-label="Previous product image"
                      className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-[#1D1D1F] shadow-sm border border-black/5 flex items-center justify-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleStepImage(1);
                      }}
                      aria-label="Next product image"
                      className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-[#1D1D1F] shadow-sm border border-black/5 flex items-center justify-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </>
                )}

                {/* Bottom-right Fullscreen Lightbox Zoom Button (Reference 2) */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsLightboxOpen(true);
                  }}
                  aria-label="Open full-screen product gallery"
                  className="absolute bottom-4 right-4 z-20 w-10 h-10 rounded-full bg-white/95 hover:bg-white text-[#1D1D1F] border border-black/10 shadow-sm flex items-center justify-center transition-transform hover:scale-105 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D1D1F]"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* ── PRODUCT INFORMATION & PURCHASE PANEL (Mobile + Tablet + Desktop) ── */}
            <div className="w-full md:col-span-7 lg:col-span-7 -mt-4 md:mt-0 relative z-20 bg-white rounded-t-[26px] md:rounded-none px-4 pt-4 pb-6 md:px-0 md:py-0 space-y-3 md:space-y-3.5">

              {/* Badges Row */}
              {(product.badge || computedDiscount > 0 || product.categoryName || product.stockStatus === 'low_stock') && (
                <div className="flex flex-wrap items-center gap-2">
                  {product.badge ? (
                    <span className="px-2.5 py-1 rounded-full bg-[#FFEDE3] md:bg-[#F5F5F7] text-[#C2410C] md:text-[#1D1D1F] text-[11px] font-semibold tracking-wide">
                      {product.badge}
                    </span>
                  ) : (product.categoryName || product.category) ? (
                    <span className="px-2.5 py-1 rounded-full bg-[#F5F5F7] text-[#1D1D1F] text-[11px] font-semibold tracking-wide capitalize">
                      {product.categoryName || product.category}
                    </span>
                  ) : null}

                  {computedDiscount > 0 && (
                    <span className="md:hidden px-2.5 py-1 rounded-full bg-[#DCFCE7] text-[#15803D] text-[11px] font-semibold">
                      Discount {computedDiscount}%
                    </span>
                  )}

                  {product.stockStatus === 'low_stock' && (
                    <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold">
                      Low Stock
                    </span>
                  )}
                </div>
              )}

              {/* Title + Subtitle + Mobile Heart Button */}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-1">
                  <h1 className="text-xl xs:text-2xl md:text-[28px] lg:text-[34px] font-bold tracking-tight text-[#1D1D1F] leading-[1.15]">
                    {product.name}
                  </h1>
                  {(product.categoryName || product.category) && (
                    <p className="md:hidden text-xs text-[#6E6E73] font-normal capitalize">
                      {product.categoryName || product.category}
                    </p>
                  )}
                </div>

                {/* Mobile inline Wishlist Heart (Reference 1 places heart right next to title) */}
                <button
                  type="button"
                  onClick={() => handleToggleWishlist(product)}
                  aria-label={isFavorite ? 'Remove from wishlist' : 'Save to wishlist'}
                  aria-pressed={isFavorite}
                  className={`md:hidden w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-colors cursor-pointer border ${
                    isFavorite
                      ? 'bg-rose-50 text-rose-600 border-rose-200'
                      : 'bg-[#F5F5F7] text-[#1D1D1F] border-black/5 hover:bg-[#E8E8ED]'
                  }`}
                >
                  <Heart className={`w-5 h-5 ${isFavorite ? 'fill-rose-600 text-rose-600' : ''}`} />
                </button>
              </div>

              {/* Rating & Reviews Row */}
              <div className="flex items-center gap-2 text-xs sm:text-sm">
                {totalReviews > 0 && averageRating > 0 ? (
                  <button
                    type="button"
                    onClick={scrollToReviews}
                    className="inline-flex items-center gap-2 hover:opacity-80 transition-opacity cursor-pointer"
                  >
                    <div className="flex items-center gap-0.5 text-[#1D1D1F]" aria-hidden="true">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`w-3.5 h-3.5 ${
                            star <= Math.round(averageRating)
                              ? 'fill-[#1D1D1F] text-[#1D1D1F]'
                              : 'fill-none text-[#D1D1D6]'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="font-semibold text-[#1D1D1F]">{averageRating.toFixed(1)}</span>
                    <span className="text-[#6E6E73] underline underline-offset-2">
                      ({totalReviews} {totalReviews === 1 ? 'review' : 'reviews'})
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={scrollToReviews}
                    className="text-xs text-[#6E6E73] hover:text-[#1D1D1F] transition-colors cursor-pointer"
                  >
                    No reviews yet &middot; Write a review
                  </button>
                )}
              </div>

              {/* Price Row (Prominent on Tablet/Desktop matching Reference 2; compact unit reference on Mobile) */}
              <div className="flex items-baseline flex-wrap gap-2.5 sm:gap-3 pt-0.5">
                <span className="text-2xl lg:text-[28px] font-bold text-[#1D1D1F] tracking-tight">
                  {formatPrice(unitPrice, currency)}
                </span>
                {oldUnitPrice > unitPrice && (
                  <span className="text-sm sm:text-base text-[#86868B] line-through">
                    {formatPrice(oldUnitPrice, currency)}
                  </span>
                )}
                {computedDiscount > 0 && (
                  <span className="hidden md:inline-flex items-center px-2.5 py-0.5 rounded-md bg-[#1D1D1F] text-white text-[11px] font-bold tracking-wide">
                    {computedDiscount}% OFF
                  </span>
                )}
                {isOutOfStock && (
                  <span className="px-2.5 py-0.5 rounded-md bg-rose-100 text-rose-700 text-xs font-semibold">
                    Out of Stock
                  </span>
                )}
              </div>

              {/* Short Description */}
              <p className="text-xs sm:text-sm text-[#52525B] leading-relaxed">
                {product.description ||
                  `Crafted for reliable quality and everyday utility, available directly from ${effectiveStoreConfig.name || 'Nakoda Store'}.`}
              </p>

              {/* Color Selector (Shown ONLY if product defines colors) */}
              {colors.length > 0 && (
                <div className="space-y-2.5 pt-2 border-t border-black/[0.06]">
                  <div className="flex items-center justify-between text-xs sm:text-sm">
                    <span className="font-semibold text-[#1D1D1F]">
                      Color: <span className="font-normal text-[#52525B]">{selectedColor || colors[0].name}</span>
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    {colors.map((col, idx) => {
                      const isSelected = selectedColor === col.name;
                      return (
                        <button
                          key={`${col.name}-${idx}`}
                          type="button"
                          onClick={() => handleSelectColor(col, idx)}
                          aria-label={`Select color ${col.name}`}
                          aria-pressed={isSelected}
                          title={col.name}
                          className={`w-8 h-8 rounded-full border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D1D1F] focus-visible:ring-offset-2 ${
                            isSelected
                              ? 'ring-2 ring-[#1D1D1F] ring-offset-2 border-black/20 scale-105'
                              : 'border-black/20 hover:scale-105'
                          }`}
                          style={{ backgroundColor: col.hex || '#1D1D1F' }}
                        />
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Size Selector (Shown ONLY for products with sizes) */}
              {allSizes.length > 0 && (
                <div className="space-y-2.5 pt-2 border-t border-black/[0.06]">
                  <div className="flex items-center justify-between">
                    <span className="text-xs sm:text-sm font-semibold text-[#1D1D1F]">
                      <span className="md:hidden">Select size</span>
                      <span className="hidden md:inline">
                        Size:{' '}
                        <span className="font-normal text-[#52525B]">
                          {selectedSize || 'Choose an option'}
                        </span>
                      </span>
                    </span>

                    <button
                      type="button"
                      onClick={() => setIsSizeGuideOpen(true)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#52525B] hover:text-[#1D1D1F] underline underline-offset-2 cursor-pointer"
                    >
                      <Ruler className="w-3.5 h-3.5 hidden md:inline" aria-hidden="true" />
                      <span>Size Guide</span>
                    </button>
                  </div>

                  {showSizeWarning && (
                    <div
                      role="alert"
                      className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700 flex items-center gap-2"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                      <span>Please select an available size before adding to cart.</span>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {allSizes.map((sz) => {
                      const available = isProductSizeAvailable(product, sz);
                      const isSelected = selectedSize === sz;
                      return (
                        <button
                          key={sz}
                          type="button"
                          disabled={!available}
                          onClick={() => {
                            if (available) {
                              setSelectedSize(sz);
                              setShowSizeWarning(false);
                            }
                          }}
                          aria-label={available ? `Select size ${sz}` : `Size ${sz} unavailable`}
                          aria-pressed={isSelected}
                          className={`min-w-[44px] min-h-[42px] px-3.5 rounded-full md:rounded-lg text-xs sm:text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D1D1F] ${
                            !available
                              ? 'bg-[#F5F5F7] text-[#A1A1AA] border border-dashed border-black/15 cursor-not-allowed line-through opacity-60'
                              : isSelected
                              ? 'bg-[#1D1D1F] text-white border border-[#1D1D1F] shadow-xs cursor-pointer'
                              : 'bg-white text-[#1D1D1F] border border-black/15 hover:border-[#1D1D1F] cursor-pointer'
                          }`}
                        >
                          {sz}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Quantity Selector + Mobile Total Price Row (Reference 1 layout) */}
              {!isOutOfStock && (
                <div className="flex items-center justify-between pt-2 border-t border-black/[0.06] md:border-t-0 md:pt-1">
                  <div className="space-y-1.5">
                    <span className="block text-xs font-medium text-[#6E6E73]">
                      Qty
                    </span>
                    <div className="inline-flex items-center bg-[#F5F5F7] border border-black/[0.06] rounded-full p-1">
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        disabled={quantity <= 1}
                        aria-label="Decrease quantity"
                        className="w-8 h-8 rounded-full bg-white text-[#1D1D1F] hover:bg-black/5 disabled:opacity-40 flex items-center justify-center shadow-2xs transition-colors cursor-pointer disabled:cursor-not-allowed"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-9 text-center text-sm font-semibold text-[#1D1D1F]" aria-live="polite">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.min(maxStock, q + 1))}
                        disabled={quantity >= maxStock}
                        aria-label="Increase quantity"
                        className="w-8 h-8 rounded-full bg-white text-[#1D1D1F] hover:bg-black/5 disabled:opacity-40 flex items-center justify-center shadow-2xs transition-colors cursor-pointer disabled:cursor-not-allowed"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Mobile Total Price summary (Reference 1) */}
                  <div className="md:hidden text-right">
                    <span className="block text-xs font-medium text-[#6E6E73]">Total price</span>
                    {totalOldPrice > totalPrice && (
                      <span className="block text-xs text-[#86868B] line-through">
                        {formatPrice(totalOldPrice, currency)}
                      </span>
                    )}
                    <span className="text-lg font-bold text-[#1D1D1F]">
                      {formatPrice(totalPrice, currency)}
                    </span>
                  </div>

                  {/* Desktop Stock indicator */}
                  <div className="hidden md:block text-right">
                    <span className="text-xs text-[#6E6E73]">
                      {cartQty > 0 ? `${cartQty} currently in bag` : `${maxStock < 99 ? `${maxStock} in stock` : 'In stock'}`}
                    </span>
                  </div>
                </div>
              )}

              {/* Purchase Area (Primary CTA + Buy Now + Desktop Wishlist/Share actions) */}
              <div ref={inlineCtaRef} className="flex items-center gap-2 sm:gap-3 pt-1 flex-wrap sm:flex-nowrap">
                <button
                  type="button"
                  onClick={handleAddToCartClick}
                  className="flex-1 min-w-[140px] h-12 sm:h-[52px] rounded-full md:rounded-xl bg-[#1D1D1F] hover:bg-black text-white text-sm sm:text-[15px] font-semibold flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D1D1F] focus-visible:ring-offset-2"
                >
                  {isOutOfStock ? (
                    <>
                      <MessageCircle className="w-4 h-4" />
                      <span>Inquire on WhatsApp</span>
                    </>
                  ) : (
                    <>
                      <ShoppingBag className="w-4 h-4" />
                      <span className="md:hidden">Add to Bag</span>
                      <span className="hidden md:inline">Add to Cart</span>
                    </>
                  )}
                </button>

                {!isOutOfStock && (
                  <button
                    type="button"
                    onClick={handleBuyNowClick}
                    className="h-12 sm:h-[52px] px-4 sm:px-5 rounded-full md:rounded-xl bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[#1D1D1F] border border-black/10 text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 shrink-0 active:scale-[0.99] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D1D1F] focus-visible:ring-offset-2"
                  >
                    <span>Buy Now</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}

                {/* Desktop & Tablet Square Wishlist Action beside CTA (Reference 2) */}
                <button
                  type="button"
                  onClick={() => handleToggleWishlist(product)}
                  aria-label={isFavorite ? 'Remove from wishlist' : 'Save to wishlist'}
                  aria-pressed={isFavorite}
                  className={`hidden md:flex w-12 h-12 sm:w-[52px] sm:h-[52px] rounded-xl items-center justify-center shrink-0 border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D1D1F] focus-visible:ring-offset-2 ${
                    isFavorite
                      ? 'bg-rose-50 text-rose-600 border-rose-200 hover:bg-rose-100'
                      : 'bg-white text-[#1D1D1F] border-black/15 hover:bg-[#F5F5F7]'
                  }`}
                >
                  <Heart className={`w-5 h-5 ${isFavorite ? 'fill-rose-600 text-rose-600' : ''}`} />
                </button>
              </div>

              {/* Cart shortcut + Share Product + Quick WhatsApp link */}
              <div className="flex items-center justify-between flex-wrap gap-2 text-xs text-[#6E6E73] pt-0.5">
                {cartQty > 0 ? (
                  <Link href="/?tab=cart" className="font-semibold text-[#1D1D1F] underline underline-offset-2 hover:text-[#0071E3]">
                    View Bag ({cartQty} added) &rarr;
                  </Link>
                ) : (
                  <span>SKU: {product.sku || product.id}</span>
                )}
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={handleShare}
                    aria-label="Share product"
                    className="inline-flex items-center gap-1.5 text-[#1D1D1F] hover:text-[#0071E3] transition-colors font-semibold cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Share Product</span>
                  </button>
                  <a
                    href={createProductWhatsAppUrl(product, effectiveStoreConfig.whatsappNumber)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 hover:text-[#1D1D1F] transition-colors font-medium"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>Ask on WhatsApp</span>
                  </a>
                </div>
              </div>

              {/* Compact 3-Column Store Assurance Strip (Reference 2 bottom of purchase column) */}
              <div className="grid grid-cols-3 gap-2.5 sm:gap-3 pt-4 border-t border-black/[0.08]">
                <div className="flex items-start gap-2">
                  <Truck className="w-4 h-4 text-[#1D1D1F] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-[11px] sm:text-xs font-semibold text-[#1D1D1F] leading-tight">
                      Free Shipping
                    </p>
                    <p className="text-[10px] sm:text-[11px] text-[#6E6E73] leading-tight mt-0.5">
                      On orders over ₹999
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2">
                  <RefreshCw className="w-4 h-4 text-[#1D1D1F] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-[11px] sm:text-xs font-semibold text-[#1D1D1F] leading-tight">
                      Easy Returns
                    </p>
                    <p className="text-[10px] sm:text-[11px] text-[#6E6E73] leading-tight mt-0.5">
                      Hassle-free support
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#1D1D1F] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-[11px] sm:text-xs font-semibold text-[#1D1D1F] leading-tight">
                      Secure Order
                    </p>
                    <p className="text-[10px] sm:text-[11px] text-[#6E6E73] leading-tight mt-0.5">
                      COD &amp; verified quality
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ══════════════════════════════════════════════════════════════════
            PRODUCT DETAILS TABBED SECTION & ADDITIONAL MEDIA (Reference 2)
           ══════════════════════════════════════════════════════════════════ */}
        <section
          aria-label="Product specifications and policies"
          className="max-w-[1200px] mx-auto px-4 md:px-6 lg:px-10 py-6 sm:py-9 border-t border-black/[0.06]"
        >
          {/* Underline Tabs Bar */}
          <div
            role="tablist"
            aria-label="Product details tabs"
            className="flex items-center gap-6 sm:gap-9 border-b border-black/[0.08] overflow-x-auto no-scrollbar"
          >
            {detailTabs.map((tab) => {
              const isActive = activeDetailTab === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={isActive}
                  aria-controls={`tabpanel-${tab.id}`}
                  id={`tab-${tab.id}`}
                  type="button"
                  onClick={() => setActiveDetailTab(tab.id)}
                  className={`pb-3.5 text-xs sm:text-sm font-medium whitespace-nowrap border-b-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:text-[#1D1D1F] ${
                    isActive
                      ? 'border-[#1D1D1F] text-[#1D1D1F] font-semibold'
                      : 'border-transparent text-[#6E6E73] hover:text-[#1D1D1F]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Tab Panel Content + Optional Supporting Media Showcase */}
          <div
            className={`pt-6 sm:pt-8 grid grid-cols-1 ${
              allImages.length >= 2 ? 'lg:grid-cols-12' : ''
            } gap-8 lg:gap-12 items-start`}
          >
            <div
              role="tabpanel"
              id={`tabpanel-${activeDetailTab}`}
              aria-labelledby={`tab-${activeDetailTab}`}
              className={allImages.length >= 2 ? 'lg:col-span-6 space-y-5' : 'max-w-3xl space-y-5'}
            >
              {activeDetailTab === 'details' && (
                <>
                  <p className="text-sm sm:text-[15px] text-[#3A3A3C] leading-relaxed">
                    {product.description ||
                      `${product.name} is curated for reliable durability, thoughtful finish, and everyday value by ${effectiveStoreConfig.name || 'Nakoda Store'}.`}
                  </p>
                  <ul className="space-y-3 pt-1">
                    {featureHighlights.map((item, idx) => {
                      const Icon = item.icon;
                      return (
                        <li key={idx} className="flex items-center gap-3 text-xs sm:text-sm text-[#1D1D1F]">
                          <Icon className="w-4 h-4 text-[#52525B] shrink-0" aria-hidden="true" />
                          <span>{item.text}</span>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}

              {activeDetailTab === 'specs' && (
                <dl className="divide-y divide-black/[0.06] text-xs sm:text-sm">
                  {(product.categoryName || product.category) && (
                    <div className="py-3 flex justify-between gap-4">
                      <dt className="text-[#6E6E73]">Category</dt>
                      <dd className="font-medium text-[#1D1D1F] capitalize text-right">
                        {product.categoryName || product.category}
                      </dd>
                    </div>
                  )}
                  {(product.sku || product.id) && (
                    <div className="py-3 flex justify-between gap-4">
                      <dt className="text-[#6E6E73]">Product Code / SKU</dt>
                      <dd className="font-medium text-[#1D1D1F] font-mono text-right">
                        {product.sku || product.id}
                      </dd>
                    </div>
                  )}
                  {colors.length > 0 && (
                    <div className="py-3 flex justify-between gap-4">
                      <dt className="text-[#6E6E73]">Colors</dt>
                      <dd className="font-medium text-[#1D1D1F] text-right">
                        {colors.map((c) => c.name).join(', ')}
                      </dd>
                    </div>
                  )}
                  {Array.isArray(product.variants) && product.variants.length > 0 && (
                    <div className="py-3 flex justify-between gap-4">
                      <dt className="text-[#6E6E73]">Variants</dt>
                      <dd className="font-medium text-[#1D1D1F] text-right">
                        {product.variants.join(', ')}
                      </dd>
                    </div>
                  )}
                  <div className="py-3 flex justify-between gap-4">
                    <dt className="text-[#6E6E73]">Availability</dt>
                    <dd className="font-medium text-[#1D1D1F] text-right">
                      {isOutOfStock ? 'Out of Stock' : 'In Stock'}
                    </dd>
                  </div>
                </dl>
              )}

              {activeDetailTab === 'size-fit' && (
                <div className="space-y-4">
                  <p className="text-sm text-[#3A3A3C] leading-relaxed">
                    Available options for this item:{' '}
                    <strong className="text-[#1D1D1F]">
                      {availableSizes.length > 0 ? availableSizes.join(', ') : 'Check individual availability above'}
                    </strong>
                    . Select your preferred option above or open the measurement reference chart.
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsSizeGuideOpen(true)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-black/15 text-xs font-semibold text-[#1D1D1F] hover:bg-[#F5F5F7] transition-colors cursor-pointer"
                  >
                    <Ruler className="w-3.5 h-3.5" />
                    <span>Open Size Guide</span>
                  </button>
                </div>
              )}

              {activeDetailTab === 'shipping' && (
                <div className="space-y-3 text-xs sm:text-sm text-[#3A3A3C] leading-relaxed">
                  <p>
                    <strong className="text-[#1D1D1F]">Shipping:</strong> Express Pan-India delivery with complimentary shipping on orders above ₹999. Dispatched from {effectiveStoreConfig.name || 'Nakoda Store'}, {effectiveStoreConfig.address || STORE_CONFIG.address}.
                  </p>
                  <p>
                    <strong className="text-[#1D1D1F]">Support Hours:</strong> {effectiveStoreConfig.hours || STORE_CONFIG.hours}. For order tracking, sizing questions, or bulk requests, reach our team directly on{' '}
                    <a
                      href={createProductWhatsAppUrl(product, effectiveStoreConfig.whatsappNumber)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#1D1D1F] underline underline-offset-2 font-medium"
                    >
                      WhatsApp ({effectiveStoreConfig.whatsappDisplay || STORE_CONFIG.whatsappDisplay})
                    </a>
                    .
                  </p>
                </div>
              )}
            </div>

            {/* Additional Supporting Product Media (ONLY rendered if >=2 real product images exist) */}
            {allImages.length >= 2 && (
              <div className="lg:col-span-6 flex lg:justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setActiveImageIdx(1);
                    setIsLightboxOpen(true);
                  }}
                  aria-label={`View detail photo of ${product.name}`}
                  className="relative w-full max-w-[340px] h-[200px] sm:h-[230px] rounded-2xl overflow-hidden bg-[#F5F5F7] border border-black/[0.06] group block cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D1D1F]"
                >
                  <Image
                    src={allImages[1]}
                    alt={`${product.name} detail view`}
                    fill
                    sizes="(max-width: 1024px) 100vw, 340px"
                    className="object-contain p-2 group-hover:scale-103 transition-transform duration-500"
                  />
                </button>
              </div>
            )}
          </div>
        </section>

        {/* ══════════════════════════════════════════════════════════════════
            CUSTOMER REVIEWS SECTION
           ══════════════════════════════════════════════════════════════════ */}
        <section
          id="product-reviews"
          aria-label="Customer reviews"
          className="max-w-[1200px] mx-auto px-4 md:px-6 lg:px-10 py-6 sm:py-9 border-t border-black/[0.06]"
        >
          <ProductReviews
            productId={product.id}
            productName={product.name}
            onStatsLoaded={setLiveReviewStats}
          />
        </section>

        {/* ══════════════════════════════════════════════════════════════════
            RELATED PRODUCTS — "You May Also Like" (Reference 2)
           ══════════════════════════════════════════════════════════════════ */}
        {relatedProducts.length > 0 && (
          <section
            aria-label="Related products"
            className="max-w-[1200px] mx-auto px-4 md:px-6 lg:px-10 py-6 sm:py-10 border-t border-black/[0.06]"
          >
            <div className="flex items-center justify-between gap-4 mb-5 sm:mb-7">
              <h2 className="text-lg sm:text-2xl font-bold tracking-tight text-[#1D1D1F]">
                You May Also Like
              </h2>
              <Link
                href="/?tab=catalog"
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[#1D1D1F] hover:opacity-75 transition-opacity"
              >
                <span>View All</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5 lg:gap-6">
              {relatedProducts.map((rel) => {
                const relImg =
                  (Array.isArray(rel.images) && rel.images[0]) ||
                  rel.image ||
                  '/assets/images/prod_backpack.jpg';
                const relFav = !!store?.wishlist?.[rel.id];
                return (
                  <article key={rel.id} className="group flex flex-col">
                    <Link
                      href={`/product/${encodeURIComponent(rel.id)}`}
                      className="block relative h-[170px] sm:h-[195px] w-full rounded-2xl overflow-hidden bg-[#F5F5F7] border border-black/[0.05] mb-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D1D1F]"
                    >
                      <Image
                        src={relImg}
                        alt={rel.name}
                        fill
                        sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                        className="object-contain p-2 group-hover:scale-104 transition-transform duration-500"
                      />
                    </Link>

                    <div className="flex items-start justify-between gap-2 px-0.5">
                      <Link
                        href={`/product/${encodeURIComponent(rel.id)}`}
                        className="min-w-0 flex-1 space-y-0.5"
                      >
                        <h3 className="text-xs sm:text-sm font-medium text-[#1D1D1F] group-hover:underline line-clamp-1">
                          {rel.name}
                        </h3>
                        <div className="flex items-center gap-2">
                          <span className="text-xs sm:text-sm font-semibold text-[#1D1D1F]">
                            {formatPrice(rel.price, currency)}
                          </span>
                          {rel.oldPrice > rel.price && (
                            <span className="text-[11px] text-[#86868B] line-through">
                              {formatPrice(rel.oldPrice, currency)}
                            </span>
                          )}
                        </div>
                      </Link>

                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => store?.openShareModal?.(rel)}
                          aria-label={`Share ${rel.name}`}
                          className="w-8 h-8 rounded-full flex items-center justify-center text-[#52525B] hover:text-[#1D1D1F] hover:bg-[#F5F5F7] transition-colors cursor-pointer"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleWishlist(rel)}
                          aria-label={relFav ? `Remove ${rel.name} from wishlist` : `Save ${rel.name} to wishlist`}
                          aria-pressed={relFav}
                          className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                            relFav ? 'text-rose-600 bg-rose-50' : 'text-[#52525B] hover:text-[#1D1D1F] hover:bg-[#F5F5F7]'
                          }`}
                        >
                          <Heart className={`w-4 h-4 ${relFav ? 'fill-rose-600 text-rose-600' : ''}`} />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </main>

      {/* Footer */}
      <Footer />

      {/* Mobile Sticky Bottom Add-to-Bag Bar (Active ONLY when inline CTA is scrolled above viewport) */}
      {showMobileStickyBar && !isLightboxOpen && !isSizeGuideOpen && (
        <div
          className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-black/10 px-4 py-3 flex items-center justify-between gap-3 shadow-[0_-4px_20px_rgba(0,0,0,0.06)]"
          style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom, 0px))' }}
        >
          <div className="min-w-0">
            <span className="block text-[11px] text-[#6E6E73] truncate">{product.name}</span>
            <span className="text-base font-bold text-[#1D1D1F]">{formatPrice(totalPrice, currency)}</span>
          </div>
          <button
            type="button"
            onClick={handleAddToCartClick}
            className="px-6 h-11 rounded-full bg-[#1D1D1F] text-white text-xs font-semibold flex items-center justify-center gap-2 shrink-0 cursor-pointer active:scale-95 transition-transform"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>{isOutOfStock ? 'Inquire' : 'Add to Bag'}</span>
          </button>
        </div>
      )}

      {/* Full-Screen Accessible Lightbox Preview Modal */}
      {isLightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${product.name} image gallery`}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex flex-col justify-between p-4 sm:p-6"
          onClick={() => {
            setIsLightboxOpen(false);
            setIsLightboxZoomed(false);
          }}
        >
          <div className="flex items-center justify-between text-white" onClick={(e) => e.stopPropagation()}>
            <span className="text-xs sm:text-sm font-medium text-white/80">
              {activeImageIdx + 1} / {allImages.length} &middot; {product.name}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsLightboxZoomed((z) => !z)}
                aria-label={isLightboxZoomed ? 'Zoom out' : 'Zoom in'}
                className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
              >
                {isLightboxZoomed ? <ZoomOut className="w-4 h-4" /> : <ZoomIn className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsLightboxOpen(false);
                  setIsLightboxZoomed(false);
                }}
                aria-label="Close image preview"
                className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div
            className="relative flex-1 my-4 flex items-center justify-center overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className={`relative w-full h-full max-w-4xl max-h-[75vh] transition-transform duration-300 ${
                isLightboxZoomed ? 'scale-150 cursor-zoom-out' : 'cursor-zoom-in'
              }`}
              onClick={() => setIsLightboxZoomed((z) => !z)}
            >
              <Image
                src={activeImage}
                alt={`${product.name} large view`}
                fill
                sizes="100vw"
                className="object-contain"
              />
            </div>

            {allImages.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => handleStepImage(-1)}
                  aria-label="Previous image"
                  className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleStepImage(1)}
                  aria-label="Next image"
                  className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}
          </div>

          {allImages.length > 1 && (
            <div className="flex items-center justify-center gap-2.5 overflow-x-auto py-1" onClick={(e) => e.stopPropagation()}>
              {allImages.map((img, i) => (
                <button
                  key={`${img}-${i}`}
                  type="button"
                  onClick={() => setActiveImageIdx(i)}
                  aria-label={`View photo ${i + 1}`}
                  className={`relative w-14 h-14 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer ${
                    i === activeImageIdx ? 'border-white' : 'border-transparent opacity-60 hover:opacity-100'
                  }`}
                >
                  <Image src={img} alt="" fill sizes="56px" className="object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Accessible Size Guide Modal */}
      {isSizeGuideOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Size Guide"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setIsSizeGuideOpen(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-black/10 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base sm:text-lg font-bold text-[#1D1D1F]">Size Guide</h2>
              <button
                type="button"
                onClick={() => setIsSizeGuideOpen(false)}
                aria-label="Close size guide"
                className="w-8 h-8 rounded-full bg-[#F5F5F7] hover:bg-[#E8E8ED] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-[#1D1D1F]" />
              </button>
            </div>

            <div className="overflow-x-auto">
              {isFootwearProduct(product) ? (
                <table className="w-full text-xs sm:text-sm text-left border-collapse">
                  <thead>
                    <tr className="border-b border-black/10 text-[#6E6E73]">
                      <th className="py-2 pr-3 font-medium">Size</th>
                      <th className="py-2 pr-3 font-medium">EU</th>
                      <th className="py-2 font-medium">Foot Length</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/5">
                    {FOOTWEAR_SIZE_GUIDE.map((row) => (
                      <tr key={row.size}>
                        <td className="py-2 pr-3 font-semibold">{row.size}</td>
                        <td className="py-2 pr-3">{row.eu}</td>
                        <td className="py-2">{row.footLength}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <table className="w-full text-xs sm:text-sm text-left border-collapse">
                  <thead>
                    <tr className="border-b border-black/10 text-[#6E6E73]">
                      <th className="py-2 pr-3 font-medium">Size</th>
                      <th className="py-2 pr-3 font-medium">Chest</th>
                      <th className="py-2 pr-3 font-medium">Waist</th>
                      <th className="py-2 font-medium">Length</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/5">
                    {CLOTHING_SIZE_GUIDE.map((row) => (
                      <tr key={row.size}>
                        <td className="py-2 pr-3 font-semibold">{row.size}</td>
                        <td className="py-2 pr-3">{row.chest}</td>
                        <td className="py-2 pr-3">{row.waist}</td>
                        <td className="py-2">{row.length}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default ProductDetailClient;
