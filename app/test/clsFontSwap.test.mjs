import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const appRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = join(appRoot, '..');
const read = (rel) => readFileSync(join(appRoot, rel), 'utf8');

// The sale strip's rules live in lib/lifetimeSale.js (shared by the fixed
// strip, components/SaleBanner, and the server-drawn one, components/SaleStrip).
const sale = read('src/lib/lifetimeSale.js');
const saleBanner = read('src/components/SaleBanner.jsx');
const saleStrip = read('src/components/SaleStrip.jsx');
const headerNav = read('src/components/HeaderNav.jsx');
const trial = read('src/components/TrialBanner.jsx');
const layout = read('src/components/ClientLayoutWrapper.jsx');
const bannerCss = read('src/styles/components/trialbanner.module.scss');
const fonts = read('src/styles/fonts.scss');
const theme = read('src/styles/theme.scss');
const showcase = read('src/components/landing/Showcase.jsx');
const homeView = read('src/components/home/HomeView.jsx');
const generator = readFileSync(join(repoRoot, 'scripts/fonts/build-web-fonts.py'), 'utf8');
const cjkCss = readFileSync(join(appRoot, 'public/fonts/fonts-cjk.css'), 'utf8');

const INDEXABLE_CONTENT = eval(sale.match(/export const INDEXABLE_CONTENT = (\/.+\/);/)[1]);

const CONTENT_PATHS = [
    '/phrases',
    '/phrases/yeobo',
    '/how-to-say',
    '/how-to-say/hello',
    '/grammar',
    '/grammar/eun-neun',
    '/japanese',
    '/japanese/grammar',
    '/japanese/grammar/masu',
    '/japanese/phrases/hello',
    '/korean-words',
    '/korean-words/numbers',
    '/learn',
    '/learn/korean-numbers-native-vs-sino',
    '/lyrics',
    '/lyrics/woodz-drowning',
    '/lyrics/k-pop',
    '/korean-sentence-analyzer',
    '/japanese-sentence-analyzer',
];

const APP_PATHS = [
    '/',
    '/analyze',
    '/home',
    '/pricing',
    '/cards',
    '/hangeul',
    '/extended-text',
    '/extended-text/abc',
    '/sentence/abc',
    '/login',
    '/app',
    '/speak',
    '/tutor',
    '/typing',
    '/compose',
    '/extension',
    '/success',
    '/checkout',
];

test('indexable content routes skip promo banners and app flows do not', () => {
    for (const path of CONTENT_PATHS) {
        assert.equal(INDEXABLE_CONTENT.test(path), true, path);
    }
    for (const path of APP_PATHS) {
        assert.equal(INDEXABLE_CONTENT.test(path), false, path);
    }
    assert.equal(INDEXABLE_CONTENT.test('/grammars'), false);
    assert.equal(INDEXABLE_CONTENT.test('/learning'), false);
    assert.equal(INDEXABLE_CONTENT.test(''), false);

    assert.match(sale, /!isIndexableContentPath\(pathname\)/);
    assert.match(trial, /isIndexableContentPath/);
    assert.match(trial, /!isIndexableContentPath\(pathname\)/);
    assert.match(layout, /isIndexableContentPath/);
    assert.match(layout, /const showPromos = !isIndexableContentPath\(pathname\)/);
    assert.match(layout, /\{showPromos && \([\s\S]*<TrialBanner \/>[\s\S]*<SaleBanner \/>/);

    // Dismiss-until-tomorrow and the pricing/checkout hides stay in place.
    assert.match(sale, /hanbokSaleBannerHidden/);
    assert.match(trial, /hanbokTrialBannerHidden/);
    assert.match(sale, /HIDDEN_ON = \/\^\\\/\(admin\|pricing\|success\|login\|invite\)/);
    assert.match(trial, /HIDDEN_ON = \/\^\\\/\(admin\|pricing\|success\|login\)/);
    assert.match(saleBanner, /useLifetimeSale/);
});

test('on app pages the shell starts below the pinned strips', () => {
    // The stack publishes its height and gives it back when it empties.
    assert.match(layout, /setProperty\('--promo-h', `\$\{stack\.offsetHeight\}px`\)/);
    assert.match(layout, /removeProperty\('--promo-h'\)/);
    assert.match(layout, /new ResizeObserver\(measure\)/);
    assert.match(read('src/styles/globals.scss'), /padding-top: var\(--promo-h, 0px\)/);
    // Everything pinned to the top or as tall as the window makes room for it.
    const sidebar = read('src/styles/components/sidebar.module.scss');
    assert.match(sidebar, /height:calc\(100dvh - var\(--promo-h, 0px\)\)/);
    assert.match(sidebar, /top:var\(--promo-h, 0px\)/);
    assert.match(sidebar, /top:calc\(\.65rem \+ var\(--promo-h, 0px\)\)/);
    const shell = read('src/styles/components/Dashboard.module.scss');
    assert.doesNotMatch(shell, /height:\s*100dvh/);
    assert.equal(shell.match(/calc\(100dvh - var\(--promo-h, 0px\)\)/g).length, 2);
});

test('on pages with the public header the strips sit above it, not over it', () => {
    // The public header marks itself on the page; the promo stack then joins
    // the page flow instead of covering the logo and nav.
    assert.match(headerNav, /useMarkOnPage\('header'\)/);
    assert.match(layout, /useIsOnPage\('header'\)/);
    assert.match(layout, /styles\.stackInFlow/);
    const inFlow = bannerCss.match(/\.stackInFlow\s*\{([^}]*)\}/);
    assert.ok(inFlow, 'missing .stackInFlow');
    assert.match(inFlow[1], /position:\s*relative/);
    // A page that fetched the offer on the server draws the strip in its HTML,
    // hides it before paint if it was closed today, and the fixed one stands down.
    assert.match(headerNav, /<SaleStrip initial=\{sale\} \/>/);
    assert.match(saleStrip, /HIDE_IF_DISMISSED_SCRIPT/);
    assert.match(saleStrip, /useMarkOnPage\('saleStrip'\)/);
    assert.match(saleBanner, /enabled: !pageStrip/);
    assert.match(sale, /hb-sale-hidden/);
    assert.match(bannerCss, /:global\(html\.hb-sale-hidden\) \.pageStrip/);
});

test('promo strips are a fixed overlay and the banner stylesheet introduces no px', () => {
    const stack = bannerCss.match(/\.stack\s*\{([^}]*)\}/);
    assert.ok(stack, 'missing .stack');
    assert.match(stack[1], /position:\s*fixed/);
    assert.match(stack[1], /top:\s*0/);
    assert.match(stack[1], /right:\s*0/);
    assert.match(stack[1], /left:\s*0/);
    assert.match(stack[1], /pointer-events:\s*none/);
    assert.match(bannerCss, /\.banner\s*\{[^}]*position:\s*relative/);
    assert.match(bannerCss, /\.banner\s*\{[^}]*pointer-events:\s*auto/);
    assert.equal(/\d+px/.test(bannerCss), false);
    assert.match(layout, /styles\.stack/);
});

test('Merriweather fallback matches the generator and does not re-block CJK', () => {
    const block = generator.match(/MERRIWEATHER_FALLBACK = """([\s\S]*?)"""/);
    assert.ok(block, 'generator is missing the fallback');
    const fallback = block[1];
    assert.equal(fonts.includes(fallback), true, 'fonts.scss drifted from the generator');
    for (const prop of ['size-adjust:', 'ascent-override:', 'descent-override:', 'line-gap-override:']) {
        assert.equal(fallback.includes(prop), true, prop);
    }
    assert.equal(fallback.includes('font-display'), false);
    assert.match(theme, /--font-body:\s*'Merriweather',\s*'Merriweather Fallback',\s*serif;/);

    const merriweatherFaces = fonts.split('@font-face').filter((part) => part.includes("font-family: 'Merriweather';"));
    assert.ok(merriweatherFaces.length > 0);
    for (const face of merriweatherFaces) {
        assert.match(face, /font-display:\s*swap/);
        assert.match(face, /url\('\/fonts\/web\/merriweather\//);
    }

    assert.equal(fonts.includes("font-family: 'Noto Serif KR'"), false);
    assert.equal(fonts.includes("font-family: 'Noto Sans KR'"), false);
    assert.equal(fonts.includes('fonts-cjk'), true);
    assert.match(generator, /CJK_CSS/);
    assert.match(generator, /MERRIWEATHER_FALLBACK \+ '\\n'/);
    assert.equal(cjkCss.includes('Merriweather Fallback'), false);
    assert.match(cjkCss, /font-display:\s*swap/);
});

test('the public homepage no longer links crawlers at noindex /extended-text', () => {
    assert.equal(showcase.includes('href="/extended-text"'), false);
    assert.match(showcase, /<Link href="\/analyze" className=\{styles\.rowLink\}>Read something longer/);
    // Logged-in app links stay on the reader.
    assert.match(homeView, /href="\/extended-text"/);
});
