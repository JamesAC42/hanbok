import { test, expect } from './lib/fixtures.mjs';
import { signupCard, clickThrough } from './lib/checks.mjs';
import { UTM, ON_STAGING } from './lib/target.mjs';

// Email sign-up, start to finish, on staging only (its own database and test
// Stripe). Accounts use example.com, which no mail can reach; the server skips
// sending to it (server/utils/emailService.js). Names start "Signup Smoke" and
// attribution says utm_source=signup-smoke, so they're easy to find.

test.skip(!ON_STAGING, 'Accounts are only made on staging');

const PASSWORD = 'smoke-test-only-1';
const newEmail = (testInfo) => `signup-smoke+${Date.now()}-${testInfo.project.name}-${testInfo.retry}@example.com`;

const sessionEmail = (page) => page.evaluate(() => fetch('/api/session', { credentials: 'include' })
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => d?.user?.email || d?.email || null)
    .catch(() => null));

async function fillRegisterForm(page, email) {
    await expect(page).toHaveURL(/\/login/, { timeout: 30_000 });
    const form = page.locator('form').filter({ has: page.locator('input[name="confirmPassword"]') });
    await expect(form, 'sign-up form shows after choosing email').toBeVisible({ timeout: 30_000 });
    await form.locator('input[name="name"]').fill('Signup Smoke');
    await form.locator('input[name="email"]').fill(email);
    await form.locator('input[name="password"]').fill(PASSWORD);
    await form.locator('input[name="confirmPassword"]').fill(PASSWORD);
    await form.locator('button[type="submit"]').click();
}

async function expectSignedIn(page, email, what) {
    await expect.poll(() => sessionEmail(page), { message: `${what}: signed in as the new account`, timeout: 30_000 }).toBe(email);
}

// Phrase page deck card -> "Sign up with email" -> form -> back on the phrase
// page, signed in, with the deck's words saved.
test('email sign-up from a phrase page', async ({ page, profile }, testInfo) => {
    test.skip(!['desktop-chrome', 'iphone-instagram'].includes(profile.name), 'Runs in Desktop Chrome and Instagram on iPhone');
    const email = newEmail(testInfo);
    // The deck's button side of the email-box test (components/auth/EmailStart).
    await page.addInitScript(() => {
        try { localStorage.setItem('hanbokKeepVariant', 'ask1'); } catch { /* ignore */ }
    });
    await page.goto(`/phrases/kamsahamnida?${UTM}`);
    const card = signupCard(page, ['deck']);
    await expect(card, 'deck card shows').toBeVisible({ timeout: 30_000 });
    await card.locator('[data-signup="email"], [data-signup="email-inapp"]').filter({ visible: true }).first().click();
    await fillRegisterForm(page, email);
    await expect(page, 'back on the phrase page after signing up').toHaveURL(/\/phrases\/kamsahamnida/, { timeout: 45_000 });
    await expectSignedIn(page, email, 'Phrase page email sign-up');
    await expect.poll(
        () => page.evaluate(() => (window.__smoke?.events || []).some(([e]) => e === 'pending_save_done')),
        { message: 'the deck words are saved to the new account', timeout: 30_000 },
    ).toBe(true);
    await testInfo.attach('signed in', { body: await page.screenshot(), contentType: 'image/png' });
});

// Phrase page "Break this down" -> breakdown -> the Keep card's email-only
// sign-up (no password, /api/email-start). If this run's IP is already past
// its free tries, the sign-up wall's email button is the way in instead.
test('email sign-up under a breakdown', async ({ page, profile }, testInfo) => {
    test.skip(profile.name !== 'android-facebook', 'Runs in Facebook on Android');
    const email = newEmail(testInfo);
    await page.addInitScript(() => {
        try { localStorage.setItem('hanbokKeepVariant', 'email1'); } catch { /* ignore */ }
    });
    await page.goto(`/phrases/kamsahamnida?v=one&${UTM}`);
    await clickThrough(page, page.getByRole('button', { name: 'Break this down' }).first(), 'Phrase page "Break this down"');
    await expect(signupCard(page, ['phrase-keep', 'keep', 'wall']), 'breakdown Keep card or sign-up wall shows').toBeVisible({ timeout: 90_000 });
    // The breakdown page has both the phrase Keep card and the side Keep box: use the phrase one.
    const phraseKeep = signupCard(page, ['phrase-keep']);
    const card = (await phraseKeep.count()) ? phraseKeep : signupCard(page, ['keep', 'wall']);
    const kind = await card.getAttribute('data-signup-card');
    testInfo.annotations.push({ type: 'path', description: kind });
    const box = card.locator('[data-signup="email-box"]');
    if (await box.count()) {
        await box.locator('input[type="email"]').fill(email);
        await box.locator('button[type="submit"]').click();
        await expectSignedIn(page, email, 'Keep card email sign-up');
    } else {
        await card.locator('[data-signup="email"], [data-signup="email-inapp"]').filter({ visible: true }).first().click();
        await fillRegisterForm(page, email);
        await expectSignedIn(page, email, `${kind} email sign-up`);
    }
    await testInfo.attach('signed in', { body: await page.screenshot(), contentType: 'image/png' });
});
