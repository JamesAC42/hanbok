// JSON-LD builders for the pages that already render this data.
// Kept free of the server fetch helper so unit tests can import it.
import { PLAN_FEATURES, PLAN_PRICES, BASIC_FOR_SALE } from './plans.js';
import { supportedLanguages } from '../translations/supportedLanguages.js';
import { ONE_LINER } from './brand.js';

const SITE_URL = 'https://hanbokstudy.com';
const SITE_NAME = 'Hanbok';
const PRICING_URL = `${SITE_URL}/pricing`;

// Meta description for /. Leads with the paste-a-sentence promise and stays
// inside the snippet length (the previous copy was 245 characters).
export const HOME_DESCRIPTION = 'Paste any Korean, Japanese or Chinese sentence and Hanbok breaks it down word by word: grammar, readings, translation and audio. Free to start.';

// Profiles already linked from the footer. Discord is the constant in
// Footer.jsx; the rest are the Follow column in footerLinks.js.
export const ORGANIZATION_SAME_AS = [
    'https://www.tiktok.com/@hanbokstudy',
    'https://www.instagram.com/hanbokstudy',
    'https://www.youtube.com/@HanbokStudy',
    'https://x.com/fifltriggi',
    'https://discord.gg/EQVvphzctc',
    'https://github.com/JamesAC42/hanbok',
];

// Internal keys such as zh-TW and the value chineseTraditional are not what
// schema.org availableLanguage should carry. zh is simplified Chinese in this
// app (zh-TW is traditional).
const BCP47 = {
    zh: 'zh-Hans',
    'zh-TW': 'zh-Hant',
};

export function toBcp47(code) {
    return BCP47[code] || code;
}

export function bcp47LanguageCodes(languages = supportedLanguages) {
    return Object.keys(languages).map(toBcp47);
}

function languageName(code) {
    const name = supportedLanguages[code];
    if (!name) return '';
    if (name === 'chineseTraditional') return 'Chinese';
    return name.charAt(0).toUpperCase() + name.slice(1);
}

export function planFeatureDescription(plan) {
    const features = PLAN_FEATURES[plan];
    if (!features?.length) return '';
    return `${features.join('. ')}.`;
}

// Free (price 0) plus Plus (and Basic while BASIC_FOR_SALE), monthly and yearly, at the list prices.
function paidOffer(plan, period) {
    const price = String(PLAN_PRICES[plan][period]);
    const yearly = period === 'yearly';
    return {
        '@type': 'Offer',
        name: `${plan === 'basic' ? 'Basic' : 'Plus'} ${yearly ? 'yearly' : 'monthly'}`,
        price,
        priceCurrency: 'USD',
        url: PRICING_URL,
        description: planFeatureDescription(plan),
        priceSpecification: {
            '@type': 'UnitPriceSpecification',
            price,
            priceCurrency: 'USD',
            billingDuration: yearly ? 'P1Y' : 'P1M',
            unitCode: yearly ? 'ANN' : 'MON',
        },
    };
}

export function planOffers() {
    return [
        {
            '@type': 'Offer',
            name: 'Free',
            price: '0',
            priceCurrency: 'USD',
            url: PRICING_URL,
            description: planFeatureDescription('free'),
        },
        ...(BASIC_FOR_SALE ? [paidOffer('basic', 'monthly'), paidOffer('basic', 'yearly')] : []),
        paidOffer('plus', 'monthly'),
        paidOffer('plus', 'yearly'),
    ];
}

export function pricingOfferCatalog() {
    return {
        '@context': 'https://schema.org',
        '@type': 'OfferCatalog',
        name: 'Hanbok pricing',
        url: PRICING_URL,
        itemListElement: planOffers(),
    };
}

export function homeJsonLd(faq) {
    return [
        {
            '@context': 'https://schema.org',
            '@type': 'WebSite',
            name: SITE_NAME,
            alternateName: 'Hanbok Study',
            url: SITE_URL,
        },
        {
            '@context': 'https://schema.org',
            '@type': 'Organization',
            name: SITE_NAME,
            url: SITE_URL,
            logo: `${SITE_URL}/hanbokicon-512x512.png`,
            description: ONE_LINER,
            sameAs: ORGANIZATION_SAME_AS,
        },
        {
            '@context': 'https://schema.org',
            '@type': 'WebApplication',
            name: SITE_NAME,
            url: SITE_URL,
            applicationCategory: 'EducationalApplication',
            operatingSystem: 'Any (web browser)',
            description: ONE_LINER,
            offers: planOffers(),
        },
        {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: (faq || []).map((item) => ({
                '@type': 'Question',
                name: item.q,
                acceptedAnswer: { '@type': 'Answer', text: item.a },
            })),
        },
    ];
}

// The graph the analyze page used to inject in useEffect, with BCP-47 codes.
export function analyzeWebApplicationJsonLd() {
    return {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: SITE_NAME,
        url: `${SITE_URL}/analyze`,
        description: 'Multi-language learning tool with AI-powered sentence analysis',
        applicationCategory: 'EducationalApplication',
        operatingSystem: 'Web',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        availableLanguage: bcp47LanguageCodes(),
    };
}

function timeRequired(minutes) {
    if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes <= 0) return undefined;
    return `PT${minutes}M`;
}

function teachesFrom(grammar) {
    if (!Array.isArray(grammar)) return undefined;
    const forms = grammar
        .map((item) => (item && typeof item.form === 'string' ? item.form.trim() : ''))
        .filter(Boolean);
    return forms.length ? forms : undefined;
}

function aboutLanguage(code) {
    if (typeof code !== 'string' || !code.trim()) return undefined;
    return {
        '@type': 'Language',
        name: languageName(code) || code,
        alternateName: toBcp47(code),
    };
}

// Article plus the LearningResource fields the guide meta already has.
// The guide is written in English about the target language.
export function learnArticleJsonLd(meta, url) {
    const article = {
        '@context': 'https://schema.org',
        '@type': ['Article', 'LearningResource'],
        headline: meta.title,
        name: meta.title,
        description: meta.description,
        url,
        datePublished: meta.published,
        dateModified: meta.updated || meta.published,
        inLanguage: 'en',
        author: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
        publisher: {
            '@type': 'Organization',
            name: SITE_NAME,
            url: SITE_URL,
            logo: { '@type': 'ImageObject', url: `${SITE_URL}/hanbokicon-512x512.png` },
        },
    };
    if (typeof meta.level === 'string' && meta.level.trim()) article.educationalLevel = meta.level;
    const duration = timeRequired(meta.minutes);
    if (duration) article.timeRequired = duration;
    const teaches = teachesFrom(meta.grammar);
    if (teaches) article.teaches = teaches;
    const about = aboutLanguage(meta.language);
    if (about) article.about = about;
    return article;
}

const filled = (value) => typeof value === 'string' && value.trim().length > 0;

// Q&As AboutSong actually shows: it returns nothing without about.meaning,
// and Faq renders { q, a }. Blank or non-string entries are not questions.
export function songFaqPage(lyric) {
    const about = lyric?.about;
    if (!about || typeof about.meaning !== 'string' || !about.meaning) return null;
    if (!Array.isArray(about.faq) || about.faq.length === 0) return null;
    const mainEntity = about.faq
        .filter((item) => item && filled(item.q) && filled(item.a))
        .map((item) => ({
            '@type': 'Question',
            name: item.q.trim(),
            acceptedAnswer: { '@type': 'Answer', text: item.a.trim() },
        }));
    if (!mainEntity.length) return null;
    return {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity,
    };
}

// ItemList for a hub index. `items` must be the same entries the page renders,
// in that order, each with the visible name and the absolute URL of its link.
// Blank rows are dropped so a hole in the data does not shift later positions.
// Returns null when nothing is left, so a failed catalog does not emit an empty list.
export function buildItemList({ name, url, items } = {}) {
    const entries = (Array.isArray(items) ? items : []).flatMap((item) => {
        const itemName = typeof item?.name === 'string' ? item.name.trim() : '';
        const itemUrl = typeof item?.url === 'string' ? item.url.trim() : '';
        if (!itemName || !itemUrl) return [];
        return [{ name: itemName, url: itemUrl }];
    });
    if (!entries.length) return null;
    const list = {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        itemListElement: entries.map((item, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: item.name,
            url: item.url,
        })),
    };
    if (typeof name === 'string' && name.trim()) list.name = name.trim();
    if (typeof url === 'string' && url.trim()) list.url = url.trim();
    return list;
}

// Copy for a song share card. getPublicLyric already drops missing and
// unpublished songs, so a null lyric is the generic card: no title, artist,
// or id from a draft.
export function lyricShareCard(lyric, languageLabel = '') {
    const title = typeof lyric?.title === 'string' ? lyric.title.trim() : '';
    if (!title) {
        return {
            found: false,
            eyebrow: 'SONG LYRICS',
            title: 'Song lyrics',
            artist: 'Line-by-line English translations',
        };
    }
    const artist = typeof lyric.artist === 'string' ? lyric.artist.trim() : '';
    const language = typeof languageLabel === 'string' ? languageLabel.trim() : '';
    return {
        found: true,
        eyebrow: language ? `${language.toUpperCase()} LYRICS` : 'SONG LYRICS',
        title,
        artist,
    };
}
