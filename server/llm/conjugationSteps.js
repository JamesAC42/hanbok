const SupportedLanguages = require('../supported_languages');

// The word details build a word up letter by letter as the learner drags
// through its steps (app/src/lib/wordBuild.js), so each step has to say what
// the word looks like once it is done. Before these fields a step was free
// text only, and the word's shape had to be guessed from the sentence.
const STEP_FIELDS = (originalLanguage, translationLanguage) => {
    const from = SupportedLanguages[originalLanguage];
    const to = SupportedLanguages[translationLanguage];
    return `,
                "form": "the whole word in ${from} script exactly as it stands right after this step",
                "piece": "only the part this step adds or takes off, in ${from} script",
                "meaning": "what the form means now, 1 to 5 words in ${to}. Omit it for a bare stem"`;
};

const EXAMPLES = {
    ko: 'For 왔어요 from 오다: (1) take off -다: form 오, piece 다; (2) past tense: form 왔, piece 았, meaning "came"; (3) polite ending: form 왔어요, piece 어요, meaning "came (polite)". Give piece in the one shape used here (았, never 았/었) and without hyphens. A contraction or an irregular stem change belongs to the step whose ending causes it (오 + 았 → 왔, 춥 + 어요 → 추워요, 듣 + 었 → 들었), so never write an uncontracted form that nobody says as its own step',
    ja: 'For 食べなかった from 食べる: (1) drop る: form 食べ, piece る; (2) negative: form 食べない, piece ない, meaning "doesn\'t eat"; (3) past: form 食べなかった, piece かった, meaning "didn\'t eat". For 書いて from 書く: (1) form 書いて, piece て, with the sound change く → い explained in the same step. Keep the kanji exactly as the input writes them, and never put readings or romaji in form or piece',
};

// fixesMistakes: for prompts that also ask for sentence.mistakes. A learner's
// slip must not be taught as a rule, so 먹아요 builds into 먹어요. Kept to a few
// words on purpose: a longer version with examples made the model list fewer
// honorific and speech level mistakes (Dec 2026, 28 runs of 3 sentences).
const STEPS_RULE = (originalLanguage, { fixesMistakes = false } = {}) => ` In every conjugation step, fill in form, piece and meaning: form is the whole word at that point with nothing else around it (no hyphens, brackets, arrows, plus signs or notes), and the form of the last step is the word ${fixesMistakes ? 'as it appears in the input, without particles, or its fix if sentence.mistakes corrects it' : 'exactly as it appears in the input, without particles'}. Start from the dictionary form, so the first step is the first change to it, and make one change per step.${EXAMPLES[originalLanguage] ? ` ${EXAMPLES[originalLanguage]}.` : ''} Leave conjugation out for words that do not conjugate.`;

// What the dictionary form means on its own: the build starts from it.
const BASE_FIELD = (translationLanguage) => `
            "base_meaning": "what the dictionary form means by itself, 1 to 4 words in ${SupportedLanguages[translationLanguage]} (for example to come)",`;

module.exports = { STEP_FIELDS, STEPS_RULE, BASE_FIELD };
