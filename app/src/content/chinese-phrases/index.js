// Chinese word pages ("jiayou meaning"). Each entry in phrases.json is one page
// at /chinese/phrases/<slug>; the JSON shape is documented in README.md here.
import data from './phrases.json';

export const CATEGORIES = [
    { key: 'everyday', title: 'Everyday phrases', dek: 'Nǐ hǎo, xièxie, duìbuqǐ, jiāyóu: the words you hear every day in Chinese.' },
    { key: 'reaction', title: 'Reactions', dek: 'Āiyā, wǒ de tiān, zhēn de: what people blurt out when something happens.' },
    { key: 'people', title: 'Family and calling people', dek: 'Gēge, jiějie, lǎoshī, shīfu: who calls whom what.' },
    { key: 'love', title: 'Love and feelings', dek: 'Wǒ ài nǐ, xiǎng nǐ, qīn\'ài de and the words for what you feel.' },
    { key: 'drama', title: 'C-drama and danmei words', dek: 'Shīzūn, shīxiōng, gōngzǐ, jiānghú: the words from historical and xianxia dramas and novels, explained.' },
    { key: 'internet', title: 'Internet slang', dek: 'YYDS, 666, xswl, nèijuǎn: what Chinese social media is saying.' },
    { key: 'food', title: 'Food and Chinese New Year', dek: 'Gānbēi, jiǎozi, hóngbāo, gōngxǐ fācái: the words around the table and the holidays.' },
];

// Example chips arrive as [[{ t, g, p?, r? }]], r being the pinyin of a part;
// <Example> wants [{ parts: [{ t, g, particle?, r? }] }] and shows r above the characters.
const toWords = (chips) => chips.map((word) => ({
    parts: word.map(({ t, g, p, base, r }) => ({ t, g, ...(p && { particle: true }), ...(base && { base }), ...(r && { r }) })),
}));

export const zhPhrases = data.map((entry) => ({
    ...entry,
    examples: entry.examples.map((ex) => ({ ...ex, words: toWords(ex.chips) })),
}));

const bySlug = new Map(zhPhrases.map((p) => [p.slug, p]));

export const getZhPhrase = (slug) => bySlug.get(slug) || null;

export const zhPhraseHref = (phrase) => `/chinese/phrases/${phrase.slug}`;
