// @ts-check
import { test, expect } from '@playwright/test';

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'vinaypokharna36@gmail.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'vinay@3123';

test.describe('Post-Login Checkout Calculation & Admin Order Removal', () => {
  test('guest adds product, logs in at checkout, and Step 2 Review & Pay preserves product and total calculation', async ({ page, request }) => {
    const prodRes = await request.get('/api/products');
    expect(prodRes.ok()).toBe(true);
    const prodJson = await prodRes.json();
    const inStockProduct = (prodJson.products || []).find(
      (p) => p && !p.isDeleted && p.status !== 'inactive' && p.status !== 'archived' && p.stockStatus !== 'out_of_stock' && (p.stockCount ?? 1) > 0 && Number(p.price) > 0
    );
    test.skip(!inStockProduct, 'No in-stock priced product available in catalog');

    // Open dedicated PDP of an in-stock priced product and add to bag
    await page.goto(`/product/${encodeURIComponent(inStockProduct.id)}`, { waitUntil: 'load' });
    await expect(page.locator('h1', { hasText: inStockProduct.name }).first()).toBeVisible({ timeout: 15000 });

    const sizeBtn = page.locator('button[aria-label^="Select size "]:not([disabled])').first();
    if (await sizeBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await sizeBtn.click();
    }

    const addBtn = page.getByRole('button', { name: /Add to Cart|Add to Bag/i }).first();
    await expect(addBtn).toBeVisible();
    await addBtn.click();
    await expect(page.getByRole('link', { name: /View Cart|View Bag/i }).first()).toBeVisible({ timeout: 5000 });

    // Navigate to Cart and initiate checkout as a guest (opens AuthModal)
    await page.goto('/?tab=cart', { waitUntil: 'load' });
    await expect(page.getByRole('heading', { name: /Shopping Cart \(/i })).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(inStockProduct.name).first()).toBeVisible({ timeout: 10000 });

    await page.getByRole('button', { name: /Proceed to Checkout/i }).click();

    // Create a fresh customer account directly inside checkout AuthModal
    const ts = Date.now();
    await page.getByRole('button', { name: /Create Account/i }).click();
    await page.locator('input[placeholder*="John Doe"]').first().fill('Checkout Test User');
    await page.locator('form input[type="email"]').last().fill(`checkout_${ts}@test.com`);
    await page.locator('form input[type="password"]').last().fill('Password@123');
    await page.getByRole('button', { name: /Create Account & Continue/i }).click();

    // Step 1 Shipping Details modal opens automatically with item still in cart
    await expect(page.getByRole('heading', { name: /Shipping Details/i })).toBeVisible({ timeout: 12000 });

    await page.locator('input[placeholder="John Doe"]').fill('Checkout Test User');
    await page.locator('input[placeholder*="+91"]').fill('9876543210');
    await page.locator('textarea[placeholder*="Flat / House No"]').fill('101 Test Street');
    await page.locator('input[placeholder="Enter city"]').fill('Vapi');
    await page.locator('input[placeholder="Enter PIN code"]').fill('396195');

    const continueBtn = page.getByRole('button', { name: /Continue to Payment/i });
    await expect(continueBtn).toBeEnabled({ timeout: 5000 });
    await continueBtn.click();

    // Step 2 Review & Pay MUST show Order Items (1) and non-zero calculation
    await expect(page.getByRole('heading', { name: /Review & Pay/i })).toBeVisible({ timeout: 8000 });
    await expect(page.getByText('Order Items (1)')).toBeVisible();
    await expect(page.getByText(inStockProduct.name).first()).toBeVisible();

    const confirmBtn = page.getByRole('button', { name: /Confirm & Place Order/i });
    await expect(confirmBtn).toBeEnabled();
    const confirmText = (await confirmBtn.innerText()).trim();
    expect(confirmText).not.toContain('(₹0)');

    // Place test order, verify Step 3 confirmation, and then clean it up via Admin Remove
    await confirmBtn.click();
    await expect(page.getByRole('heading', { name: /Order Placed Successfully/i })).toBeVisible({ timeout: 12000 });

    // Admin login & remove the test order just created
    await page.goto('/admin/login', { waitUntil: 'load' });
    await page.locator('input[type="email"]').first().fill(ADMIN_EMAIL);
    await page.locator('input[type="password"]').first().fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: /sign in/i }).first().click();
    await page.waitForURL(/\/admin/, { timeout: 15000 });

    await page.locator('aside button', { hasText: /Orders/i }).first().click();
    const searchInput = page.locator('input[placeholder*="Search" i]').first();
    await expect(searchInput).toBeVisible({ timeout: 10000 });
    await searchInput.fill(`checkout_${ts}@test.com`);
    await page.waitForTimeout(500);

    const removeBtn = page.locator('button[aria-label^="Remove order "]').first();
    await expect(removeBtn).toBeVisible({ timeout: 8000 });
    await removeBtn.click();

    const confirmDeleteBtn = page.getByRole('dialog').getByRole('button', { name: /^Remove Order$/i });
    await expect(confirmDeleteBtn).toBeVisible({ timeout: 5000 });
    await confirmDeleteBtn.click();

    await expect(page.getByText(/removed successfully/i).first()).toBeVisible({ timeout: 10000 });
  });

  test('DELETE /api/orders rejects unauthenticated callers cleanly', async ({ request }) => {
    const res = await request.delete('/api/orders?id=%23SE000000');
    expect(res.status()).toBe(401);
  });

  test('Admin Offers pipeline persists created offers and permanently deletes them across page reloads', async ({ page }) => {
    const testCode = `TESTPIPE${Date.now().toString().slice(-4)}`;

    await page.goto('/admin/login', { waitUntil: 'load' });
    await page.locator('input[type="email"]').first().fill(ADMIN_EMAIL);
    await page.locator('input[type="password"]').first().fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: /sign in/i }).first().click();
    await page.waitForURL(/\/admin/, { timeout: 15000 });

    await page.goto('/admin?tab=offers', { waitUntil: 'load' });
    await page.locator('aside button', { hasText: /Offers & Coupons/i }).first().click();
    await expect(page.getByRole('heading', { name: /Offers & Promotions/i })).toBeVisible({ timeout: 10000 });

    // Create new offer via UI modal
    await page.getByRole('button', { name: /Create New Offer/i }).click();
    const form = page.locator('form');
    await form.locator('input').first().fill(testCode);
    await form.locator('button[type="submit"]').click();

    await expect(page.getByText(testCode).first()).toBeVisible({ timeout: 8000 });

    // Reload /admin?tab=offers and confirm new offer did NOT vanish
    await page.reload({ waitUntil: 'load' });
    await expect(page.getByText(testCode).first()).toBeVisible({ timeout: 10000 });

    // Delete that test offer, wait for modal close (confirming API completion), and reload
    const offerCard = page.locator('div', { hasText: testCode }).filter({ has: page.locator('button[title="Delete Offer"]') }).last();
    await offerCard.locator('button[title="Delete Offer"]').first().click();
    const deleteConfirmBtn = page.getByRole('button', { name: /Yes, Delete Offer/i });
    await deleteConfirmBtn.click();
    await expect(deleteConfirmBtn).toHaveCount(0, { timeout: 10000 });

    await expect(page.getByText(testCode)).toHaveCount(0, { timeout: 8000 });
    await page.reload({ waitUntil: 'load' });
    await expect(page.getByRole('heading', { name: /Offers & Promotions/i })).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(testCode)).toHaveCount(0);
  });
});
