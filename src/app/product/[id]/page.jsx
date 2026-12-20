import React, { cache } from 'react';
import { notFound } from 'next/navigation';
import { getProductByIdDB, getCatalogBundle } from '@/lib/db';
import { TrackProductView } from '@/components/product/TrackProductView';
import { ProductDetailClient } from '@/components/product/ProductDetailClient';
import {
  getSiteBaseUrl,
  getProductPath,
  resolveAbsoluteImageUrl,
  getDiscountPercent,
} from '@/utils/productShare';

export const dynamic = 'force-dynamic';

const getProductCached = cache(async (rawKey) => {
  return getProductByIdDB(rawKey);
});

export async function generateMetadata({ params }) {
  const resolvedParams = await Promise.resolve(params);
  const rawKey = resolvedParams?.id ?? resolvedParams?.slug;
  const product = await getProductCached(rawKey);

  if (!product || product.isDeleted || product.status === 'inactive' || product.status === 'archived') {
    notFound();
  }

  const baseUrl = getSiteBaseUrl();
  const canonicalUrl = `${baseUrl}${getProductPath(product)}`;
  const rawImage = product.image || (Array.isArray(product.images) && product.images[0]) || '';
  const absoluteImageUrl = resolveAbsoluteImageUrl(rawImage, baseUrl);
  const priceText = `₹${Number(product.price || 0).toLocaleString('en-IN')}`;
  const discount = getDiscountPercent(product);
  const priceSummary = discount > 0 ? `${priceText} (${discount}% OFF)` : priceText;

  const title = `${product.name} — ${priceText} | Nakoda Imitation`;
  const description = product.description
    ? `${priceSummary} · ${product.description}`
    : `Shop ${product.name} for ${priceSummary} at Nakoda Imitation with fast delivery across India.`;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: 'Nakoda Imitation',
      locale: 'en_IN',
      images: [
        {
          url: absoluteImageUrl,
          width: 1200,
          height: 1200,
          alt: product.name,
        },
      ],
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [absoluteImageUrl],
    },
  };
}

export default async function ProductDetailPage({ params }) {
  const resolvedParams = await Promise.resolve(params);
  const rawKey = resolvedParams?.id ?? resolvedParams?.slug;
  const [product, bundle] = await Promise.all([
    getProductCached(rawKey),
    getCatalogBundle().catch(() => ({ products: [] })),
  ]);
  const allProducts = bundle?.products || [];

  if (!product || product.isDeleted || product.status === 'inactive' || product.status === 'archived') {
    notFound();
  }

  const safeProduct = JSON.parse(JSON.stringify(product));
  const safeRelated = JSON.parse(
    JSON.stringify(
      (allProducts || [])
        .filter((p) => p && p.id !== product.id && p.isDeleted !== true && p.status !== 'inactive' && p.status !== 'archived')
        .slice(0, 12)
    )
  );

  const baseUrl = getSiteBaseUrl();
  const canonicalUrl = `${baseUrl}${getProductPath(product)}`;
  const rawImages = Array.isArray(product.images) && product.images.length > 0 ? product.images : [product.image];
  const absoluteImages = rawImages
    .filter(Boolean)
    .map((img) => resolveAbsoluteImageUrl(img, baseUrl));
  const ldImages = absoluteImages.length > 0 ? absoluteImages : [resolveAbsoluteImageUrl('', baseUrl)];

  const ratingVal = product.rating ? Number(product.rating).toFixed(1) : '0.0';
  const reviewsCount = product.reviews || 0;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    image: ldImages,
    description: product.description || `${product.name} - Nakoda Imitation`,
    sku: product.sku || product.id,
    brand: {
      '@type': 'Brand',
      name: 'Nakoda Imitation',
    },
    offers: {
      '@type': 'Offer',
      price: product.price,
      priceCurrency: 'INR',
      availability:
        product.stockStatus === 'out_of_stock' || product.stockCount <= 0
          ? 'https://schema.org/OutOfStock'
          : 'https://schema.org/InStock',
      url: canonicalUrl,
      seller: {
        '@type': 'Organization',
        name: 'Nakoda Imitation',
      },
    },
    ...(reviewsCount > 0
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: ratingVal,
            reviewCount: reviewsCount,
          },
        }
      : {}),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <TrackProductView productId={product.id || rawKey} />
      <ProductDetailClient product={safeProduct} initialRelatedProducts={safeRelated} />
    </>
  );
}
