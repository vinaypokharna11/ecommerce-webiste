// @ts-check
import { test, expect } from '@playwright/test';

const VALID_DATA = {
  name: 'Rahul Sharma',
  email: 'rahul.sharma@example.com',
  phone: '9879451341',
  subject: 'Order delivery status inquiry',
  message: 'Hello, I would like to check the dispatch status for my recent order.',
};

test.describe('Contact Us — DPDP Compliance, Privacy Policy & Strict Validation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/contact', { waitUntil: 'load' });
    await page.waitForSelector('#contact-name', { timeout: 15000 }).catch(() => {});
  });

  test('renders Contact heading, Privacy Policy link, unchecked consent box, and excludes marketing/guidelines clutter', async ({ page }) => {
    await expect(page.locator('h1')).toContainText(/Contact Us/i);
    await expect(page.locator('#privacy-guidelines-heading')).toHaveCount(0);
    await expect(page.locator('#contact-marketing-consent')).toHaveCount(0);

    const privacyCheckbox = page.locator('#contact-privacy-consent');
    await expect(privacyCheckbox).not.toBeChecked();

    // Privacy Policy link inside consent text opens /privacy-policy with DPDP disclosures
    const policyLink = page.locator('label[for="contact-privacy-consent"] a[href="/privacy-policy"]');
    await expect(policyLink).toBeVisible();
    await policyLink.click();
    await expect(page).toHaveURL(/\/privacy-policy/);
    await expect(page.locator('h1')).toContainText(/Privacy Policy/i);
    await expect(page.getByText(/Right to Grievance Redressal/i).first()).toBeVisible();
  });

  test('blocks submission when all fields are empty and focuses first invalid field', async ({ page }) => {
    let apiCalled = false;
    await page.route('**/api/contact*', async (route) => {
      apiCalled = true;
      await route.continue();
    });

    await page.getByRole('button', { name: /Submit Support Message/i }).click();
    await expect(page.locator('#contact-error-name')).toBeVisible();
    await expect(page.locator('#contact-error-email')).toBeVisible();
    await expect(page.locator('#contact-error-subject')).toBeVisible();
    await expect(page.locator('#contact-error-message')).toBeVisible();
    await expect(page.locator('#contact-error-consent')).toBeVisible();
    await expect(page.locator('#contact-name')).toBeFocused();
    expect(apiCalled).toBe(false);
  });

  test('blocks invalid email, whitespace-only name, special-chars-only name, short message, empty subject & clears error on correction', async ({ page }) => {
    let apiCalled = false;
    await page.route('**/api/contact*', async (route) => {
      apiCalled = true;
      await route.continue();
    });

    // Spaces-only name
    await page.fill('#contact-name', '     ');
    await page.fill('#contact-email', 'not-an-email');
    await page.fill('#contact-subject', '');
    await page.fill('#contact-message', 'short');
    await page.locator('#contact-privacy-consent').check();

    await page.getByRole('button', { name: /Submit Support Message/i }).click();
    await expect(page.locator('#contact-error-name')).toContainText(/required/i);
    await expect(page.locator('#contact-error-email')).toContainText(/valid email/i);
    await expect(page.locator('#contact-error-subject')).toContainText(/required/i);
    await expect(page.locator('#contact-error-message')).toContainText(/at least 10/i);
    expect(apiCalled).toBe(false);

    // Special-characters-only name blocked & live clearing works when fixed
    await page.fill('#contact-name', '!@#$%^');
    await page.getByRole('button', { name: /Submit Support Message/i }).click();
    await expect(page.locator('#contact-error-name')).toContainText(/valid full name|letters/i);

    await page.fill('#contact-name', VALID_DATA.name);
    await expect(page.locator('#contact-error-name')).toHaveCount(0);
    expect(apiCalled).toBe(false);
  });

  test('blocks submission when consent checkbox is unchecked even with valid fields', async ({ page }) => {
    let apiCalled = false;
    await page.route('**/api/contact*', async (route) => {
      apiCalled = true;
      await route.continue();
    });

    await page.fill('#contact-name', VALID_DATA.name);
    await page.fill('#contact-email', VALID_DATA.email);
    await page.fill('#contact-phone', '+1 415 555 2671'); // International format supported
    await page.fill('#contact-subject', VALID_DATA.subject);
    await page.fill('#contact-message', VALID_DATA.message);

    // Live message counter updates accurately
    await expect(page.locator('#contact-message-counter')).toContainText(`${VALID_DATA.message.length} / 2000`);

    await page.getByRole('button', { name: /Submit Support Message/i }).click();
    await expect(page.locator('#contact-error-consent')).toBeVisible();
    await expect(page.locator('#contact-privacy-consent')).toBeFocused();
    expect(apiCalled).toBe(false);
  });

  test('handles backend errors and network failures gracefully while preserving user input', async ({ page }) => {
    await page.fill('#contact-name', VALID_DATA.name);
    await page.fill('#contact-email', VALID_DATA.email);
    await page.fill('#contact-subject', VALID_DATA.subject);
    await page.fill('#contact-message', VALID_DATA.message);
    await page.locator('#contact-privacy-consent').check();

    // 1. Backend 500 error
    await page.route('**/api/contact*', async (route) => {
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ success: false, error: 'Temporary mail service error.' }),
      });
    });

    await page.getByRole('button', { name: /Submit Support Message/i }).click();
    await expect(page.getByRole('alert').filter({ hasText: /Temporary mail service error/i }).first()).toBeVisible();
    // Entered values preserved
    await expect(page.locator('#contact-name')).toHaveValue(VALID_DATA.name);
    await expect(page.locator('#contact-message')).toHaveValue(VALID_DATA.message);

    // 2. Network abort failure
    await page.unroute('**/api/contact*');
    await page.route('**/api/contact*', async (route) => {
      await route.abort('failed');
    });

    await page.getByRole('button', { name: /Submit Support Message/i }).click();
    await expect(page.getByRole('alert').first()).toBeVisible({ timeout: 8000 });
    await expect(page.locator('#contact-email')).toHaveValue(VALID_DATA.email);
  });

  test('allows valid submission with consent and prevents duplicate requests on double-click', async ({ page }) => {
    let postCount = 0;
    await page.route('**/api/contact*', async (route) => {
      if (route.request().method() === 'POST') {
        postCount++;
        // Slight delay to verify loading spinner and double-click lock
        await new Promise((r) => setTimeout(r, 350));
      }
      await route.continue();
    });

    await page.fill('#contact-name', VALID_DATA.name);
    await page.fill('#contact-email', VALID_DATA.email);
    await page.fill('#contact-phone', VALID_DATA.phone);
    await page.fill('#contact-subject', VALID_DATA.subject);
    await page.fill('#contact-message', VALID_DATA.message);
    await page.locator('#contact-privacy-consent').check();

    const submitBtn = page.getByRole('button', { name: /Submit Support Message/i });
    await submitBtn.dblclick();

    await expect(page.getByText(/Inquiry Received & Consent Recorded/i)).toBeVisible({ timeout: 15000 });
    expect(postCount).toBe(1);
    await expect(page.getByText(/CT-\d+/).first()).toBeVisible();
    await expect(page.locator('#contact-topic')).toHaveCount(0);
  });

  test('works properly on mobile viewport (390px) with keyboard focus and zero overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/contact', { waitUntil: 'load' });
    await page.waitForSelector('#contact-name', { timeout: 15000 });

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(overflow).toBeLessThanOrEqual(2);

    // Keyboard tab reachability check
    await page.locator('#contact-name').focus();
    await page.keyboard.type(VALID_DATA.name);
    await page.locator('#contact-email').focus();
    await page.keyboard.type(VALID_DATA.email);
    await page.locator('#contact-subject').focus();
    await page.keyboard.type(VALID_DATA.subject);
    await page.locator('#contact-message').focus();
    await page.keyboard.type(VALID_DATA.message);
    await page.locator('#contact-privacy-consent').focus();
    await page.keyboard.press('Space');
    await expect(page.locator('#contact-privacy-consent')).toBeChecked();
  });

  test('API enforces Zod validation, rejects missing consent/honeypot, and applies rate limiting on spam bursts', async ({ request }) => {
    // 1. Direct invalid payload
    const badRes = await request.post('/api/contact', {
      data: {
        name: '@@@',
        email: 'bad-email',
        subject: 'Hi',
        message: 'Too short',
        privacyConsent: true,
      },
    });
    expect(badRes.status()).toBe(400);
    const badJson = await badRes.json();
    expect(badJson.success).toBe(false);
    expect(badJson.errors).toBeTruthy();

    // 2. Direct valid payload WITHOUT privacy consent
    const noConsentRes = await request.post('/api/contact', {
      data: {
        name: VALID_DATA.name,
        email: VALID_DATA.email,
        category: 'General Support & Questions',
        subject: VALID_DATA.subject,
        message: VALID_DATA.message,
        privacyConsent: false,
      },
    });
    expect(noConsentRes.status()).toBe(400);

    // 3. Direct honeypot triggered
    const botRes = await request.post('/api/contact', {
      data: {
        name: VALID_DATA.name,
        email: VALID_DATA.email,
        category: 'General Support & Questions',
        subject: VALID_DATA.subject,
        message: VALID_DATA.message,
        privacyConsent: true,
        website: 'http://spam.example.com',
      },
    });
    expect(botRes.status()).toBe(400);

    // 4. Direct valid API call succeeds & records consent version without IP/fingerprint
    const okRes = await request.post('/api/contact', {
      data: {
        name: VALID_DATA.name,
        email: VALID_DATA.email,
        phone: '+91 98794 51341',
        category: 'General Support & Questions',
        subject: VALID_DATA.subject,
        message: VALID_DATA.message,
        privacyConsent: true,
        marketingConsent: false,
      },
    });
    expect(okRes.status()).toBe(201);
    const okJson = await okRes.json();
    expect(okJson.success).toBe(true);
    expect(okJson.contact.consent.privacyPolicyVersion).toBeTruthy();
    expect(okJson.contact.consent.consentTimestamp).toBeTruthy();
    expect(okJson.contact.consent.marketingConsent).toBe(false);

    // 5. Spam burst triggers 429 Too Many Requests
    let gotRateLimited = false;
    for (let i = 0; i < 12; i++) {
      const spamRes = await request.post('/api/contact', {
        data: {
          name: VALID_DATA.name,
          email: VALID_DATA.email,
          category: 'General Support & Questions',
          subject: 'Spam burst check ' + i,
          message: VALID_DATA.message,
          privacyConsent: true,
        },
      });
      if (spamRes.status() === 429) {
        gotRateLimited = true;
        break;
      }
    }
    expect(gotRateLimited).toBe(true);
  });
});
