import { FREE_WEEKLY } from '../src/lib/freePlan.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PLAN_FEATURES, PLAN_PRICES } from '../src/lib/plans.js';
import {
    HOME_DESCRIPTION,
    ORGANIZATION_SAME_AS,
    analyzeWebApplicationJsonLd,
    bcp47LanguageCodes,
    homeJsonLd,
    learnArticleJsonLd,
    planFeatureDescription,
    planOffers,
    pricingOfferCatalog,
    songFaqPage,
    toBcp47,
} from '../src/lib/structuredData.js';

const appRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(appRoot, rel), 'utf8');

const PRICING_URL = 'https://hanbokstudy.com/pricing';

const forbidRichResultTraps = (data) => {
    const json = JSON.stringify(data);
    assert.equal(json.includes('aggregateRating'), false);
    assert.equal(json.includes('AggregateRating'), false);
    assert.equal(json.includes('SearchAction'), false);
    assert.equal(json.includes('potentialAction'), false);
};

test('home description leads with the paste-a-sentence promise and stays within 155 characters', () => {
    assert.equal(
        HOME_DESCRIPTION,
        'Paste any Korean, Japanese or Chinese sentence and Hanbok breaks it down word by word: grammar, readings, translation and audio. Free to start.',
    );
    assert.equal(HOME_DESCRIPTION.length, 143);
    assert.ok(HOME_DESCRIPTION.length <= 155);
    assert.equal(HOME_DESCRIPTION.startsWith('Paste any Korean, Japanese or Chinese sentence'), true);
    assert.equal(HOME_DESCRIPTION.includes('flashcards'), false);
    assert.equal(HOME_DESCRIPTION.includes('K-pop'), false);

    const page = read('src/app/page.jsx');
    assert.match(page, /description: HOME_DESCRIPTION/);
    assert.equal(page.includes('Save words to flashcards'), false);
    assert.equal(page.includes('aggregateRating'), false);
    assert.equal(page.includes('SearchAction'), false);
});

test('organization sameAs is the footer profiles, in the order TikTok through GitHub', () => {
    assert.deepEqual(ORGANIZATION_SAME_AS, [
        'https://www.tiktok.com/@hanbokstudy',
        'https://www.instagram.com/hanbokstudy',
        'https://www.youtube.com/@HanbokStudy',
        'https://x.com/fifltriggi',
        'https://discord.gg/EQVvphzctc',
        'https://github.com/JamesAC42/hanbok',
    ]);
    const footer = read('src/components/Footer.jsx');
    const links = read('src/components/footerLinks.js');
    for (const url of ORGANIZATION_SAME_AS) {
        assert.equal(footer.includes(url) || links.includes(url), true, url);
    }
    assert.match(footer, /https:\/\/discord\.gg\/EQVvphzctc/);
});

test('plan offers keep the free price and add Basic and Plus monthly and yearly from plans.js', () => {
    const offers = planOffers();
    assert.deepEqual(offers.map((offer) => offer.name), [
        'Free',
        'Basic monthly',
        'Basic yearly',
        'Plus monthly',
        'Plus yearly',
    ]);
    assert.deepEqual(offers.map((offer) => offer.price), [
        '0',
        String(PLAN_PRICES.basic.monthly),
        String(PLAN_PRICES.basic.yearly),
        String(PLAN_PRICES.plus.monthly),
        String(PLAN_PRICES.plus.yearly),
    ]);
    assert.deepEqual(offers.map((offer) => offer.price), ['0', '4', '40', '10', '99']);
    for (const offer of offers) {
        assert.equal(offer['@type'], 'Offer');
        assert.equal(offer.priceCurrency, 'USD');
        assert.equal(offer.url, PRICING_URL);
        assert.equal(typeof offer.price, 'string');
    }
    assert.equal(Object.hasOwn(offers[0], 'priceSpecification'), false);
    assert.equal(offers[1].priceSpecification.billingDuration, 'P1M');
    assert.equal(offers[1].priceSpecification.unitCode, 'MON');
    assert.equal(offers[2].priceSpecification.billingDuration, 'P1Y');
    assert.equal(offers[2].priceSpecification.unitCode, 'ANN');
    assert.equal(offers[4].priceSpecification.price, '99');

    assert.equal(offers[0].description, planFeatureDescription('free'));
    assert.equal(offers[1].description, planFeatureDescription('basic'));
    assert.equal(offers[3].description, planFeatureDescription('plus'));
    assert.equal(offers[1].description, offers[2].description);
    assert.equal(offers[3].description, offers[4].description);
    for (const feature of PLAN_FEATURES.free) assert.equal(offers[0].description.includes(feature), true);
    for (const feature of PLAN_FEATURES.basic) assert.equal(offers[1].description.includes(feature), true);
    for (const feature of PLAN_FEATURES.plus) assert.equal(offers[3].description.includes(feature), true);

    const pricingPage = read('src/app/pricing/page.jsx');
    // en.js writes the free limit as ${FREE_WEEKLY}: compare with the number filled in.
    const english = read('src/translations/en.js').replaceAll('${FREE_WEEKLY}', String(FREE_WEEKLY));
    for (const feature of [...PLAN_FEATURES.free, ...PLAN_FEATURES.basic, ...PLAN_FEATURES.plus]) {
        assert.equal(pricingPage.includes(feature) || english.includes(feature), true, feature);
    }
});

test('home JSON-LD adds sameAs and the plan offers and does not invent search or ratings', () => {
    const faq = [{ q: 'Is Hanbok free?', a: 'Yes. The free plan is a real plan.' }];
    const graph = homeJsonLd(faq);
    assert.deepEqual(graph.map((node) => node['@type']), ['WebSite', 'Organization', 'WebApplication', 'FAQPage']);
    assert.equal(Object.hasOwn(graph[0], 'potentialAction'), false);
    assert.deepEqual(graph[1].sameAs, ORGANIZATION_SAME_AS);
    assert.equal(graph[1].logo, 'https://hanbokstudy.com/hanbokicon-512x512.png');
    assert.deepEqual(graph[2].offers, planOffers());
    assert.equal(graph[2].offers[0].price, '0');
    assert.deepEqual(graph[3].mainEntity, [{
        '@type': 'Question',
        name: 'Is Hanbok free?',
        acceptedAnswer: { '@type': 'Answer', text: 'Yes. The free plan is a real plan.' },
    }]);
    forbidRichResultTraps(graph);

    const page = read('src/app/page.jsx');
    assert.match(page, /homeJsonLd\(FAQ\)/);
});

test('pricing OfferCatalog lists the same offers and keeps the Hanbok pricing title', () => {
    const catalog = pricingOfferCatalog();
    assert.equal(catalog['@type'], 'OfferCatalog');
    assert.equal(catalog.name, 'Hanbok pricing');
    assert.equal(catalog.url, PRICING_URL);
    assert.deepEqual(catalog.itemListElement, planOffers());
    forbidRichResultTraps(catalog);

    const layout = read('src/app/pricing/layout.jsx');
    assert.match(layout, /title: 'Hanbok pricing'/);
    assert.match(layout, /pricingOfferCatalog\(\)/);
    assert.match(layout, /<JsonLd data=\{pricingOfferCatalog\(\)\} \/>/);
    assert.equal(layout.includes('aggregateRating'), false);
});

test('analyze languages are BCP-47 codes, including zh-Hant for traditional Chinese', () => {
    assert.equal(toBcp47('zh-TW'), 'zh-Hant');
    assert.equal(toBcp47('zh'), 'zh-Hans');
    assert.equal(toBcp47('ko'), 'ko');
    assert.deepEqual(bcp47LanguageCodes(), [
        'ko', 'zh-Hans', 'zh-Hant', 'ja', 'es', 'it', 'fr', 'de', 'nl', 'ru', 'tr', 'en',
    ]);
    const codes = bcp47LanguageCodes();
    for (const banned of ['chineseTraditional', 'zh-TW', 'korean', 'japanese', 'chinese']) {
        assert.equal(codes.includes(banned), false, banned);
    }

    const app = analyzeWebApplicationJsonLd();
    assert.equal(app['@type'], 'WebApplication');
    assert.equal(app.name, 'Hanbok');
    assert.equal(app.url, 'https://hanbokstudy.com/analyze');
    assert.equal(app.applicationCategory, 'EducationalApplication');
    assert.equal(app.operatingSystem, 'Web');
    assert.deepEqual(app.offers, { '@type': 'Offer', price: '0', priceCurrency: 'USD' });
    assert.deepEqual(app.availableLanguage, codes);
    assert.equal(app.description, 'Multi-language learning tool with AI-powered sentence analysis');
    forbidRichResultTraps(app);

    const layout = read('src/app/analyze/layout.jsx');
    assert.match(layout, /title: 'Korean sentence analyzer'/);
    assert.match(layout, /analyzeWebApplicationJsonLd\(\)/);
    const page = read('src/app/analyze/page.jsx');
    assert.equal(page.includes('useEffect'), false);
    assert.equal(page.includes('ld+json'), false);
    assert.equal(page.includes('supportedLanguages'), false);
    assert.equal(page.includes('availableLanguage'), false);
});

test('learn articles are Article and LearningResource, in English, about the target language', () => {
    const meta = {
        slug: 'korean-sentence-structure',
        language: 'ko',
        title: 'Korean Sentence Structure: Word Order Made Simple',
        description: 'Korean puts the verb last.',
        level: 'Beginner',
        minutes: 7,
        published: '2026-10-06',
        updated: '2026-11-01',
        grammar: [
            { form: '을/를', label: 'object particle' },
            { form: '  에  ', label: 'time' },
            { form: '', label: 'blank' },
            { label: 'missing form' },
            null,
        ],
    };
    const url = 'https://hanbokstudy.com/learn/korean-sentence-structure';
    const article = learnArticleJsonLd(meta, url);
    assert.deepEqual(article['@type'], ['Article', 'LearningResource']);
    assert.equal(article.headline, meta.title);
    assert.equal(article.name, meta.title);
    assert.equal(article.description, meta.description);
    assert.equal(article.url, url);
    assert.equal(article.datePublished, '2026-10-06');
    assert.equal(article.dateModified, '2026-11-01');
    assert.equal(article.inLanguage, 'en');
    assert.equal(article.educationalLevel, 'Beginner');
    assert.equal(article.timeRequired, 'PT7M');
    assert.deepEqual(article.teaches, ['을/를', '에']);
    assert.deepEqual(article.about, { '@type': 'Language', name: 'Korean', alternateName: 'ko' });
    assert.equal(article.publisher.logo['@type'], 'ImageObject');
    forbidRichResultTraps(article);

    const japanese = learnArticleJsonLd({
        title: 'A Japanese guide',
        description: 'In English.',
        language: 'ja',
        level: 'Intermediate',
        minutes: 8,
        published: '2026-01-01',
        grammar: [{ form: 'て-form', label: 'te' }],
    }, 'https://hanbokstudy.com/learn/example');
    assert.equal(japanese.inLanguage, 'en');
    assert.deepEqual(japanese.about, { '@type': 'Language', name: 'Japanese', alternateName: 'ja' });
    assert.equal(japanese.dateModified, '2026-01-01');
    assert.equal(japanese.timeRequired, 'PT8M');
    assert.deepEqual(japanese.teaches, ['て-form']);

    const traditional = learnArticleJsonLd({
        title: 'Traditional',
        description: 'English about traditional Chinese.',
        language: 'zh-TW',
        level: 'Beginner',
        minutes: 6,
        published: '2026-01-01',
    }, 'https://hanbokstudy.com/learn/zh');
    assert.equal(traditional.inLanguage, 'en');
    assert.deepEqual(traditional.about, { '@type': 'Language', name: 'Chinese', alternateName: 'zh-Hant' });
    assert.equal(Object.hasOwn(traditional, 'teaches'), false);
});

test('learn resource fields are omitted when meta does not have them', () => {
    const article = learnArticleJsonLd({
        title: 'K-drama words',
        description: 'A word list.',
        language: 'ko',
        published: '2026-10-06',
        minutes: 0,
        grammar: [],
    }, 'https://hanbokstudy.com/learn/korean-words-from-kdramas');
    assert.equal(article.inLanguage, 'en');
    assert.deepEqual(article.about, { '@type': 'Language', name: 'Korean', alternateName: 'ko' });
    assert.equal(Object.hasOwn(article, 'educationalLevel'), false);
    assert.equal(Object.hasOwn(article, 'timeRequired'), false);
    assert.equal(Object.hasOwn(article, 'teaches'), false);

    for (const minutes of [undefined, null, '7', -3, Number.NaN, Number.POSITIVE_INFINITY, 0]) {
        const sparse = learnArticleJsonLd({
            title: 'T',
            description: 'D',
            published: '2026-01-01',
            minutes,
        }, 'https://hanbokstudy.com/learn/t');
        assert.equal(Object.hasOwn(sparse, 'timeRequired'), false, `minutes ${minutes}`);
        assert.equal(Object.hasOwn(sparse, 'about'), false);
        assert.equal(Object.hasOwn(sparse, 'teaches'), false);
        assert.equal(sparse.inLanguage, 'en');
    }

    const fractional = learnArticleJsonLd({
        title: 'T',
        description: 'D',
        language: 'zh',
        level: '  ',
        minutes: 7.5,
        published: '2026-01-01',
        grammar: [{ form: '   ' }],
    }, 'https://hanbokstudy.com/learn/t');
    assert.equal(fractional.timeRequired, 'PT7.5M');
    assert.equal(Object.hasOwn(fractional, 'educationalLevel'), false);
    assert.equal(Object.hasOwn(fractional, 'teaches'), false);
    assert.deepEqual(fractional.about, { '@type': 'Language', name: 'Chinese', alternateName: 'zh-Hans' });
});

test('song FAQPage matches the Q&As AboutSong can render', () => {
    const meaning = 'A song about saying hello.\n\nThe singer greets the world.';
    const page = songFaqPage({
        title: 'Hello',
        about: {
            meaning,
            faq: [
                { q: ' What does the title mean? ', a: ' It means hello. ' },
                { q: '   ', a: 'blank question' },
                { q: 'Only a question' },
                { q: 'Number answer', a: 12 },
                null,
                { question: 'Wrong keys', answer: 'Nope' },
                { q: 'What language is it?', a: 'Korean.' },
            ],
        },
    });
    assert.deepEqual(page, {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: [
            {
                '@type': 'Question',
                name: 'What does the title mean?',
                acceptedAnswer: { '@type': 'Answer', text: 'It means hello.' },
            },
            {
                '@type': 'Question',
                name: 'What language is it?',
                acceptedAnswer: { '@type': 'Answer', text: 'Korean.' },
            },
        ],
    });
    forbidRichResultTraps(page);

    // AboutSong returns null without a meaning, so the FAQ is not on the page.
    assert.equal(songFaqPage({ about: { faq: [{ q: 'Q', a: 'A' }] } }), null);
    assert.equal(songFaqPage({ about: { meaning: '', faq: [{ q: 'Q', a: 'A' }] } }), null);
    assert.equal(songFaqPage({ about: { meaning, faq: [] } }), null);
    assert.equal(songFaqPage({ about: { meaning, faq: [{ q: ' ', a: ' ' }] } }), null);
    assert.equal(songFaqPage({ about: { meaning } }), null);
    assert.equal(songFaqPage({ about: { meaning, faq: 'not-an-array' } }), null);
    assert.equal(songFaqPage({}), null);
    assert.equal(songFaqPage(null), null);

    // Whitespace meaning is still truthy, which is when AboutSong renders the FAQ.
    const whitespace = songFaqPage({ about: { meaning: '   ', faq: [{ q: 'Q', a: 'A' }] } });
    assert.equal(whitespace.mainEntity.length, 1);
    assert.equal(whitespace.mainEntity[0].name, 'Q');
});

test('the lyric page keeps the 404, video schema, and view wiring, and adds FAQ only as data', () => {
    const page = read('src/app/lyrics/[lyricId]/page.jsx');
    assert.match(page, /classifyLyricPage/);
    assert.match(page, /if \(classified\.missing\) notFound\(\)/);
    assert.match(page, /getPublicLyric/);
    assert.match(page, /buildVideoObject/);
    assert.match(page, /songFaqPage\(lyric\)/);
    assert.match(page, /<Suspense/);
    assert.match(page, /<AboutSong lyric=\{lyric\} \/>/);
    const client = read('src/app/lyrics/[lyricId]/LyricPageClient.jsx');
    assert.match(client, /HeroArtPreload/);
    assert.match(client, /recordLyricView/);
    assert.match(read('src/components/lyrics/VideoFacade.jsx'), /Watch on YouTube/);
    assert.equal(page.includes('aggregateRating'), false);
});
