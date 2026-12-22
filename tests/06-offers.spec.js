// @ts-check
import { test, expect } from '@playwright/test';

test.describe('Offers Page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/?tab=offers');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(1200);
  });

  test('offers page loads at correct URL', async ({ page }) => {
    await expect(page).toHaveURL(/tab=offers/);
  });

  test('offers section heading is visible', async ({ page }) => {
    const heading = page.getByText(/offers|deals|coupons|discount/i).first();
    await expect(heading).toBeVisible({ timeout: 8000 });
  });

  test('at least one offer card is visible', async ({ page }) => {
    const offerCard = page.getByText(/\d+% OFF/i).first();
    await expect(offerCard).toBeVisible({ timeout: 8000 });
  });

  test('offer cards show discount percentage', async ({ page }) => {
    const discountText = page.getByText(/\d+% off/i).first();
    await expect(discountText).toBeVisible({ timeout: 8000 });
  });

  test('offer cards show coupon codes', async ({ page }) => {
    const copyBtn = page.getByRole('button', { name: /Copy/i }).first();
    await expect(copyBtn).toBeVisible({ timeout: 8000 });
  });

  test('offer cards show category label', async ({ page }) => {
    const categoryLabel = page.getByText(/electronics|clothing|footwear|accessories|home/i).first();
    await expect(categoryLabel).toBeVisible({ timeout: 8000 });
  });

  test('offers are displayed on page', async ({ page }) => {
    const offerCards = page.getByText(/% off/i).all();
    const cards = await offerCards;
    expect(cards.length).toBeGreaterThanOrEqual(1);
  });
});
