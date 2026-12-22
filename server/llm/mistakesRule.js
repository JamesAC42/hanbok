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

const MISTAKES_RULE = (originalLanguage, number) => `${number}. Mistakes: many inputs are a learner's own writing. Check it the way a ${SupportedLanguages[originalLanguage]} teacher marks homework: spelling, spacing, particles, conjugation (including irregular verbs), tense, mixed speech or politeness levels, honorifics, word order, and phrasing a native speaker would not use (translated word for word from English). List every real mistake in sentence.mistakes, each one you are sure a teacher would mark, and make corrected apply exactly those fixes and nothing else. Leave mistakes and corrected out when the input is natural ${SupportedLanguages[originalLanguage]}, and never flag slang, casual speech, dropped subjects, or song and poetic style as mistakes. Still break down the input exactly as written.`;

module.exports = { MISTAKES_FIELDS, MISTAKES_RULE };
