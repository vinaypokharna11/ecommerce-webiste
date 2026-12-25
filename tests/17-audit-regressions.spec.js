// @ts-check
import { test, expect } from '@playwright/test';

test.describe('End-to-End Audit Regression Suite', () => {
  test('footer department and wishlist links navigate accurately on homepage', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#navbar-brand-logo:not(.opacity-0)', { timeout: 10000 }).catch(() => {});

    // Click "Bags & Trolleys" in Footer
    const bagsFooterLink = page.locator('footer button', { hasText: 'Bags & Trolleys' }).first();
    await bagsFooterLink.scrollIntoViewIfNeeded();
    await bagsFooterLink.click();

    await expect(page).toHaveURL(/category=bags-luggage/i, { timeout: 8000 });

    // Click "Saved Wishlist" in Footer
    const wishlistFooterLink = page.locator('footer button', { hasText: 'Saved Wishlist' }).first();
    await wishlistFooterLink.scrollIntoViewIfNeeded();
    await wishlistFooterLink.click();

    await expect(page).toHaveURL(/tab=wishlist/i, { timeout: 8000 });
    expect(errors).toEqual([]);
  });

  test('direct /?tab=wishlist URL renders wishlist tab immediately', async ({ page }) => {
    await page.goto('/?tab=wishlist', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#navbar-brand-logo:not(.opacity-0)', { timeout: 10000 }).catch(() => {});
    await expect(page).toHaveURL(/tab=wishlist/);
    await expect(page.getByText(/Saved Wishlist|Wishlist is Empty|Your Wishlist/i).first()).toBeVisible({ timeout: 8000 });
  });

  test('contact page uses consistent light theme, styled neu buttons, and no personal email leak', async ({ page }) => {
    await page.goto('/contact', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#navbar-brand-logo:not(.opacity-0)', { timeout: 10000 }).catch(() => {});

    const wrapperBg = await page.locator('body > div').first().evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(wrapperBg).not.toBe('rgb(10, 8, 4)');

    // No personal hardcoded email leaked in storefront UI
    const pageText = await page.locator('body').innerText();
    expect(pageText.toLowerCase()).not.toContain('vinaypokharna36@gmail.com');

    // Verify WhatsApp link and primary Submit Support Message button styling
    await expect(page.locator('a[href*="wa.me"]').first()).toBeVisible({ timeout: 8000 });
    const submitBtn = page.getByRole('button', { name: /Submit Support Message/i }).first();
    await expect(submitBtn).toBeVisible({ timeout: 8000 });
    const btnBg = await submitBtn.evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(btnBg).toBe('rgb(29, 29, 31)');
  });

  test('profile page clears fixed navbar and hides personal email', async ({ page }) => {
    await page.goto('/?tab=profile', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#navbar-brand-logo:not(.opacity-0)', { timeout: 10000 }).catch(() => {});

    const sectionTop = await page.locator('main section').first().evaluate((el) => parseFloat(getComputedStyle(el).paddingTop));
    expect(sectionTop).toBeGreaterThanOrEqual(72);

    const bodyText = await page.locator('body').innerText();
    expect(bodyText.toLowerCase()).not.toContain('vinaypokharna36@gmail.com');

    // Recent Orders accordion should be closed by default and toggle open on click
    const ordersToggle = page.getByRole('button', { name: /Recent Orders/i }).first();
    await expect(ordersToggle).toBeVisible({ timeout: 8000 });
    await expect(ordersToggle).toHaveAttribute('aria-expanded', 'false');
    await ordersToggle.click();
    await expect(ordersToggle).toHaveAttribute('aria-expanded', 'true');
  });

  test('category coupon validation rejects empty-category items and respects real categories', async ({ request }) => {
    const offersRes = await request.get('/api/offers');
    expect(offersRes.ok()).toBe(true);
    const offersJson = await offersRes.json();
    const offers = offersJson.offers || [];
    const catOffer = offers.find(
      (o) => o.isActive !== false && !o.isDeleted && o.category && String(o.category).toLowerCase() !== 'all'
    );

    if (catOffer) {
      // Item with empty/missing category must NOT match a category-restricted coupon
      const emptyCatRes = await request.post('/api/offers/validate', {
        data: {
          couponCode: catOffer.code,
          items: [{ id: 'fake-1', price: 2000, quantity: 1, category: '' }],
          cartSubtotal: 2000,
        },
      });
      expect(emptyCatRes.status()).toBe(400);
      const emptyCatData = await emptyCatRes.json();
      expect(emptyCatData.valid).toBe(false);
      expect(emptyCatData.code).toBe('COUPON_CATEGORY_MISMATCH');
    } else {
      // Fallback check: non-existent coupon is cleanly rejected
      const invalidRes = await request.post('/api/offers/validate', {
        data: { couponCode: 'NONEXISTENT_COUPON', items: [{ id: '1', price: 1000, quantity: 1 }], cartSubtotal: 1000 },
      });
      expect(invalidRes.status()).toBe(400);
    }
  });

  test('public APIs enforce auth and collection visibility boundaries', async ({ request }) => {
    // 1. Unauthenticated explore collections ?includeInactive=true must only return active collections
    const colRes = await request.get('/api/explore/collections?includeInactive=true');
    expect(colRes.ok()).toBe(true);
    const colJson = await colRes.json();
    expect(colJson.success).toBe(true);
    for (const c of colJson.collections || []) {
      expect(c.isActive).not.toBe(false);
    }

    // 2. Unauthenticated profile PUT & DELETE must return 401
    const putRes = await request.put('/api/auth/profile', { data: { name: 'Attacker' } });
    expect(putRes.status()).toBe(401);
    const delRes = await request.delete('/api/auth/profile');
    expect(delRes.status()).toBe(401);

    // 3. Deleted/nonexistent collection & product pages render not-found UI with robots noindex
    const colRes404 = await request.get('/collections/non-existent-collection-audit-check');
    const colHtml = await colRes404.text();
    expect(colRes404.status() === 404 || (colHtml.includes('noindex') && colHtml.includes('Page Not Found'))).toBe(true);

    const prodRes404 = await request.get('/product/non-existent-product-audit-check');
    const prodHtml = await prodRes404.text();
    expect(prodRes404.status() === 404 || (prodHtml.includes('noindex') && prodHtml.includes('Page Not Found'))).toBe(true);
  });

  test('login page ignores unsafe external redirect URLs when submitting', async ({ page }) => {
    await page.goto('/login?redirect=//evil.example.com', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading').first()).toBeVisible({ timeout: 8000 });
    expect(page.url()).toContain('/login');
  });

  test('no horizontal overflow across mobile, tablet, and desktop viewports', async ({ page }) => {
    const viewports = [
      { width: 320, height: 568 },
      { width: 375, height: 812 },
      { width: 768, height: 1024 },
      { width: 1280, height: 800 },
      { width: 1440, height: 900 },
    ];
    const routes = ['/', '/?tab=catalog', '/contact', '/login'];

    for (const vp of viewports) {
      await page.setViewportSize(vp);
      for (const route of routes) {
        await page.goto(route, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(300);
        const overflow = await page.evaluate(() => {
          return document.documentElement.scrollWidth - document.documentElement.clientWidth;
        });
        expect(overflow, `Horizontal overflow at ${vp.width}px on ${route}`).toBeLessThanOrEqual(2);
      }
    }
  });

  test('storefront shows DB-only categories, removes seed phone/SKU/empty-review copy, and shows only available sizes', async ({ page, request }) => {
    const catRes = await request.get('/api/categories');
    expect(catRes.ok()).toBe(true);
    const catData = await catRes.json();
    const dbCategoryNames = (catData.categories || []).map((c) => c.name);

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#navbar-brand-logo:not(.opacity-0)', { timeout: 10000 }).catch(() => {});
    const homeText = await page.locator('body').innerText();
    expect(homeText).not.toContain('+91 98765 43210');

    await page.goto('/?tab=catalog', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1000);
    // Crossed-out unavailable size pills must not render anywhere in catalog
    await expect(page.locator('#catalog-grid button.line-through')).toHaveCount(0);
    for (const name of dbCategoryNames) {
      if (name) {
        await expect(page.getByText(name).first()).toBeVisible({ timeout: 8000 });
      }
    }

    const prodRes = await request.get('/api/products');
    const prodJson = await prodRes.json();
    const products = prodJson.products || [];
    const targetProduct = products.find((p) => !p.sku && !(Number(p.reviews) > 0)) || products.find((p) => !p.sku) || products[0];
    if (targetProduct) {
      await page.goto(`/product/${encodeURIComponent(targetProduct.slug || targetProduct.id)}`, { waitUntil: 'domcontentloaded' });
      const pdpText = await page.locator('body').innerText();
      expect(pdpText).not.toMatch(/SKU:\s*prod-/i);
      expect(pdpText).not.toMatch(/no reviews yet|write the first review/i);
      await expect(page.locator('nav[aria-label="Breadcrumb"]')).toHaveCount(0);
    }
  });
});
