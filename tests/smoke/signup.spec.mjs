import { test, expect } from './lib/fixtures.mjs';
import {
    signupCard, expectSignupCard, expectOneTap, stubBreakdownsOnProduction, expectBreakdownOrWall, shot, clickThrough,
} from './lib/checks.mjs';
import { UTM, AD_UTM, ON_STAGING } from './lib/target.mjs';
import { findLyricPath, findSentencePath } from './lib/discover.mjs';

// Signed-out visitors, on the pages people land on, in each browser of
// lib/profiles.mjs: is there a way to sign up, does Google's button show where
// it should (and only there), and does One Tap ask.

test('phrase page', async ({ page, profile }, testInfo) => {
    await page.goto(`/phrases/kamsahamnida?${UTM}`);
    await expectSignupCard(signupCard(page, ['deck']), profile, 'Phrase page');
    await shot(page, testInfo);
    await expectOneTap(page, profile, 'content');
});

test('how-to-say page', async ({ page, profile }, testInfo) => {
    await page.goto(`/how-to-say/thank-you?${UTM}`);
    await expectSignupCard(signupCard(page, ['deck']), profile, 'How-to-say page');
    await shot(page, testInfo);
    await expectOneTap(page, profile, 'content');
});

test('lyric page', async ({ page, profile }, testInfo) => {
    const path = await findLyricPath();
    test.skip(!path && ON_STAGING, 'No published lyric page in the staging database.');
    expect(path, 'a lyric page to test (none published)').toBeTruthy();
    await page.goto(`${path}?${UTM}`);
    // Since #356 a song's study notes end in its word deck ('deck'); songs with
    // fewer than 3 usable words keep the generic sign-up box ('cta').
    await expectSignupCard(signupCard(page, ['deck', 'cta']), profile, `Lyric page ${path}`);
    await shot(page, testInfo);
    await expectOneTap(page, profile, 'content');
});

test('breakdown page', async ({ page, profile }, testInfo) => {
    const path = await findSentencePath();
    test.skip(!path && ON_STAGING, 'No public breakdown in the staging database (the analyzer check opens one).');
    expect(path, 'a public breakdown to test').toBeTruthy();
    await page.goto(`${path}?${UTM}`);
    await expectSignupCard(signupCard(page, ['keep', 'phrase-keep']), profile, `Breakdown ${path}`);
    await shot(page, testInfo);
    await expectOneTap(page, profile, 'other');
});

// Meta ad links. Paid visits get One Tap later (20 s) so it doesn't cover the demo.
test('ad landing ?ex=drama', async ({ page, profile }, testInfo) => {
    await page.goto(`/phrases/yeobo?ex=drama&${AD_UTM}`);
    await expectSignupCard(signupCard(page, ['deck']), profile, 'Ad landing ?ex=drama');
    await shot(page, testInfo);
    await expectOneTap(page, profile, 'ad');
});

test('ad landing ?ex=slang', async ({ page, profile }, testInfo) => {
    await page.goto(`/korean-sentence-analyzer?ex=slang&${AD_UTM}`);
    const line = signupCard(page, ['line']);
    await expect(line, 'Ad landing ?ex=slang: "make a free account" line shows').toBeVisible({ timeout: 30_000 });
    await expect(line.locator('[data-signup="email"]')).toHaveAttribute('href', /\/login\?signup/);
    await expectOneTap(page, profile, 'ad');
});

test('ad landing ?ex=slang: demo try leads to sign-up', async ({ page, profile }, testInfo) => {
    await stubBreakdownsOnProduction(page);
    await page.goto(`/korean-sentence-analyzer?ex=slang&${AD_UTM}`);
    const demo = page.locator('form').filter({ has: page.locator('input[lang="ko"]') }).first();
    await expect(demo, 'Ad landing ?ex=slang: demo box shows').toBeVisible({ timeout: 30_000 });
    await clickThrough(page, demo.locator('button[type="submit"]'), 'Ad landing ?ex=slang demo');
    const kind = await expectBreakdownOrWall(page, profile, 'Ad landing ?ex=slang try');
    testInfo.annotations.push({ type: 'result', description: kind });
    await shot(page, testInfo);
});

test('analyzer', async ({ page, profile }, testInfo) => {
    await stubBreakdownsOnProduction(page);
    const sentence = '오늘 날씨가 정말 좋네요';
    await page.goto(`/analyze?text=${encodeURIComponent(sentence)}&${UTM}`);
    await expectOneTap(page, profile, 'other');
    const form = page.locator('form').filter({ has: page.locator('input[type="file"]') }).first();
    await expect(form.locator('textarea, input[type="text"]').first(), 'Analyzer: sentence box is filled').toHaveValue(sentence, { timeout: 30_000 });
    await form.locator('button[type="submit"]').click();
    const kind = await expectBreakdownOrWall(page, profile, 'Analyzer');
    testInfo.annotations.push({ type: 'result', description: kind });
    await shot(page, testInfo);
});

test('sign-up page', async ({ page, profile }, testInfo) => {
    await page.goto(`/login?signup&${UTM}`);
    const form = page.locator('form').filter({ has: page.locator('input[name="confirmPassword"]') });
    await expect(form, 'Sign-up page: email sign-up form shows').toBeVisible({ timeout: 30_000 });
    for (const name of ['name', 'email', 'password', 'confirmPassword']) {
        await expect(form.locator(`input[name="${name}"]`)).toBeVisible();
    }
    const google = page.locator('[data-signup="google"]');
    if (profile.google) {
        await expect(google.locator('iframe[src*="accounts.google.com"]').first(), 'Sign-up page: Google button renders').toBeVisible({ timeout: 30_000 });
    } else {
        await expect(google, 'Sign-up page: no Google button where Google blocks sign-in').toHaveCount(0);
    }
    await shot(page, testInfo);
});

// The sign-up API answers. Production only: staging makes real accounts below.
test('sign-up API answers', async ({ request, profile }) => {
    test.skip(profile.name !== 'desktop-chrome' || ON_STAGING, 'Once per run, production only');
    const session = await request.get('/api/session');
    expect([200, 401], 'GET /api/session answers').toContain(session.status());
    const res = await request.post('/api/register', { data: {} });
    expect(res.status(), 'POST /api/register rejects an empty form with 400 (not a 404 or 5xx)').toBe(400);
    expect((await res.json()).success).toBe(false);
});
