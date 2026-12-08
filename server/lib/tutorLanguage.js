const SupportedLanguages = require('../supported_languages');

const isSupported = (code) => typeof code === 'string' && Object.prototype.hasOwnProperty.call(SupportedLanguages, code);

/**
 * Pick the language Horangi tutors in. The browser's value is only a hint:
 * a chat about a sentence is about that sentence's language, and a chat
 * keeps the language it started with. (The /tutor page used to send 'ko'
 * for every sentence chat, so a Dutch learner got Korean comparisons.)
 */
function resolveTutorLanguage({ sentence = null, conversation = null, requested = null } = {}) {
    if (sentence && isSupported(sentence.originalLanguage)) return sentence.originalLanguage;
    if (conversation && isSupported(conversation.targetLanguage)) return conversation.targetLanguage;
    if (isSupported(requested)) return requested;
    return 'ko';
}

module.exports = { resolveTutorLanguage, isSupported };
