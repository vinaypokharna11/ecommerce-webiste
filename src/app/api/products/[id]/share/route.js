import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import Product from '@/models/Product';
import { ALLOWED_SHARE_CHANNELS } from '@/utils/productShare';

export const dynamic = 'force-dynamic';

const memoryShareMetrics = new Map();

/**
 * Records privacy-safe aggregate product sharing and shared-link visit events.
 */
export async function POST(request, { params }) {
  try {
    const resolvedParams = await Promise.resolve(params);
    const productId = decodeURIComponent(String(resolvedParams?.id || '')).trim();
    if (!productId || productId.length > 120) {
      return NextResponse.json({ success: false, error: 'Invalid product ID' }, { status: 400 });
    }

    const body = await request.json().catch(() => null);
    const channel = String(body?.channel || 'open').trim().toLowerCase();
    if (!ALLOWED_SHARE_CHANNELS.includes(channel)) {
      return NextResponse.json({ success: false, error: 'Invalid share channel' }, { status: 400 });
    }

    // Track outbound shares separately from modal opens and referral visits
    const isOutboundShare = ['copy', 'whatsapp', 'telegram', 'facebook', 'native'].includes(channel);
    const current = memoryShareMetrics.get(productId) || { totalShares: 0, channels: {} };
    if (isOutboundShare) current.totalShares += 1;
    current.channels[channel] = (current.channels[channel] || 0) + 1;
    memoryShareMetrics.set(productId, current);

    const db = await connectToDatabase();
    if (db) {
      const inc = {};
      if (isOutboundShare) inc.shareCount = 1;
      if (['copy', 'whatsapp', 'telegram', 'facebook', 'native', 'visit'].includes(channel)) {
        inc[`shareStats.${channel}`] = 1;
      }
      if (Object.keys(inc).length > 0) {
        await Product.updateOne(
          { id: productId, isDeleted: { $ne: true } },
          { $inc: inc }
        ).catch(() => {});
      }
    }

    return NextResponse.json({ success: true, tracked: channel });
  } catch {
    return NextResponse.json({ success: false, error: 'Failed to record share event' }, { status: 500 });
  }
}
