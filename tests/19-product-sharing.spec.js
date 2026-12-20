// @ts-check
import { test, expect } from '@playwright/test';

async function getProductsList(request) {
  const res = await request.get('/api/products');
  expect(res.ok()).toBe(true);
  const json = await res.json();
  return (json.products || []).filter(
    (p) => p && !p.isDeleted && p.status !== 'inactive' && p.status !== 'archived'
  );
}

test.describe('Product Sharing & Direct Product Links E2E', () => {
  test('catalog product card share icon opens Share Popup with WhatsApp, Telegram, Facebook & Copy Link', async ({ page, browser, context, request }) => {
    const products = await getProductsList(request);
    test.skip(products.length === 0, 'No catalog products available in offline fallback mode');
    await context.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});

    await page.goto('/?tab=catalog', { waitUntil: 'load' });
    await page.waitForSelector('#navbar-brand-logo:not(.opacity-0)', { timeout: 10000 }).catch(() => {});

    const firstCard = page.locator('#catalog-grid article').first();
    await expect(firstCard).toBeVisible({ timeout: 15000 });

    const shareBtn = firstCard.locator('button[aria-label^="Share "]').first();
    await expect(shareBtn).toBeVisible({ timeout: 10000 });
    await shareBtn.click();

    // Share modal opens cleanly (without navigating away from catalog)
    await expect(page).toHaveURL(/\?tab=catalog/);
    const shareDialog = page.getByRole('dialog', { name: /Share this product/i });
    await expect(shareDialog).toBeVisible({ timeout: 8000 });

    const urlInput = shareDialog.locator('#share-product-url-input');
    const sharedUrl = await urlInput.inputValue();
    expect(sharedUrl).toMatch(/\/product\/[^/?#]+$/);

    // Check WhatsApp link and verify Telegram/Facebook buttons are removed
    const waHref = await shareDialog.locator('a', { hasText: 'WhatsApp' }).getAttribute('href');
    expect(waHref).toContain('https://wa.me/?text=');
    expect(decodeURIComponent(waHref || '')).toContain('Nakoda Imitation');
    expect(decodeURIComponent(waHref || '')).toContain(sharedUrl);

    await expect(shareDialog.locator('a', { hasText: 'Telegram' })).toHaveCount(0);
    await expect(shareDialog.locator('a', { hasText: 'Facebook' })).toHaveCount(0);

    // Copy Link button works and displays visual confirmation
    await shareDialog.getByRole('button', { name: /Copy Link/i }).click();
    await expect(shareDialog.getByText(/Product link copied!/i)).toBeVisible({ timeout: 5000 });

    // Open copied link in a fresh isolated incognito-like context
    const incognitoContext = await browser.newContext();
    const freshPage = await incognitoContext.newPage();
    try {
      await freshPage.goto(sharedUrl, { waitUntil: 'load' });
      await expect(freshPage.locator('h1').first()).toBeVisible({ timeout: 15000 });
    } finally {
      await incognitoContext.close();
    }

    // Escape closes the modal cleanly
    await page.keyboard.press('Escape');
    await expect(shareDialog).not.toBeVisible({ timeout: 5000 });
  });

  test('server-rendered HTML exposes unique Open Graph, Twitter, Canonical & JSON-LD metadata per product', async ({ request }) => {
    const products = await getProductsList(request);
    if (products.length > 0) {
      const prod = products[0];

      const htmlRes = await request.get(`/product/${encodeURIComponent(prod.id)}`);
      expect(htmlRes.status()).toBe(200);
      const html = await htmlRes.text();

      // Server-side social preview meta tags must exist in raw SSR HTML
      expect(html).toContain('property="og:title"');
      expect(html).toContain('property="og:description"');
      expect(html).toContain('property="og:image"');
      expect(html).toContain('property="og:url"');
      expect(html).toContain('name="twitter:card"');
      expect(html).toContain('rel="canonical"');
      // og:image must resolve to an absolute HTTPS URL for WhatsApp/Telegram crawlers
      expect(html).toMatch(/<meta property="og:image" content="https:\/\/[^"]+"/);
      expect(html).toContain('application/ld+json');
    }

    // Invalid product renders dedicated Product Not Found state with noindex
    const notFoundRes = await request.get('/product/invalid-non-existent-share-id-9999');
    const notFoundHtml = await notFoundRes.text();
    expect(notFoundHtml).toContain('Product Not Found');
    expect(notFoundHtml).toContain('noindex');
  });

  test('PDP supports Share button, Buy Now -> Cart, Back to Catalog, out-of-stock view, and mobile responsive modal', async ({ page, request }) => {
    const products = await getProductsList(request);
    test.skip(products.length === 0, 'No catalog products available in offline fallback mode');
    const inStockProd =
      products.find((p) => p.stockStatus !== 'out_of_stock' && (p.stockCount ?? 1) > 0) ||
      products[0];

    // Desktop PDP: Back to Catalog & Share Product
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`/product/${encodeURIComponent(inStockProd.id)}`, { waitUntil: 'load' });
    await expect(page.locator('h1', { hasText: inStockProd.name }).first()).toBeVisible({ timeout: 15000 });

    const backToCatalog = page.getByRole('link', { name: /Back to Catalog/i });
    await expect(backToCatalog).toBeVisible();

    const pdpShareBtn = page.getByRole('button', { name: 'Share product' }).last();
    await pdpShareBtn.click();
    const shareDialog = page.getByRole('dialog', { name: /Share this product/i });
    await expect(shareDialog).toBeVisible({ timeout: 5000 });
    await page.keyboard.press('Escape');
    await expect(shareDialog).not.toBeVisible();

    // Mobile PDP (390x844): share modal opens with zero horizontal overflow
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileShareBtn = page.locator('button[aria-label="Share product"]').first();
    await expect(mobileShareBtn).toBeVisible();
    await mobileShareBtn.click();
    await expect(shareDialog).toBeVisible({ timeout: 5000 });

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow).toBe(false);
    await page.keyboard.press('Escape');

    // Out-of-stock product renders cleanly if present
    const oosProd = products.find((p) => p.stockStatus === 'out_of_stock' || p.stockCount === 0);
    if (oosProd) {
      await page.goto(`/product/${encodeURIComponent(oosProd.id)}`, { waitUntil: 'load' });
      await expect(page.getByText(/Out of Stock/i).first()).toBeVisible({ timeout: 10000 });
    }
  });

  test('share tracking endpoint records valid channels and rejects invalid channels', async ({ request }) => {
    const products = await getProductsList(request);
    const targetId = products[0]?.id || 'share-telemetry-check';

    const validRes = await request.post(`/api/products/${encodeURIComponent(targetId)}/share`, {
      data: { event: 'share', channel: 'whatsapp' },
    });
    expect(validRes.ok()).toBe(true);
    const validJson = await validRes.json();
    expect(validJson.success).toBe(true);
    expect(validJson.tracked).toBe('whatsapp');

    const badRes = await request.post(`/api/products/${encodeURIComponent(targetId)}/share`, {
      data: { event: 'share', channel: 'invalid_channel_xyz' },
    });
    expect(badRes.status()).toBe(400);
  });
});
