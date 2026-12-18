import { expect } from '@playwright/test';
import { ON_STAGING } from './target.mjs';

// How long GoogleOneTap (app/src/components/GoogleOneTap.jsx) waits before
// asking, by page kind, plus slack for Google's script to load.
export const ONE_TAP_DELAY = { content: 12_000, ad: 20_000, other: 6_000 };

const EMAIL = '[data-signup="email"], [data-signup="email-inapp"], [data-signup="email-box"]';

// The first visible sign-up card of one of these kinds (data-signup-card in
// the app). Phrase pages draw the deck card twice (side column on wide
// screens, inline on phones) and hide one.
export const signupCard = (page, kinds) => page
    .locator(kinds.map((k) => `[data-signup-card="${k}"]`).join(', '))
    .filter({ visible: true })
    .first();

// A sign-up card is there, offers email, and shows Google's button exactly
// where Google sign-in can work.
export async function expectSignupCard(card, profile, what) {
    await expect(card, `${what}: sign-up card shows`).toBeVisible({ timeout: 30_000 });
    // Centre it, so the report's screenshot shows the whole card.
    await card.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await expect(card.locator(EMAIL).filter({ visible: true }).first(), `${what}: email sign-up option shows`).toBeVisible();
    if (profile.inApp && !(await card.locator('[data-signup="email-box"]').count())) {
        // In-app browsers get the full-width "Sign up with email" button
        // (or the wall's email button), not just a small link.
        const big = card.locator('[data-signup="email-inapp"], button[data-signup="email"]').filter({ visible: true }).first();
        await expect(big, `${what}: in-app browser gets the email button`).toBeVisible();
    }
    const google = card.locator('[data-signup="google"]');
    if (profile.google) {
        await expect(google.locator('iframe[src*="accounts.google.com"]').first(), `${what}: Google sign-up button renders`)
            .toBeVisible({ timeout: 30_000 });
    } else {
        await expect(google, `${what}: no Google button where Google blocks sign-in`).toHaveCount(0);
    }
}

// One Tap asks (GoogleOneTap tracks onetap_prompt with the page kind right
// after prompt()), or, where Google sign-in can't work, nothing asks and no
// Google button shows anywhere on the page.
export async function expectOneTap(page, profile, kind) {
    const wait = ONE_TAP_DELAY[kind];
    const asked = () => page.evaluate(() => ({
        kinds: (window.__smoke?.events || []).filter(([e]) => e === 'onetap_prompt').map(([, d]) => d?.page || ''),
        prompts: window.__smoke?.prompts || 0,
    }));
    if (profile.google) {
        await expect.poll(async () => (await asked()).kinds, {
            message: `One Tap prompt (${kind} page) is requested`, timeout: wait + 20_000, intervals: [1000],
        }).toContain(kind);
        return;
    }
    const left = wait + 2000 - (Date.now() - page.smoke.startedAt);
    if (left > 0) await page.waitForTimeout(left);
    expect(await asked(), 'No Google One Tap where Google blocks sign-in').toEqual({ kinds: [], prompts: 0 });
    await expect(page.locator('iframe[src*="accounts.google.com/gsi/button"]'), 'No Google button where Google blocks sign-in').toHaveCount(0);
}

// Production never runs a real breakdown from the test: /api/submit answers
// the way it does once a signed-out visitor has used their free tries, so the
// sign-up wall is what gets checked. Staging runs the real thing.
const WALL = {
    message: {
        isValid: false,
        error: {
            type: 'signup_required',
            message: "You've used your 2 free tries this week. Create a free account to get more analyses a week and save every breakdown.",
            remaining: 0,
        },
    },
};

export async function stubBreakdownsOnProduction(page) {
    if (ON_STAGING) return;
    await page.route('**/api/submit', (route) => (route.request().method() === 'POST'
        ? route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(WALL) })
        : route.continue()));
}

// After a breakdown is asked for: either the breakdown page with its Keep card
// (staging, tries left) or the sign-up wall. Both are sign-up surfaces.
export async function expectBreakdownOrWall(page, profile, what) {
    const card = signupCard(page, ['wall', 'keep', 'phrase-keep']);
    await expect(card, `${what}: breakdown or sign-up wall shows`).toBeVisible({ timeout: 75_000 });
    const kind = await card.getAttribute('data-signup-card');
    await expectSignupCard(card, profile, `${what} (${kind === 'wall' ? 'sign-up wall' : 'breakdown Keep card'})`);
    return kind;
}

// Attached to the report; SMOKE_SHOTS_DIR also saves a JPEG per check (for PRs).
export async function shot(page, testInfo, name = 'page') {
    await testInfo.attach(name, { body: await page.screenshot({ animations: 'disabled' }), contentType: 'image/png' });
    if (process.env.SMOKE_SHOTS_DIR) {
        // Local runs against `next dev`: hide its overlay badge.
        await page.addStyleTag({ content: 'nextjs-portal { display: none !important; }' }).catch(() => {});
        const file = `${testInfo.title}-${testInfo.project.name}.jpg`.replace(/[^a-z0-9.-]+/gi, '-').toLowerCase();
        await page.screenshot({ path: `${process.env.SMOKE_SHOTS_DIR}/${file}`, type: 'jpeg', quality: 80, animations: 'disabled' });
    }
}

// Clicks until the page moves on to the analyzer or a breakdown. A click that
// lands before React has hydrated the button does nothing, so try again.
export async function clickThrough(page, locator, what) {
    await expect(async () => {
        if (!/\/(analyze|sentence\/)/.test(page.url())) await locator.click({ timeout: 5_000 });
        await expect(page).toHaveURL(/\/(analyze|sentence\/)/, { timeout: 5_000 });
    }, { message: `${what}: opens the analyzer` }).toPass({ timeout: 45_000 });
}
