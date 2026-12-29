const SupportedLanguages = require('../supported_languages');

// Many breakdowns are a learner's own writing (Dec 2026 payer survey: people
// translate into Korean and use Analyze to find their mistakes). Without an
// explicit field the model mentioned mistakes only by accident: 4 of 12 test
// sentences clearly, 4 buried in notes, 4 missed. With it: 10 clear, 2 partly,
// none missed, and no false alarms on 18 natural sentences including slang.
// Test data: project files retention/mirinae-compare/mistakes-test.

const MISTAKES_FIELDS = (originalLanguage, translationLanguage) => `,
      "mistakes": [
        {
          "wrong": "the exact wrong part as it appears in the input",
          "fix": "the corrected ${SupportedLanguages[originalLanguage]} for that part",
          "why": "one plain sentence in ${SupportedLanguages[translationLanguage]} on what is wrong and the rule, in everyday words (say object particle, never object_particle)"
        }
      ],
      "corrected": "ONLY when there are mistakes: the whole input rewritten as a native speaker would say it, changing as little as possible"`;

// Slips a teacher always marks but the model read past in learner writing we
// tested (Dec 2026): 아/어 vowel harmony and spacing in 하다/되다 verbs.
const MISTAKE_CHECKS = {
    ko: ' Read every verb ending syllable by syllable, as written: 아/어 vowel harmony (a stem whose last vowel is ㅏ or ㅗ takes 아, every other stem takes 어: 먹아요 → 먹어요, 살어요 → 살아요), irregular stems, and spacing in 하다/되다 verbs (공부 해요 → 공부해요).',
};

// Even told the rule, the model read straight past 아 where 어 belongs
// (읽아요, 씻아요, 접아요: caught 2 of 30 tries) while it caught 어 where 아
// belongs every time (앉어요, 닫어요). With the hint: 15 of 15, and no false
// alarms on names (민아도, 윤아요). 1 hit in 27,000 native Korean strings on
// the site, a deliberate wrong example. So a plain check finds the first kind and the
// prompt asks the model to look at those words. Only 아요/아서/아도/았 after
// a stem syllable that ends in a consonant, so names like 민아 and vocatives
// like 준석아 stay out. 단어, 일본어 and similar nouns are why the other
// direction is left to the model.
const HANGUL_START = 0xac00;
const HANGUL_END = 0xd7a3;
const YANG_VOWELS = new Set([0, 2, 8, 9, 12]); // ㅏ ㅑ ㅗ ㅘ ㅛ
const SSANG_SIOT = 20; // ㅆ as a final consonant: past tense, always 어

const syllable = (ch) => {
    const code = ch ? ch.charCodeAt(0) : 0;
    if (code < HANGUL_START || code > HANGUL_END) return null;
    const n = code - HANGUL_START;
    return { vowel: Math.floor(n / 28) % 21, final: n % 28 };
};

const harmonySlips = (text) => {
    if (typeof text !== 'string' || !text) return [];
    const found = [];
    const words = text.split(/[^\uac00-\ud7a3]+/).filter(Boolean);
    for (const word of words) {
        for (let i = 0; i < word.length - 1; i += 1) {
            const stem = syllable(word[i]);
            if (!stem || !stem.final) continue;
            const next = word[i + 1];
            const after = word[i + 2] || '';
            const isAEnding = next === '았' || (next === '아' && '요서도'.includes(after) && after !== '');
            if (!isAEnding) continue;
            if (stem.final === SSANG_SIOT || !YANG_VOWELS.has(stem.vowel)) {
                if (!found.includes(word)) found.push(word);
                break;
            }
        }
    }
    return found;
};

const slipHint = (originalLanguage, text) => {
    if (originalLanguage !== 'ko') return '';
    const slips = harmonySlips(text).slice(0, 5);
    if (!slips.length) return '';
    return ` A spelling check flagged these words for 아/어 vowel harmony: ${slips.join(', ')}. Look at each one and list it in mistakes if it is really wrong.`;
};

const MISTAKES_RULE = (originalLanguage, number, text = '') => `${number}. Mistakes: many inputs are a learner's own writing. Check it the way a ${SupportedLanguages[originalLanguage]} teacher marks homework: spelling, spacing, particles, conjugation (including irregular verbs), tense, mixed speech or politeness levels, honorifics, word order, and phrasing a native speaker would not use (translated word for word from English).${MISTAKE_CHECKS[originalLanguage] || ''}${slipHint(originalLanguage, text)} List every real mistake in sentence.mistakes, honorifics and speech level included, each one you are sure a teacher would mark, and make corrected apply exactly those fixes and nothing else. Leave mistakes and corrected out when the input is natural ${SupportedLanguages[originalLanguage]}, and never flag slang, casual speech, dropped subjects, or song and poetic style as mistakes. Still break down the input exactly as written.`;

// A second, softer check (from a payer's ask): grammatical input that a native
// speaker still wouldn't say, usually English word for word. Shown as a
// suggestion, never as a mistake. Tested on 31 Korean inputs, 3 runs: 0 of 19
// natural sentences and 0 of 2 borderline ones got a suggestion; 8-9 of 10
// translated-sounding ones did, about 1 weak. Before the pronoun and meaning
// rules below, 3 of 9 changed the meaning or swapped in 그분/그한테.
const NATURAL_FIELDS = (translationLanguage) => `,
      "natural": {
        "text": "ONLY when a native speaker would usually say this differently: the same sentence the way a native speaker would say it",
        "why": "one plain sentence in ${SupportedLanguages[translationLanguage]} on what sounds translated or unusual"
      }`;

const NATURAL_SIGNS = {
    ko: {
        signs: '당신, 그녀, 그, 그것 where a Korean would leave them out, 나의 instead of 내/제, the same subject repeated, stiff calques like 계획하고 있어요, passive verbs for things people simply do (음식이 만들어져요 where a Korean says 음식을 만들어요), written words like 제공되다 or -를 위한 where everyday speech says 나오다 or -에는, English set phrases like 많은 사랑을 받다, or one long sentence with a long description before a noun that a Korean would split in two',
        pronouns: 'you may drop 나/저 and 당신/너 when it is clear who is meant, but a pronoun for anyone or anything else carries meaning, so say it the Korean way (그 사람, 그 여자, 그거) instead of dropping it, and never swap it for 그분 or 걔',
    },
    ja: {
        signs: 'あなた, 彼, 彼女, それ where a Japanese speaker would leave them out, 私は or 私の repeated where it is obvious, or stiff calques like 〜することを計画しています',
        pronouns: 'you may drop 私 and あなた when it is clear who is meant, but a pronoun for anyone or anything else carries meaning, so say it the Japanese way (その人, その子, それ) instead of dropping it, and never swap in a word with a different politeness',
    },
    other: {
        signs: 'pronouns a native speaker would leave out, the same subject repeated, or stiff word-for-word phrasing',
        pronouns: 'you may drop I and you when it is clear who is meant, but a pronoun for anyone or anything else carries meaning, so say it the native way instead of dropping it',
    },
};

const NATURAL_RULE = (originalLanguage, number) => {
    const name = SupportedLanguages[originalLanguage];
    const lang = NATURAL_SIGNS[originalLanguage] || NATURAL_SIGNS.other;
    return `${number}. Natural: separately from mistakes, ask whether a native speaker would actually say it this way. Give one natural version in sentence.natural only if the input (after its corrections) sounds translated word for word from English, for example ${lang.signs}. The natural version must say exactly the same thing: same facts, same tense, same links between ideas (and, but, because), nothing added or dropped. Keep the politeness level and speech style. Change only what a native speaker would change and keep the learner's words wherever they already work; you may split one long sentence into two. Keep every piece of information: ${lang.pronouns}. Do not repeat a word the sentence already has. Leave natural out when the input already sounds like something a ${name} speaker would say, including written, formal, casual, slang and song styles; a different but equally natural wording is not a reason to add it. When in doubt, leave it out.`;
};

module.exports = { MISTAKES_FIELDS, MISTAKES_RULE, NATURAL_FIELDS, NATURAL_RULE, harmonySlips };
