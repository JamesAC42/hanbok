// TOPIK grammar by level (/topik-grammar and /topik-grammar/level-<n>). Grammar
// pattern pages carry `topik` (1-6) in content/grammar/patterns.json; the Learn
// guides are levelled here.
import { patterns, patternHref } from '@/content/grammar';
import { articles } from '@/content/learn';

export const TOPIK_LEVELS = [
    { level: 1, exam: 'TOPIK I', dek: 'Present and past tense, the core particles, and joining two ideas with and, but and so.' },
    { level: 2, exam: 'TOPIK I', dek: 'Because, in order to, noun modifiers, honorifics and the first "I think" and "have done" patterns.' },
    { level: 3, exam: 'TOPIK II', dek: 'Linking clauses (while, after, as soon as), reported speech and the endings you hear in dramas.' },
    { level: 4, exam: 'TOPIK II', dek: 'Formal written links, nuance endings and the look-alike pairs TOPIK II loves to test.' },
    { level: 5, exam: 'TOPIK II', dek: 'Written and literary patterns for reading passages and essays: let alone, bound to, as long as.' },
    { level: 6, exam: 'TOPIK II', dek: 'Rare, formal and idiomatic patterns from the hardest reading questions.' },
];

// Learn guides (content/learn) that cover TOPIK grammar, by level.
const GUIDE_LEVELS = {
    'korean-a-eo-boda-try': 2,
    'korean-ado-deorado-neundedo': 4,
    'korean-aseo-eoseo-because': 1,
    'korean-aya-hada-have-to': 2,
    'korean-daga-vs-go-naseo': 3,
    'korean-e-vs-eseo': 1,
    'korean-eul-su-itda-can': 1,
    'korean-eunikka-because': 2,
    'korean-euryeogo-in-order-to': 2,
    'korean-future-tense-eul-geoyeyo': 1,
    'korean-go-and-then': 1,
    'korean-go-itda-ing': 1,
    'korean-go-sipda-want-to': 1,
    'korean-hago-wa-gwa-and': 1,
    'korean-honorific-eusi': 2,
    'korean-janhayo-vs-geodeunyo': 3,
    'korean-jiman-but': 1,
    'korean-myeon-if': 1,
    'korean-negation-an-vs-mot': 1,
    'korean-neurago-vs-neun-barame': 4,
    'korean-neunde': 2,
    'korean-neyo-vs-jiyo': 2,
    'korean-noun-modifiers': 2,
    'korean-particles-eun-neun-vs-i-ga': 1,
    'korean-past-tense': 1,
    'korean-present-tense-a-yo-eo-yo': 1,
};

export const topikLevelHref = (level) => `/topik-grammar/level-${level}`;

const fromPatterns = patterns.filter((p) => p.topik).map((p) => ({
    key: p.slug,
    form: p.form,
    meaning: p.meaning,
    href: patternHref(p),
    level: p.topik,
    guide: false,
}));

const fromGuides = articles.filter((a) => GUIDE_LEVELS[a.meta.slug]).map((a) => ({
    key: a.meta.slug,
    form: a.meta.grammar?.[0]?.form || a.meta.shortTitle,
    meaning: a.meta.shortTitle,
    href: `/learn/${a.meta.slug}`,
    level: GUIDE_LEVELS[a.meta.slug],
    guide: true,
}));

// Guides first (they are the basics), then patterns in their file order.
export const topikItems = [...fromGuides, ...fromPatterns];

export const itemsAtLevel = (level) => topikItems.filter((item) => item.level === level);

// A level gets its own page only once it has enough on it to be worth a visit;
// until then its items show on the hub only.
export const MIN_LEVEL_PAGE = 8;
export const hasLevelPage = (level) => itemsAtLevel(level).length >= MIN_LEVEL_PAGE;

export const getTopikLevel = (param) => {
    const m = /^level-([1-6])$/.exec(param || '');
    return m ? TOPIK_LEVELS[Number(m[1]) - 1] : null;
};
