'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Image from 'next/image';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Copy,
  Check,
  Share2,
  MessageCircle,
  ExternalLink,
} from 'lucide-react';
import { formatPrice } from '@/utils/formatPrice';
import { STORE_CONFIG } from '@/data/constants';
import {
  getProductShareUrl,
  getDiscountPercent,
  buildProductShareMessage,
  buildSocialShareUrls,
  trackShareEvent,
} from '@/utils/productShare';

/**
 * Accessible, responsive modal popup for sharing a direct product link
 * across Copy Link, WhatsApp, and Web Share API.
 */
export function ShareProductModal({ product, isOpen, onClose, onNotify }) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [canNativeShare, setCanNativeShare] = useState(false);
  const [imgError, setImgError] = useState(false);
  const urlInputRef = useRef(null);

  const currency = STORE_CONFIG.currency || '₹';

  const productUrl = useMemo(() => {
    if (!product) return '';
    return getProductShareUrl(product, { preferOrigin: true });
  }, [product, isOpen]);

  const discount = useMemo(() => getDiscountPercent(product), [product]);

  const shareUrls = useMemo(() => {
    if (!product || !productUrl) return { whatsappUrl: '#', telegramUrl: '#', facebookUrl: '#' };
    return buildSocialShareUrls(product, productUrl, currency);
  }, [product, productUrl, currency]);

  const thumbnail = useMemo(() => {
    if (!product) return '/assets/images/prod_backpack.jpg';
    const firstFromArray = Array.isArray(product.images) ? product.images.find(Boolean) : '';
    return (product.image && product.image.trim()) || firstFromArray || '/assets/images/prod_backpack.jpg';
  }, [product]);

  useEffect(() => {
    setCopied(false);
    setCopyError(false);
    setImgError(false);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      setCanNativeShare(true);
    }
    if (isOpen && product?.id) {
      trackShareEvent({ productId: product.id, event: 'share_open', channel: 'open' });
    }
  }, [isOpen, product?.id]);

  // Close cleanly on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleCopyLink = async () => {
    if (!productUrl) return;
    let success = false;

    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(productUrl);
        success = true;
      }
    } catch {
      success = false;
    }

    // Fallback when Clipboard API is restricted (e.g. non-secure context or denied permissions)
    if (!success && typeof document !== 'undefined') {
      try {
        const tempInput = document.createElement('textarea');
        tempInput.value = productUrl;
        tempInput.setAttribute('readonly', '');
        tempInput.style.position = 'fixed';
        tempInput.style.left = '-9999px';
        document.body.appendChild(tempInput);
        tempInput.select();
        success = document.execCommand('copy');
        document.body.removeChild(tempInput);
      } catch {
        success = false;
      }
    }

    if (success) {
      setCopyError(false);
      setCopied(true);
      trackShareEvent({ productId: product?.id, event: 'share', channel: 'copy' });
      onNotify?.('success', 'Product link copied!', 'Ready to paste and share anywhere.');
      setTimeout(() => setCopied(false), 2600);
    } else {
      setCopyError(true);
      urlInputRef.current?.focus();
      urlInputRef.current?.select();
      onNotify?.('info', 'Select & Copy Link', 'Clipboard access was blocked — press Ctrl+C / Copy on the highlighted link.');
    }
  };

  const handleNativeShare = async () => {
    if (!product || !productUrl || typeof navigator?.share !== 'function') return;
    try {
      await navigator.share({
        title: `${product.name} | ${STORE_CONFIG.name || 'Nakoda Imitation'}`,
        text: buildProductShareMessage(product, productUrl, currency),
        url: productUrl,
      });
      trackShareEvent({ productId: product.id, event: 'share', channel: 'native' });
    } catch (err) {
      // Ignore intentional user cancel (AbortError); notify only on unexpected failure
      if (err?.name && err.name !== 'AbortError') {
        handleCopyLink();
      }
    }
  };

  const isOutOfStock =
    product?.stockStatus === 'out_of_stock' ||
    (typeof product?.stockCount === 'number' && product.stockCount <= 0);

  return (
    <AnimatePresence>
      {isOpen && product && (
        <div
          className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-modal-title"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            aria-hidden="true"
          />

          {/* Modal Sheet / Card */}
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl border border-black/[0.08] shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-black/[0.06]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-[#F5F5F7] text-[#1D1D1F] flex items-center justify-center">
                  <Share2 className="w-4 h-4" aria-hidden="true" />
                </div>
                <h2 id="share-modal-title" className="text-base sm:text-lg font-bold text-[#1D1D1F] tracking-tight">
                  Share this product
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close share dialog"
                className="w-9 h-9 rounded-full bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[#1D1D1F] flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D1D1F]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-5">
              {/* Product Summary Card */}
              <div className="flex items-center gap-3.5 p-3 rounded-2xl bg-[#F5F5F7]/80 border border-black/[0.05]">
                <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-white border border-black/[0.05] overflow-hidden shrink-0">
                  {!imgError ? (
                    <Image
                      src={thumbnail}
                      alt={product.name || 'Product thumbnail'}
                      fill
                      sizes="80px"
                      onError={() => setImgError(true)}
                      className="object-contain p-1"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[10px] text-[#86868B]">
                      Image
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  {(product.categoryName || product.category) && (
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6E6E73] truncate">
                      {product.categoryName || product.category}
                    </p>
                  )}
                  <h3 className="text-sm font-bold text-[#1D1D1F] leading-snug line-clamp-2">
                    {product.name}
                  </h3>
                  <div className="flex items-center gap-2 flex-wrap pt-0.5">
                    <span className="text-sm font-extrabold text-[#1D1D1F]">
                      {formatPrice(product.price, currency)}
                    </span>
                    {Number(product.oldPrice) > Number(product.price) && (
                      <span className="text-xs text-[#86868B] line-through">
                        {formatPrice(product.oldPrice, currency)}
                      </span>
                    )}
                    {discount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] text-[10px] font-bold">
                        {discount}% OFF
                      </span>
                    )}
                    {isOutOfStock && (
                      <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[10px] font-bold">
                        Out of Stock
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Direct Product Link + Copy Action */}
              <div className="space-y-2">
                <label htmlFor="share-product-url-input" className="block text-xs font-semibold text-[#52525B]">
                  Direct Product Link
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="share-product-url-input"
                    ref={urlInputRef}
                    type="text"
                    readOnly
                    value={productUrl}
                    onClick={(e) => e.currentTarget.select()}
                    aria-label="Direct product link"
                    className="flex-1 min-w-0 h-11 px-3.5 rounded-xl bg-[#F5F5F7] border border-black/[0.08] text-xs sm:text-sm text-[#1D1D1F] font-mono focus:outline-none focus:ring-2 focus:ring-[#1D1D1F]"
                  />
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className={`h-11 px-4 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-1.5 shrink-0 transition-all cursor-pointer active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D1D1F] ${
                      copied
                        ? 'bg-[#059669] text-white shadow-sm'
                        : 'bg-[#1D1D1F] hover:bg-black text-white shadow-xs'
                    }`}
                  >
                    {copied ? (
                      <>
                        <Check className="w-4 h-4 animate-bounce" />
                        <span>Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        <span>Copy Link</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Live Copy Status Feedback */}
                <div aria-live="polite" className="min-h-[18px]">
                  {copied && (
                    <p className="text-xs font-semibold text-[#059669] flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5" />
                      <span>Product link copied!</span>
                    </p>
                  )}
                  {copyError && !copied && (
                    <p className="text-xs font-medium text-amber-700">
                      Clipboard permission unavailable. Please copy the highlighted link above.
                    </p>
                  )}
                </div>
              </div>

              {/* Share Actions */}
              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-[#52525B]">Share via</p>
                <a
                  href={shareUrls.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackShareEvent({ productId: product.id, event: 'share', channel: 'whatsapp' })}
                  className="w-full h-12 px-4 rounded-xl bg-[#25D366]/10 hover:bg-[#25D366]/20 border border-[#25D366]/25 text-[#15803D] text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors active:scale-[0.99]"
                >
                  <MessageCircle className="w-4 h-4 text-[#25D366] shrink-0" />
                  <span>Share on WhatsApp</span>
                  <ExternalLink className="w-3.5 h-3.5 opacity-60" />
                </a>

                {/* Native Device Share API Button (Rendered when browser supports Web Share) */}
                {canNativeShare && (
                  <button
                    type="button"
                    onClick={handleNativeShare}
                    className="w-full h-11 rounded-xl bg-[#F5F5F7] hover:bg-[#E8E8ED] border border-black/[0.08] text-[#1D1D1F] text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer active:scale-[0.99]"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>More Sharing Options</span>
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export default ShareProductModal;
