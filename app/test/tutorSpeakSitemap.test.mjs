import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { languageName, startersFor } from '../src/content/tutor/starters.js';
import { SPEAK_SCENARIOS } from '../src/content/speakScenarios.js';

const require = createRequire(import.meta.url);
const { SCENARIOS, publicScenario } = require('../../server/speak/scenarios.js');

const appRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(appRoot, rel), 'utf8');

test('public speak scenarios match the server projection for Korean', () => {
    const expected = SCENARIOS.map((s) => publicScenario(s, 'ko'));
    assert.equal(expected.length, 11);
    assert.deepEqual(SPEAK_SCENARIOS, expected);
    for (const scene of SPEAK_SCENARIOS) {
        assert.equal(typeof scene.id, 'string');
        assert.equal(typeof scene.title, 'string');
        assert.equal(typeof scene.blurb, 'string');
        assert.ok(scene.character === 'horang' || scene.character === 'sora');
        assert.ok(Array.isArray(scene.goals) && scene.goals.length > 0);
        assert.ok(Array.isArray(scene.phrases));
    }
});

test('tutor serves a public document and keeps the signed-in chat', () => {
    const page = read('src/app/tutor/page.jsx');
    const layout = read('src/app/tutor/layout.jsx');
    const landing = read('src/components/tutor/public/TutorLanding.jsx');
    const tryChat = read('src/components/tutor/public/TryChat.jsx');
    const publicCss = read('src/styles/pages/tutorlanding.module.scss');

    // Signed out (and the server HTML) always gets the sales page; a free
    // account gets it too on a bare visit.
    assert.match(page, /const isPublic = !user \|\| \(isFreeAccount && appEntry === false\);/);
    assert.match(page, /if \(isPublic\) \{\s*[\s\S]*?return \(\s*<ContentPage>\s*<TutorLanding/);
    assert.match(landing, /<h1 className=\{styles\.title\}>Stuck on something\? <em>Ask Horang\.<\/em><\/h1>/);
    assert.match(tryChat, /href=\{loginHref\(true\)\}/);
    assert.match(tryChat, /rememberNext\('\/tutor'\)/);
    for (const src of [page, landing, tryChat]) {
        assert.equal(src.includes('?next='), false);
        assert.equal(src.includes('noindex'), false);
    }
    assert.equal(page.includes('router.replace'), false);
    assert.equal(/if \(loading \|\| !isAuthenticated\) return null/.test(page), false);

    const chat = read('src/components/tutor/chat/useTutorChat.js');
    const start = read('src/components/tutor/chat/Start.jsx');
    assert.match(chat, /holdTutorSentence\(\)/);
    assert.match(chat, /peekTutorSentence\(window\.location\.search\)/);
    assert.match(chat, /forgetTutorSentence\(\)/);
    assert.match(start, /<h1>\{t\('tutor\.intro\.title'\)\}<\/h1>/);
    // Every language gets a full set of cards on a blank chat.
    for (const code of ['ko', 'ja', 'zh', 'zh-TW', 'es', 'nl']) {
        const cards = startersFor(code, languageName(code, { [code]: 'x' }));
        assert.equal(cards.length, 6, code);
        for (const card of cards) assert.ok(card.title && card.show && (card.q || card.fill), `${code} ${card.id}`);
    }

    assert.match(layout, /canonical: '\/tutor'/);
    assert.equal(layout.includes('noindex'), false);
    assert.equal(layout.includes('index: false'), false);
    assert.notEqual(publicCss, '');
    assert.equal(/\d+px/.test(publicCss), false);
});

test('speak keeps its H1 and paints scenarios and hero dimensions before the API', () => {
    const page = read('src/app/speak/page.jsx');
    const css = read('src/styles/pages/speak.module.scss');
    const goalsCss = css.slice(css.indexOf('.sceneGoals'), css.indexOf('.planCard'));

    assert.match(page, /<h1 className=\{styles\.title\}>Talk it out with Horang and Sora<\/h1>/);
    assert.match(page, /const scenarios = data\?\.scenarios\?\.length \? data\.scenarios : SPEAK_SCENARIOS;/);
    assert.equal(
        page.includes('className={styles.heroSora} src="/images/speak/sora/happy.webp" alt="" width={705} height={940}'),
        true,
    );
    assert.equal(
        page.includes('className={styles.heroHorang} src="/images/speak/horang/happy.webp" alt="" width={705} height={940}'),
        true,
    );
    const portraits = [
        'public/images/speak/sora/happy.webp',
        'public/images/speak/horang/happy.webp',
    ];
    for (const rel of portraits) {
        const buf = readFileSync(join(appRoot, rel));
        assert.equal(buf.subarray(0, 4).toString('ascii'), 'RIFF', rel);
        assert.equal(buf.subarray(8, 12).toString('ascii'), 'WEBP', rel);
        assert.equal(buf.subarray(12, 16).toString('ascii'), 'VP8X', rel);
        assert.equal(1 + buf.readUIntLE(24, 3), 705, rel);
        assert.equal(1 + buf.readUIntLE(27, 3), 940, rel);
    }
    const imgs = [...page.matchAll(/<img\b[^>]*>/g)].map((match) => match[0]);
    assert.equal(imgs.length, 4);
    for (const img of imgs) {
        assert.match(img, /width=\{705\}/, img);
        assert.match(img, /height=\{940\}/, img);
    }
    assert.match(css, /\.castFace[\s\S]*img \{[^}]*height: auto/);
    assert.match(page, /rememberNext\('\/speak'\)/);
    assert.equal(page.includes('?next='), false);
    assert.match(page, /s\.goals\.join\(' · '\)/);
    assert.notEqual(goalsCss, '');
    assert.equal(/\d+px/.test(goalsCss), false);
});

test('sitemap lists the tool routes, drops feedback, and keeps the song pipeline', () => {
    const src = read('src/app/sitemap.js');
    for (const path of ['/speak', '/tutor', '/typing', '/compose', '/partners', '/app']) {
        assert.match(src, new RegExp(`path: '${path}'`));
    }
    assert.equal(src.includes("path: '/feedback'"), false);
    assert.match(src, /export const dynamic = 'force-dynamic'/);
    assert.match(src, /await fetchSitemapSongs\(\)/);
    assert.match(src, /sitemapVideoEntry\(lyric\)/);
    assert.match(src, /escapeSitemapText\(video\.title\)/);
    assert.match(src, /escapeSitemapText\(video\.description\)/);
    assert.match(src, /artistHubSitemapEntries\(SITE_URL\)/);
    assert.equal(/\btry\b/.test(src), false);
    assert.equal(src.includes('revalidate ='), false);
});
