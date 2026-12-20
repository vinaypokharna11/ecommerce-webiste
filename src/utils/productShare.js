import { formatPrice } from './formatPrice';

export const DEFAULT_SITE_URL = 'https://nakodaimitation.vercel.app';
export const DEFAULT_OG_IMAGE_PATH = '/assets/images/nakoda/hero.jpg';
export const ALLOWED_SHARE_CHANNELS = ['open', 'copy', 'whatsapp', 'telegram', 'facebook', 'native', 'visit'];

/**
 * Returns the configured canonical base URL without trailing slash.
 */
export function getSiteBaseUrl() {
  const configured = (process.env.NEXT_PUBLIC_SITE_URL || '').trim().replace(/\/+$/, '');
  return configured || DEFAULT_SITE_URL;
}

/**
 * Returns the stable canonical path for a product using its permanent unique ID (never array index).
 */
export function getProductPath(productOrId) {
  const rawId =
    typeof productOrId === 'string'
      ? productOrId
      : productOrId?.id || productOrId?.sku || '';
  const cleanId = String(rawId || '').trim();
  if (!cleanId) return '/?tab=catalog';
  return `/product/${encodeURIComponent(cleanId)}`;
}

/**
 * Builds the canonical or environment-appropriate share URL for a product.
 */
export function getProductShareUrl(productOrId, { preferOrigin = true } = {}) {
  const path = getProductPath(productOrId);
  if (preferOrigin && typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin.replace(/\/+$/, '')}${path}`;
  }
  return `${getSiteBaseUrl()}${path}`;
}

/**
 * Ensures product images resolve to an absolute HTTPS URL suitable for Open Graph scrapers.
 */
export function resolveAbsoluteImageUrl(imageUrl, baseUrl = getSiteBaseUrl()) {
  const cleanBase = String(baseUrl || DEFAULT_SITE_URL).replace(/\/+$/, '');
  const fallback = `${cleanBase}${DEFAULT_OG_IMAGE_PATH}`;

  if (!imageUrl || typeof imageUrl !== 'string') return fallback;
  const trimmed = imageUrl.trim();
  if (!trimmed || trimmed.startsWith('data:')) return fallback;

  if (trimmed.startsWith('https://')) return trimmed;
  if (trimmed.startsWith('http://')) {
    return trimmed.replace(/^http:\/\//i, 'https://');
  }
  if (trimmed.startsWith('//')) {
    return `https:${trimmed}`;
  }

  try {
    return new URL(trimmed.startsWith('/') ? trimmed : `/${trimmed}`, `${cleanBase}/`).toString();
  } catch {
    return fallback;
  }
}

/**
 * Computes discount percentage cleanly when oldPrice exceeds selling price.
 */
export function getDiscountPercent(product) {
  if (!product) return 0;
  const explicit = Number(product.discountPercent) || 0;
  if (explicit > 0) return explicit;
  const price = Number(product.price) || 0;
  const oldPrice = Number(product.oldPrice) || 0;
  if (oldPrice > price && price > 0) {
    return Math.round(((oldPrice - price) / oldPrice) * 100);
  }
  return 0;
}

/**
 * Formats the prefilled product sharing message for WhatsApp, Telegram, and Web Share.
 */
export function buildProductShareMessage(product, productUrl, currency = '₹') {
  const name = product?.name || 'Product';
  const price = formatPrice(product?.price || 0, currency);
  const oldPriceNum = Number(product?.oldPrice) || 0;
  const priceNum = Number(product?.price) || 0;

  const lines = [
    'Hey! Check out this product from Nakoda Imitation.',
    '',
    name,
    '',
    `Price: ${price}`,
  ];

  if (oldPriceNum > priceNum) {
    lines.push(`Original Price: ${formatPrice(oldPriceNum, currency)}`);
  }

  lines.push('', 'Check it out here:', productUrl);
  return lines.join('\n');
}

/**
 * Builds direct social sharing URLs without tying them to the store support WhatsApp number.
 */
export function buildSocialShareUrls(product, productUrl, currency = '₹') {
  const message = buildProductShareMessage(product, productUrl, currency);
  const shortText = `${product?.name || 'Product'} — ${formatPrice(product?.price || 0, currency)} at Nakoda Imitation`;

  return {
    whatsappUrl: `https://wa.me/?text=${encodeURIComponent(message)}`,
    telegramUrl: `https://t.me/share/url?url=${encodeURIComponent(productUrl)}&text=${encodeURIComponent(shortText)}`,
    facebookUrl: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(productUrl)}`,
  };
}

/**
 * Records privacy-safe product sharing and shared-link visit events.
 */
export function trackShareEvent({ productId, event = 'share', channel = 'open' }) {
  if (typeof window === 'undefined' || !productId) return;
  const normalizedChannel = ALLOWED_SHARE_CHANNELS.includes(channel) ? channel : 'open';

  try {
    window.dispatchEvent(
      new CustomEvent('nakoda:share-event', {
        detail: { productId, event, channel: normalizedChannel, timestamp: Date.now() },
      })
    );
    if (typeof window.gtag === 'function') {
      window.gtag('event', event === 'visit' ? 'shared_product_visit' : 'share', {
        content_type: 'product',
        item_id: productId,
        method: normalizedChannel,
      });
    }
  } catch {
    // Non-blocking browser telemetry
  }

  const endpoint = `/api/products/${encodeURIComponent(productId)}/share`;
  const payload = JSON.stringify({ event, channel: normalizedChannel });

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([payload], { type: 'application/json' });
      if (navigator.sendBeacon(endpoint, blob)) return;
    }
    fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Never block share UX if telemetry fails
  }
}
