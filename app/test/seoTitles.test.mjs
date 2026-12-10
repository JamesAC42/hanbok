import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pricingTabTitle, PRICING_METADATA_TITLE } from '../src/lib/pricingTitle.js';
import { en } from '../src/translations/en.js';
import { es } from '../src/translations/es.js';
import { fr } from '../src/translations/fr.js';
import { ja } from '../src/translations/ja.js';
import { ko } from '../src/translations/ko.js';
import { de } from '../src/translations/de.js';
import { hi } from '../src/translations/hi.js';
import { id } from '../src/translations/id.js';
import { vi } from '../src/translations/vi.js';

const appRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(appRoot, rel), 'utf8');

// Root layout appends this. Titles below must not already include it.
const SUFFIX = ' | Hanbok';

const PHRASES = {
    saranghae: 'Saranghae meaning: I love you (사랑해)',
    yeobo: 'Yeobo meaning: honey (여보)',
    kamsahamnida: 'Kamsahamnida meaning: thank you (감사합니다)',
    sunbae: 'Sunbae meaning: senior (선배)',
    jinjja: 'Jinjja (jinja) meaning: really (진짜)',
    ahjussi: 'Ahjussi meaning: mister (아저씨)',
    noona: 'Noona meaning: older sister (누나)',
    unnie: 'Unnie meaning: older sister (언니)',
    maknae: 'Maknae meaning: the youngest (막내)',
    aigoo: 'Aigoo meaning: oh my (아이고)',
    oppa: 'Oppa meaning: older brother (오빠)',
    aegyo: 'Aegyo meaning: acting cute (애교)',
    ajumma: "Ajumma meaning: ma'am (아줌마)",
    chingu: 'Chingu meaning: friend (친구)',
    'bogo-sipeo': 'Bogo sipeo meaning: I miss you (보고 싶어)',
    daebak: 'Daebak meaning: awesome (대박)',
    annyeonghaseyo: 'Annyeonghaseyo meaning: hello (안녕하세요)',
    hyung: 'Hyung meaning: older brother (형)',
    aniyo: 'Aniyo meaning: no (아니요)',
};

const SAYINGS = {
    mom: 'Mom in Korean: eomma (엄마)',
    yes: 'Yes in Korean: ne (네)',
    teacher: 'Teacher in Korean: seonsaengnim (선생님)',
};

// Descriptions stay as they were. Each one already opens with the gloss.
const DESCRIPTIONS = {
    saranghae: '사랑해 means "I love you" in casual Korean. Saranghae vs saranghaeyo, how to reply (nado saranghae), and why it isn\'t only romantic, with examples.',
    yeobo: '여보 means "honey", what Korean spouses call each other. Can unmarried couples say it, how it differs from yeoboseyo, with example sentences.',
    kamsahamnida: '감사합니다 means "thank you" politely. Kamsahamnida or gamsahamnida, why it sounds like kamsamnida, how to reply, with example sentences.',
    sunbae: '선배 means your senior at school or work. Sunbae vs sunbaenim, the opposite word hoobae, and when to add -nim, with example sentences.',
    jinjja: '진짜 (often spelled jinja) means "really" or "seriously". What ah jinjja means, jinjja vs jeongmal, and whether it\'s polite, with examples.',
    ahjussi: '아저씨 means "mister", a middle-aged man. What age counts as ahjussi, when it sounds rude, the word for women, with example sentences.',
    noona: '누나 means "older sister", said by males. Can a girl say noona, and when noona sounds romantic, with example sentences you can break down.',
    unnie: '언니 means "older sister", said by women. Can a guy say unnie, unnie or eonni, and calling a stranger unnie, with example sentences.',
    maknae: '막내 means the youngest member of a family or group. What maknae means in K-pop, golden maknae, and maknae at work, with example sentences.',
    aigoo: '아이고 means "oh dear!" or "ugh". When Koreans say it, whether it\'s only for older people, aigoo vs omo, with example sentences.',
    oppa: '오빠 means "older brother", said by women. Does oppa mean boyfriend, can a guy say it, and calling idols oppa, with example sentences.',
    aegyo: '애교 means acting cute and charming, a big part of K-pop. Is aegyo only for girls, and how people do aegyo, with example sentences.',
    ajumma: '아줌마 means a middle-aged woman, like "ma\'am". When ajumma sounds rude, the politer ajumeoni, and how Koreans use it, with examples.',
    chingu: '친구 means "friend", but in Korean usually someone your own age. Can an older person be your chingu, and boyfriend/girlfriend words.',
    'bogo-sipeo': '보고 싶어 means "I miss you". Bogoshipo or bogo sipeo, saying it to a friend, and the polite form, with example sentences you can break down.',
    daebak: '대박 means "awesome!" or "no way!". Can daebak mean something bad, is it rude, and how to spell it in Korean, with example sentences.',
    annyeonghaseyo: '안녕하세요 means "hello" politely. Can you say it to friends, how to reply, and the casual annyeong, with example sentences you can break down.',
    hyung: '형 means "older brother", said by males to older men they\'re close to. Can girls say hyung, hyung vs hyungnim, with example sentences.',
    aniyo: '아니요 means "no" politely. Aniyo or anieyo, the casual way to say no, and whether aniyo sounds rude, with example sentences.',
    mom: 'Mom in Korean is 엄마 (eomma). When to say 어머니 or 어머님 instead, why Koreans say "uri eomma", and how to say I love you, Mom, with examples.',
    yes: 'Yes in Korean is 네 (ne). Why it can sound like "deh", when to say 예 or the casual 응, and the trap with negative questions, with examples.',
    teacher: 'Teacher in Korean is 선생님 (seonsaengnim). The short 쌤 students use, 교수님 for professors, and why you never call a teacher by name, with examples.',
};

function composed(title) {
    assert.equal(title.includes(SUFFIX), false, `${title} already includes the layout suffix`);
    const rendered = `${title}${SUFFIX}`;
    assert.equal(rendered.startsWith(title), true);
    assert.equal(rendered.endsWith(SUFFIX), true);
    assert.equal(rendered.split(SUFFIX).length - 1, 1);
    return rendered;
}

test('phrase and how-to-say titles lead with the answer and keep descriptions', () => {
    const phrases = JSON.parse(read('src/content/phrases/phrases.json'));
    const sayings = JSON.parse(read('src/content/how-to-say/entries.json'));
    const bySlug = new Map([...phrases, ...sayings].map((entry) => [entry.slug, entry]));

    for (const [slug, title] of Object.entries({ ...PHRASES, ...SAYINGS })) {
        const entry = bySlug.get(slug);
        assert.ok(entry, slug);
        assert.equal(entry.seo.title, title);
        assert.equal(entry.seo.description, DESCRIPTIONS[slug]);
        composed(title);
    }

    assert.equal(Object.keys(PHRASES).length, 19);
    assert.equal(Object.keys(SAYINGS).length, 3);
});

test('root template appends | Hanbok and these routes do not set their own', () => {
    const root = read('src/app/layout.jsx');
    assert.match(root, /template:\s*"%s \| Hanbok"/);

    const phrasePage = read('src/app/phrases/[slug]/page.jsx');
    const sayingPage = read('src/app/how-to-say/[slug]/page.jsx');
    assert.match(phrasePage, /p\.seo\?\.title/);
    assert.match(sayingPage, /s\.seo\?\.title/);
    assert.equal(phrasePage.includes('title: {'), false);
    assert.equal(sayingPage.includes('title: {'), false);

    const analyze = read('src/app/analyze/layout.jsx');
    const pricing = read('src/app/pricing/layout.jsx');
    assert.match(analyze, /title:\s*'Korean sentence analyzer'/);
    assert.match(pricing, /title:\s*'Hanbok pricing'/);
    assert.match(analyze, /description:\s*'Paste any Korean, Japanese or Chinese sentence/);
    assert.match(pricing, /description:\s*'Start free with Hanbok/);
    composed('Korean sentence analyzer');
    composed('Hanbok pricing');
});

test('pricing hydration keeps the metadata title unless a locale has its own', () => {
    const resources = { en, es, fr, ja, ko, de, hi, id, vi };
    assert.equal(PRICING_METADATA_TITLE, 'Hanbok pricing | Hanbok');
    assert.equal(en.pricing.pageTitle, PRICING_METADATA_TITLE);
    assert.equal(pricingTabTitle('en', resources), PRICING_METADATA_TITLE);
    assert.equal(pricingTabTitle(undefined, resources), PRICING_METADATA_TITLE);
    // de, hi, id, and vi have no pricing copy, so they fall back to English.
    for (const lang of ['de', 'hi', 'id', 'vi']) {
        assert.equal(resources[lang].pricing, undefined);
        assert.equal(pricingTabTitle(lang, resources), PRICING_METADATA_TITLE);
    }
    assert.equal(pricingTabTitle('es', resources), 'Hanbok - Precios');
    assert.equal(pricingTabTitle('fr', resources), 'Hanbok - Tarifs');
    assert.equal(pricingTabTitle('ja', resources), 'Hanbokの料金');
    assert.equal(pricingTabTitle('ko', resources), 'Hanbok - 가격');

    const page = read('src/app/pricing/page.jsx');
    assert.match(page, /document\.title = pricingTabTitle\(nativeLanguage, resources\)/);
    assert.equal(page.includes("t('pricing.pageTitle')"), false);
    assert.equal(page.includes('Hanbok - Pricing'), false);
});

test('korean sentence analyzer keeps its long title and links to /analyze', () => {
    const page = read('src/app/korean-sentence-analyzer/page.jsx');
    assert.match(page, /const TITLE = 'Free Korean Sentence Analyzer: Word-by-Word Breakdown'/);
    assert.match(page, /title:\s*TITLE/);
    assert.match(page, /<Link href="\/analyze">Korean sentence analyzer<\/Link>/);
    composed('Free Korean Sentence Analyzer: Word-by-Word Breakdown');
});
