// Which letters a learner typed, for languages with their own script. Someone
// studying Korean who types "I miss you" or "saranghae" gets the Korean broken
// down instead of a "that's not Korean" error (controllers/auth/submitSentence).
const HAN = '\\u3400-\\u4DBF\\u4E00-\\u9FFF\\uF900-\\uFAFF';
const OWN_SCRIPT = {
    ko: /[\u1100-\u11FF\u3130-\u318F\uA960-\uA97F\uAC00-\uD7AF]/g,
    ja: new RegExp(`[\\u3040-\\u30FF\\u31F0-\\u31FF\\uFF66-\\uFF9F${HAN}]`, 'g'),
    zh: new RegExp(`[${HAN}]`, 'g'),
    'zh-TW': new RegExp(`[${HAN}]`, 'g'),
    ru: /[\u0400-\u04FF]/g,
    hi: /[\u0900-\u097F]/g,
};
const LATIN = /[A-Za-z\u00C0-\u024F\u1E00-\u1EFF]/g;
const USES_HAN = new Set(['ja', 'zh', 'zh-TW']);

const count = (text, re) => (String(text || '').match(re) || []).length;

// At least 80% Latin letters, the same bar as app/src/lib/inputScript.js.
const typedInLatin = (text, language) => {
    if (!OWN_SCRIPT[language]) return false;
    const latin = count(text, LATIN);
    return latin > 0 && latin / count(text, /\p{L}/gu) >= 0.8;
};

// "How do I say" text that is already in the language being learned. Japanese
// and Chinese share characters, so between those two we can't tell.
const alreadyWrittenIn = (text, language, nativeLanguage) => {
    if (!OWN_SCRIPT[language] || language === nativeLanguage) return false;
    if (USES_HAN.has(language) && USES_HAN.has(nativeLanguage)) return false;
    const own = count(text, OWN_SCRIPT[language]);
    return own > 0 && own / count(text, /\p{L}/gu) >= 0.8;
};

module.exports = { typedInLatin, alreadyWrittenIn, hasOwnScript: (language) => Boolean(OWN_SCRIPT[language]) };
