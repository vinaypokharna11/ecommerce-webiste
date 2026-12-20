'use client';

import { useEffect } from 'react';
import { trackShareEvent } from '@/utils/productShare';

/**
 * TrackProductView
 *
 * Records product visits in localStorage ('nakoda_recent_v3')
 * and logs shared-link visits from messaging/social referrers.
 */
export function TrackProductView({ productId }) {
  useEffect(() => {
    if (!productId || typeof window === 'undefined') return;
    try {
      const raw = localStorage.getItem('nakoda_recent_v3');
      const prev = raw ? JSON.parse(raw) : [];
      const updated = [productId, ...prev.filter((id) => id !== productId)].slice(0, 8);
      localStorage.setItem('nakoda_recent_v3', JSON.stringify(updated));
    } catch (e) {
      console.warn('Failed to track recently viewed product', e);
    }

    try {
      const ref = (document.referrer || '').toLowerCase();
      const params = new URLSearchParams(window.location.search);
      const isSharedVisit =
        params.has('utm_source') ||
        params.get('ref') === 'share' ||
        ref.includes('whatsapp') ||
        ref.includes('t.me') ||
        ref.includes('telegram') ||
        ref.includes('facebook') ||
        ref.includes('instagram');
      if (isSharedVisit) {
        trackShareEvent({ productId, event: 'visit', channel: 'visit' });
      }
    } catch {
      // Non-blocking telemetry
    }
  }, [productId]);

  return null;
}

export default TrackProductView;
