'use client';

import React, { useState, useCallback, useMemo, useRef, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import dynamic from 'next/dynamic';
import Navbar from '@/components/layout/Navbar';
import HeroSection from '@/components/home/HeroSection';
import Categories from '@/components/product/Categories';
import PopularProducts from '@/components/product/PopularProducts';
import FeatureBenefits from '@/components/home/FeatureBenefits';
import PromoBanner from '@/components/home/PromoBanner';
import RecentlyViewed from '@/components/product/RecentlyViewed';
import Footer from '@/components/layout/Footer';
import BrandLoadingScreen from '@/components/common/BrandLoadingScreen';

// Dynamic code splitting for non-initial off-screen views and heavy modals
const TabSkeleton = () => (
  <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-pulse space-y-6">
    <div className="h-8 bg-neutral-200/70 rounded-2xl w-48" />
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
      {[1, 2, 3, 4].map((n) => (
        <div key={n} className="bg-white rounded-3xl border border-black/5 p-4 space-y-3 shadow-xs">
          <div className="aspect-square bg-neutral-100 rounded-2xl" />
          <div className="h-4 bg-neutral-100 rounded-md w-3/4" />
          <div className="h-4 bg-neutral-100 rounded-md w-1/3" />
        </div>
      ))}
    </div>
  </div>
);

const CatalogPage = dynamic(() => import('@/components/catalog/CatalogPage'), {
  loading: () => <TabSkeleton />,
});

const OffersPage = dynamic(() => import('@/components/offers/OffersPage'), {
  loading: () => <TabSkeleton />,
});

const CartPage = dynamic(() => import('@/components/cart/CartPage'), {
  loading: () => <TabSkeleton />,
});

const ProfilePage = dynamic(() => import('@/components/profile/ProfilePage'), {
  loading: () => <TabSkeleton />,
});

const ContactInquirePage = dynamic(() => import('@/components/contact/ContactInquirePage'), {
  loading: () => <TabSkeleton />,
});

const QuickViewModal = dynamic(() => import('@/components/common/QuickViewModal'));
import { useCatalog } from '@/context/CatalogContext';
import { useAuth } from '@/context/AuthContext';
import { useStore } from '@/context/StoreContext';
import { createHelpWhatsAppUrl } from '@/utils/whatsapp';
import { motion } from 'framer-motion';

function StorefrontContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { products, storeConfig, catalogStats } = useCatalog();
  const { user, openAuthModal } = useAuth();

  const tabParam = searchParams.get('tab');
  const categoryParam = searchParams.get('category');

  const [activeTab, setActiveTab] = useState(() => {
    const validTabs = ['home', 'catalog', 'wishlist', 'offers', 'contact', 'cart', 'profile'];
    return validTabs.includes(tabParam) ? tabParam : 'home';
  });
  const [selectedCategory, setSelectedCategory] = useState(() => categoryParam || 'all');
  const [quickViewProduct, setQuickViewProduct] = useState(null);
  const [inquiryProduct, setInquiryProduct] = useState(null);

  const {
    cartItems,
    wishlist,
    recentlyViewedIds,
    orders,
    totalCartCount,
    addToast,
    recordRecentlyViewed,
    handleClearRecentlyViewed,
    handleAddToCart,
    handleUpdateQuantity,
    handleUpdateSize,
    handleUpdateColor,
    handleToggleFavorite,
    handlePlaceOrder,
  } = useStore();

  // Brand Loading Screen & Navbar Morph Animation state (session-aware)
  const [isBrandLoading, setIsBrandLoading] = useState(true);
  const [isWebsiteReady, setIsWebsiteReady] = useState(false);
  const [isLogoHidden, setIsLogoHidden] = useState(true);

  // Safety fallback: ensure website is always revealed after 2.5s maximum
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsWebsiteReady(true);
      setIsLogoHidden(false);
      setIsBrandLoading(false);
    }, 2500);
    return () => clearTimeout(timer);
  }, []);

  // Synchronize activeTab whenever searchParams changes (e.g. Back/Forward navigation, direct links)
  useEffect(() => {
    const validTabs = ['home', 'catalog', 'offers', 'contact', 'cart', 'wishlist', 'profile'];
    const currentTab = tabParam && validTabs.includes(tabParam) ? tabParam : 'home';
    setActiveTab(currentTab);
    if (categoryParam) {
      setSelectedCategory(categoryParam);
    }
  }, [tabParam, categoryParam]);

  // Synchronize activeTab on browser Back/Forward (popstate event)
  useEffect(() => {
    const handlePopState = (e) => {
      if (e?.state?.modal === 'product-quickview' || quickViewProduct) {
        return;
      }
      const urlParams = new URLSearchParams(window.location.search);
      const tab = urlParams.get('tab');
      const validTabs = ['home', 'catalog', 'offers', 'contact', 'cart', 'wishlist', 'profile'];
      setActiveTab(tab && validTabs.includes(tab) ? tab : 'home');
      const cat = urlParams.get('category');
      if (cat) setSelectedCategory(cat);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [quickViewProduct]);

  // Ensure the page always starts from the top whenever switching tabs/pages from navbar
  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(new Event('nakoda:scroll-to-top'));
  }, [activeTab]);

  // Preload tab component bundles during idle time so tab clicks render instantly
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const preloadTabs = () => {
      import('@/components/catalog/CatalogPage');
      import('@/components/offers/OffersPage');
      import('@/components/cart/CartPage');
      import('@/components/profile/ProfilePage');
      import('@/components/contact/ContactInquirePage');
    };

    if ('requestIdleCallback' in window) {
      window.requestIdleCallback(preloadTabs, { timeout: 1500 });
    } else {
      setTimeout(preloadTabs, 600);
    }
  }, []);



  // Nav item interaction with smooth browser URL synchronization and instant top scroll
  const handleNavClick = (id, label) => {
    if (id === 'admin') {
      router.push('/admin');
      return;
    }
    const routableTabs = ['home', 'catalog', 'offers', 'contact', 'cart', 'wishlist', 'profile'];
    if (routableTabs.includes(id)) {
      if (id !== 'contact') setInquiryProduct(null);
      setActiveTab(id);
      const newUrl = id === 'home' ? '/' : `/?tab=${id}`;
      if (typeof window !== 'undefined') {
        window.history.pushState({ tab: id }, '', newUrl);
        window.dispatchEvent(new Event('nakoda:scroll-to-top'));
        if (window.__lenis) {
          window.__lenis.scrollTo(0, { immediate: true });
        }
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
      }
    }
  };

  // Product inquiry jump handler
  const handleOpenProductInquiry = (product) => {
    setInquiryProduct(product);
    setActiveTab('contact');
    if (typeof window !== 'undefined') {
      window.history.pushState({ tab: 'contact' }, '', `/?tab=contact&product=${product?.id || ''}`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Category click interaction on Home page (navigates to catalog filtered by category)
  const handleCategoryClick = (category) => {
    const catId = typeof category === 'string' ? category : (category?.id || 'all');
    handleExploreCatalog(catId);
  };

  const handleResetCategory = () => {
    setSelectedCategory('all');
  };

  // Quick view handler with tracking
  const handleQuickView = (product) => {
    if (product?.id) recordRecentlyViewed(product.id);
    setQuickViewProduct(product);
  };



  // General Explore Catalog helper
  const handleExploreCatalog = (categoryId = 'all') => {
    setSelectedCategory(categoryId);
    setActiveTab('catalog');
    const newUrl = categoryId && categoryId !== 'all' 
      ? `/?tab=catalog&category=${categoryId}` 
      : '/?tab=catalog';
    if (typeof window !== 'undefined') {
      window.history.pushState({ tab: 'catalog', category: categoryId }, '', newUrl);
      window.dispatchEvent(new Event('nakoda:scroll-to-top'));
      if (window.__lenis) {
        window.__lenis.scrollTo(0, { immediate: true });
      }
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    }
  };

  // Footer navigation
  const handleFooterLinkClick = (label, tabId, cat) => {
    if (tabId === 'catalog') {
      handleExploreCatalog(cat || 'all');
      return;
    }
    if (tabId && ['home', 'wishlist', 'offers', 'contact', 'cart', 'profile'].includes(tabId)) {
      handleNavClick(tabId, label);
      return;
    }

    const lower = (label || '').toLowerCase();
    if (lower.includes('catalog') || lower.includes('product') || lower.includes('shop') || lower.includes('men') || lower.includes('women') || lower.includes('electro') || lower.includes('trend')) {
      handleExploreCatalog(cat || 'all');
    } else if (lower.includes('wishlist')) {
      setActiveTab('wishlist');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (lower.includes('offer') || lower.includes('deal') || lower.includes('coupon') || lower.includes('discount')) {
      setActiveTab('offers');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (lower.includes('contact') || lower.includes('help') || lower.includes('support') || lower.includes('inquir') || lower.includes('bulk')) {
      setActiveTab('contact');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (lower.includes('profile') || lower.includes('account') || lower.includes('order')) {
      setActiveTab('profile');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (lower.includes('cart') || lower.includes('bag') || lower.includes('checkout')) {
      setActiveTab('cart');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (lower.includes('whatsapp')) {
      window.open(createHelpWhatsAppUrl(storeConfig.whatsappNumber), '_blank');
    } else if (lower.includes('about')) {
      addToast('info', 'Store Location 📍', `${storeConfig.name}, ${storeConfig.address}. Open: ${storeConfig.hours}`);
    } else if (lower.includes('return') || lower.includes('shipping')) {
      setActiveTab('contact');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (lower.includes('admin')) {
      router.push('/admin/login');
    } else if (lower.includes('privacy') || lower.includes('terms') || lower.includes('cookie')) {
      setActiveTab('profile');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      handleNavClick(lower, label);
    }
  };

  return (
    <div className="relative min-h-screen bg-[#FBFBFD] text-[#1D1D1F] flex flex-col font-sans overflow-x-hidden selection:bg-[#0071E3] selection:text-white">
      
      {/* Brand Loading Screen with Navbar Morph Animation */}
      {isBrandLoading && (
        <BrandLoadingScreen
          onLanded={() => {
            setIsLogoHidden(false);
            setIsWebsiteReady(true);
          }}
          onComplete={() => {
            setIsWebsiteReady(true);
            setIsBrandLoading(false);
          }}
        />
      )}

      {/* Primary Navigation Header (Hidden until website is ready) */}
      <Navbar
        cartCount={totalCartCount}
        wishlistCount={Object.keys(wishlist).length}
        activeTab={activeTab}
        onNavClick={handleNavClick}
        onExploreClick={handleExploreCatalog}
        user={user}
        isLogoHidden={isLogoHidden}
        isHidden={!isWebsiteReady}
      />

      {/* Main Content Area & Footer: Revealed ONLY after website is loaded properly */}
      <div className={`flex-1 flex flex-col transition-opacity duration-600 ease-out ${isWebsiteReady ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
        <main className="flex-1 w-full">
        {activeTab === 'home' && (
          <>
            <HeroSection 
              onExploreClick={handleExploreCatalog}
              onNavClick={handleNavClick}
              cartCount={totalCartCount}
              user={user}
              activeTab={activeTab}
            />
            <Categories
              selectedCategory={selectedCategory}
              onCategoryClick={handleCategoryClick}
              onExploreCatalog={handleExploreCatalog}
            />
            <PopularProducts
              cartItems={cartItems}
              wishlist={wishlist}
              selectedCategory={selectedCategory}
              onResetCategory={handleResetCategory}
              onAddToCart={handleAddToCart}
              onUpdateQuantity={handleUpdateQuantity}
              onUpdateSize={handleUpdateSize}
              onToggleFavorite={handleToggleFavorite}
              onViewAllClick={() => handleExploreCatalog('all')}
              onQuickView={handleQuickView}
              onNotify={addToast}
            />
            <FeatureBenefits />
            <PromoBanner onCheckOffers={() => handleNavClick('offers', 'Offers')} />
            <RecentlyViewed
              products={products}
              recentlyViewedIds={recentlyViewedIds}
              wishlist={wishlist}
              onAddToCart={handleAddToCart}
              onQuickView={handleQuickView}
              onToggleFavorite={handleToggleFavorite}
              onExploreCatalog={() => handleExploreCatalog('all')}
              onClearRecent={handleClearRecentlyViewed}
            />
          </>
        )}

        {activeTab === 'catalog' && (
          <CatalogPage
            cartItems={cartItems}
            wishlist={wishlist}
            initialCategory={selectedCategory}
            onAddToCart={handleAddToCart}
            onUpdateQuantity={handleUpdateQuantity}
            onUpdateSize={handleUpdateSize}
            onToggleFavorite={handleToggleFavorite}
            onQuickView={handleQuickView}
            onInquire={handleOpenProductInquiry}
            onNotify={addToast}
          />
        )}

        {activeTab === 'offers' && (
          <OffersPage onExploreCatalog={() => handleExploreCatalog('all')} />
        )}

        {activeTab === 'contact' && (
          <ContactInquirePage
            initialMode={inquiryProduct ? 'inquire' : 'contact'}
            selectedProduct={inquiryProduct}
            onNotify={addToast}
            onExploreCatalog={() => handleExploreCatalog('all')}
          />
        )}

        {(activeTab === 'cart' || activeTab === 'wishlist') && (
          <CartPage
            initialTab={activeTab === 'wishlist' ? 'wishlist' : 'cart'}
            cartItems={cartItems}
            wishlist={wishlist}
            products={products}
            onUpdateQuantity={handleUpdateQuantity}
            onUpdateSize={handleUpdateSize}
            onUpdateColor={handleUpdateColor}
            onAddToCart={handleAddToCart}
            onToggleFavorite={handleToggleFavorite}
            onQuickView={handleQuickView}
            onExploreCatalog={() => handleExploreCatalog('all')}
            onPlaceOrder={handlePlaceOrder}
          />
        )}

        {activeTab === 'profile' && (
          <ProfilePage
            orders={orders}
            onExploreCatalog={() => handleExploreCatalog('all')}
            onNavigate={handleNavClick}
          />
        )}
      </main>


      {/* Footer */}
        <Footer onLinkClick={handleFooterLinkClick} />
      </div>

      {/* Global Quick View Details Modal */}
      <QuickViewModal
        product={quickViewProduct}
        isOpen={!!quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
        onAddToCart={handleAddToCart}
        cartQuantity={quickViewProduct ? (cartItems[quickViewProduct.id]?.quantity || 0) : 0}
        onUpdateQuantity={handleUpdateQuantity}
        isFavorite={quickViewProduct ? !!wishlist[quickViewProduct.id] : false}
        onToggleFavorite={handleToggleFavorite}
        onNotify={addToast}
      />
    </div>
  );
}

export default function StorefrontPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FBFBFD]" />}>
      <StorefrontContent />
    </Suspense>
  );
}
