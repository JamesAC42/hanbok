import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const appRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(appRoot, rel), 'utf8');

// These routes are indexable. Auth starts loading with user === null, so the
// first render (the server HTML) must be ContentPage + the page body + Footer.
const PUBLIC_PAGES = [
    ['src/app/pricing/page.jsx', "t('pricing.title')"],
    ['src/app/extension/page.jsx', 'Learn from anything you read online'],
    ['src/app/app/page.jsx', 'Put Hanbok on your home screen'],
    ['src/app/partners/page.jsx', 'Share Hanbok, earn 30% for a year'],
    ['src/app/feedback/page.jsx', "t('feedback.title')"],
    ['src/app/lyrics/suggestions/page.jsx', "t('lyrics.suggestions.title')"],
];

test('indexable pages keep their body in the public shell while auth is unknown', () => {
    for (const [rel, marker] of PUBLIC_PAGES) {
        const src = read(rel);
        assert.equal(src.includes('BlankShell'), false, `${rel} still blanks the page`);
        assert.equal(src.includes('100dvh'), false, `${rel} still uses an empty viewport stand-in`);
        assert.match(src, /const isPublic = !user;/);
        assert.match(src, /const Shell = user \? Dashboard : ContentPage;/);
        assert.match(src, /\{isPublic && <Footer \/>\}/);
        assert.equal(src.includes(marker), true, `${rel} is missing its page body`);
        assert.equal(/loading \? BlankShell|authLoading \? /.test(src), false, `${rel} still gates the shell on auth loading`);
    }
});

test('pricing keeps the English and fallback document.title', () => {
    const page = read('src/app/pricing/page.jsx');
    assert.match(page, /import \{ pricingTabTitle \} from '@\/lib\/pricingTitle'/);
    assert.match(page, /document\.title = pricingTabTitle\(nativeLanguage, resources\)/);
    assert.equal(page.includes("t('pricing.pageTitle')"), false);
    assert.equal(page.includes('Hanbok - Pricing'), false);
});

test('typing keeps one Korean H1 and does not promise Japanese', () => {
    const page = read('src/app/typing/page.jsx');
    const overlay = read('src/components/typing/MobileOverlay.jsx');
    const layout = read('src/app/typing/layout.jsx');
    const h1 = '<h1 className={styles.title}>Korean Typing Practice</h1>';

    assert.equal(page.includes('return <MobileOverlay'), false);
    assert.equal(page.includes(h1), true);
    assert.ok(page.indexOf(h1) < page.indexOf('{isMobile ? ('), 'the H1 has to stay outside the mobile branch');
    assert.match(page, /Practice Korean characters and short paragraphs on a desktop keyboard/);
    assert.equal(/Japanese/i.test(page), false);

    assert.equal(overlay.includes('<h1'), false);
    assert.equal(overlay.includes('Dashboard'), false);
    assert.match(overlay, /<h2[^>]*>Desktop Only<\/h2>/);
    assert.match(overlay, /physical keyboard/);
    assert.match(overlay, /Practice letters instead/);

    assert.equal(/Japanese/i.test(layout), false);
    assert.match(layout, /title: 'Korean Typing Practice'/);
    assert.match(layout, /description: 'Practice typing Korean with row drills, random characters, and short paragraphs\. The drills run on a desktop keyboard\.'/);
    assert.match(layout, /canonical: '\/typing'/);
});

test('typing mobile notice styles stay in rem', () => {
    const css = read('src/styles/components/typing/mobileoverlay.module.scss');
    assert.equal(/\d+px/.test(css), false);
});
