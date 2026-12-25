// @ts-check
import { test, expect } from '@playwright/test';

async function getActiveProduct(request) {
  const res = await request.get('/api/products');
  expect(res.ok()).toBe(true);
  const json = await res.json();
  const list = (json.products || []).filter(
    (p) => p && !p.isDeleted && p.status !== 'inactive' && p.status !== 'archived'
  );
  expect(list.length).toBeGreaterThan(0);
  // Prefer an in-stock product with multiple images or variants if available
  return (
    list.find((p) => p.stockStatus !== 'out_of_stock' && (p.stockCount ?? 1) > 0 && (p.images?.length > 1 || p.sizes?.length > 0)) ||
    list.find((p) => p.stockStatus !== 'out_of_stock' && (p.stockCount ?? 1) > 0) ||
    list[0]
  );
}

test.describe('Product Detail Page (PDP) End-to-End', () => {
  test('clicking a product on homepage and catalog navigates to reusable PDP', async ({ page }) => {
    const consoleErrors = [];
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.goto('/?tab=catalog', { waitUntil: 'load' });
    await page.waitForSelector('#navbar-brand-logo:not(.opacity-0)', { timeout: 10000 }).catch(() => {});

    const firstCard = page.locator('#catalog-grid article').first();
    await expect(firstCard).toBeVisible({ timeout: 15000 });
    await firstCard.click();

    await expect(page).toHaveURL(/\/product\//, { timeout: 15000 });
    await expect(page.locator('h1').first()).toBeVisible({ timeout: 20000 });
    expect(consoleErrors).toEqual([]);
  });

  test('supports direct /product/[id] and /products/[slug] access, page reload, and browser navigation', async ({ page, request }) => {
    const prod = await getActiveProduct(request);

    await page.goto(`/product/${encodeURIComponent(prod.id)}`, { waitUntil: 'load' });
    await expect(page.locator('h1', { hasText: prod.name }).first()).toBeVisible({ timeout: 20000 });

    // Reload directly on PDP
    await page.reload({ waitUntil: 'load' });
    await expect(page.locator('h1', { hasText: prod.name }).first()).toBeVisible({ timeout: 20000 });

    // Plural /products/[slug] route works identically
    await page.goto(`/products/${encodeURIComponent(prod.id)}`, { waitUntil: 'load' });
    await expect(page.locator('h1', { hasText: prod.name }).first()).toBeVisible({ timeout: 20000 });

    // Invalid product shows dedicated Product Not Found 404 view
    await page.goto('/product/non-existent-pdp-product-9999', { waitUntil: 'load' });
    await expect(page.getByText(/Product Not Found|Page Not Found/i).first()).toBeVisible({ timeout: 15000 });
  });

  test('desktop PDP interactions: gallery zoom modal, variant selection, qty, Add to Cart, wishlist & tabs', async ({ page, request }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const prod = await getActiveProduct(request);

    await page.goto(`/product/${encodeURIComponent(prod.id)}`, { waitUntil: 'load' });
    await expect(page.locator('h1').first()).toBeVisible({ timeout: 20000 });

    // Capture desktop screenshot for visual review
    await page.screenshot({
      path: 'C:/Users/visha/.gemini/antigravity/brain/c791f554-30e9-4b11-9558-f047fb0a4273/pdp_desktop.png',
      fullPage: false,
    });

    // Open Lightbox zoom modal and close via Escape
    const zoomBtn = page.getByRole('button', { name: /Open full-screen product gallery/i }).first();
    await expect(zoomBtn).toBeVisible();
    await zoomBtn.click();
    const namePattern = prod.name.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    const lightbox = page.getByRole('dialog', { name: new RegExp(namePattern, 'i') });
    await expect(lightbox).toBeVisible({ timeout: 5000 });
    await page.keyboard.press('Escape');
    await expect(lightbox).not.toBeVisible();

    // Switch product detail tabs
    const shippingTab = page.getByRole('tab', { name: /Shipping & Returns/i });
    await expect(shippingTab).toBeVisible();
    await shippingTab.click();
    await expect(shippingTab).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByText(/Express Pan-India delivery/i).first()).toBeVisible();

    // Select an available size if the product has size buttons
    const enabledSize = page.locator('button[aria-label^="Select size "]:not([disabled])').first();
    if ((await enabledSize.count()) > 0 && (await enabledSize.isVisible())) {
      await enabledSize.click();
    }

    // Increment quantity if stock allows
    const incBtn = page.getByRole('button', { name: 'Increase quantity' }).first();
    if (await incBtn.isEnabled().catch(() => false)) {
      await incBtn.click();
    }

    // Add to Cart and verify bag count increments and persists to /?tab=cart
    const addBtn = page.getByRole('button', { name: /Add to Cart/i }).first();
    if (await addBtn.isVisible().catch(() => false)) {
      await addBtn.click();
      await page.waitForTimeout(500);
      const cartNavBtn = page.locator('button[aria-label="Shopping Cart"]').first();
      const countText = await cartNavBtn.innerText();
      expect(parseInt(countText.replace(/\D/g, '') || '0', 10)).toBeGreaterThan(0);

      // Navigate to cart via Navbar and confirm item is present
      await cartNavBtn.click();
      await expect(page).toHaveURL(/tab=cart/, { timeout: 8000 });
      await expect(page.getByText(prod.name).first()).toBeVisible({ timeout: 8000 });
    }
  });

  test('mobile and tablet PDP layouts render properly without horizontal overflow across all viewports', async ({ page, request }) => {
    const prod = await getActiveProduct(request);
    await page.goto(`/product/${encodeURIComponent(prod.id)}`, { waitUntil: 'load' });
    await expect(page.locator('h1').first()).toBeVisible({ timeout: 20000 });

    // Mobile screenshot (390x844)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(300);
    await page.screenshot({
      path: 'C:/Users/visha/.gemini/antigravity/brain/c791f554-30e9-4b11-9558-f047fb0a4273/pdp_mobile.png',
      fullPage: false,
    });

    // Tablet screenshot (820x1180)
    await page.setViewportSize({ width: 820, height: 1180 });
    await page.waitForTimeout(300);
    await page.screenshot({
      path: 'C:/Users/visha/.gemini/antigravity/brain/c791f554-30e9-4b11-9558-f047fb0a4273/pdp_tablet.png',
      fullPage: false,
    });

    // Verify all required breakpoints have zero horizontal overflow
    const widths = [320, 360, 375, 390, 414, 430, 480, 600, 768, 820, 912, 1024, 1280, 1366, 1440, 1600, 1920];
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      await page.waitForTimeout(120);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `Horizontal overflow on PDP at ${width}px`).toBeLessThanOrEqual(2);
    }
  });

  test('related products section excludes current product and navigates between products', async ({ page, request }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const prod = await getActiveProduct(request);

    await page.goto(`/product/${encodeURIComponent(prod.id)}`, { waitUntil: 'domcontentloaded' });
    const relatedHeading = page.getByRole('heading', { name: 'You May Also Like' });
    if (await relatedHeading.isVisible({ timeout: 5000 }).catch(() => false)) {
      const relatedSection = page.locator('section[aria-label="Related products"]');
      const relatedLinks = relatedSection.locator(`a[href*="/product/${encodeURIComponent(prod.id)}"]`);
      expect(await relatedLinks.count()).toBe(0);

      const firstRelated = relatedSection.locator('article a').first();
      await firstRelated.click();
      await expect(page).not.toHaveURL(new RegExp(prod.id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), { timeout: 10000 });
      await expect(page).toHaveURL(/\/product\//, { timeout: 10000 });
    }
  });

  test('Quick View Modal opens cleanly with product image and close action', async ({ page }) => {
    const consoleErrors = [];
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/?tab=catalog', { waitUntil: 'load' });
    await page.waitForSelector('#navbar-brand-logo:not(.opacity-0)', { timeout: 10000 }).catch(() => {});

    const firstCard = page.locator('#catalog-grid article').first();
    await expect(firstCard).toBeVisible({ timeout: 15000 });
    await firstCard.hover();
    await firstCard.getByRole('button', { name: 'Quick View' }).click({ force: true });

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 8000 });
    await expect(dialog.locator('img').first()).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible({ timeout: 5000 });
    expect(consoleErrors).toEqual([]);
  });

  test('displays only available sizes and shows exact stock count (< 5) when clicking plus', async ({ page, request }) => {
    const res = await request.get('/api/products');
    expect(res.ok()).toBe(true);
    const json = await res.json();
    const list = (json.products || []).filter((p) => p && !p.isDeleted && p.status !== 'inactive' && p.status !== 'archived');

    // 1) Verify catalog cards and PDP never render unavailable crossed-out sizes
    await page.goto('/?tab=catalog', { waitUntil: 'load' });
    await page.waitForSelector('#catalog-grid article', { timeout: 15000 });
    expect(await page.locator('#catalog-grid article button[aria-label*="unavailable"]').count()).toBe(0);

    const sizedProd = list.find((p) => Array.isArray(p.sizes) && p.sizes.length > 0 && p.stockStatus !== 'out_of_stock' && (p.stockCount ?? 1) > 0);
    if (sizedProd) {
      await page.goto(`/product/${encodeURIComponent(sizedProd.id)}`, { waitUntil: 'load' });
      await expect(page.locator('h1').first()).toBeVisible({ timeout: 15000 });
      expect(await page.locator('button[aria-label*="unavailable"]').count()).toBe(0);
      expect(await page.locator('button[aria-label^="Select size "]').count()).toBe(sizedProd.sizes.length);
    }

    // 2) If any live product has stockCount in 1..4, verify clicking '+' reveals exact remaining count
    const lowProd = list.find((p) => typeof p.stockCount === 'number' && p.stockCount > 0 && p.stockCount < 5 && p.stockStatus !== 'out_of_stock');
    if (lowProd) {
      await page.goto(`/product/${encodeURIComponent(lowProd.id)}`, { waitUntil: 'load' });
      const incBtn = page.getByRole('button', { name: 'Increase quantity' }).first();
      await expect(incBtn).toBeVisible({ timeout: 15000 });
      await incBtn.click();
      await expect(page.getByText(new RegExp(`Only ${lowProd.stockCount} products? left in stock`, 'i')).first()).toBeVisible({ timeout: 5000 });
    }
  });
});
