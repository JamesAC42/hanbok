// Called through the module so tests can swap the model out.
const tutorModel = require('./tutorModel');
const { TUTOR_PROMPT } = require('./prompt_tutor');
const SupportedLanguages = require('../supported_languages');

const languageName = (code) => {
    const name = SupportedLanguages[code];
    return name ? name.replace(/\b\w/g, (c) => c.toUpperCase()) : 'this language';
};

// System prompt, the last 10 turns of the chat, then the new question.
const tutorMessages = (userMessage, targetLanguage, responseLanguage, context, conversationHistory = [], options = {}) => {
    const messages = [
        { role: 'system', content: TUTOR_PROMPT(targetLanguage, responseLanguage, context, options) }
    ];
    for (const msg of (conversationHistory || []).slice(-10)) {
        if (msg.role === 'user' || msg.role === 'assistant') {
            messages.push({ role: msg.role, content: msg.content });
        }
    }
    messages.push({ role: 'user', content: userMessage });
    return messages;
};

const fallbackResponse = (targetLanguage) => `## I'm here to help!

I apologize, but I'm experiencing some technical difficulties right now. However, I'm still here to help you learn ${languageName(targetLanguage)}!

Could you please try rephrasing your question? I'm ready to help with:

- **Grammar explanations** - Ask about sentence structures, particles, verb forms
- **Vocabulary help** - Word meanings, usage, and examples
- **Cultural context** - When and how to use certain expressions
- **Pronunciation guidance** - How to say words correctly

<example>
Just ask something like: ${targetLanguage === 'ko' ? '"How do I use the particle 이/가?"' : '"How is this word used here?"'} or "What does [word] mean?"
</example>

What would you like to learn about today?`;

/**
 * Stream a tutor reply. The model comes from TUTOR_MODEL (see ./tutorModel).
 * @param {string} userMessage - The user's question or message
 * @param {string} targetLanguage - Language being learned (ko, ja, zh, etc.)
 * @param {string} responseLanguage - Language for the response (en, etc.)
 * @param {Object} context - Optional linked sentence ({ sentenceId, sentence })
 * @param {Array} conversationHistory - Previous messages for context (optional)
 * @param {Function} onChunk - Called with each new piece of the reply
 * @param {Function} onComplete - Called with the whole reply
 * @param {Function} onError - Called on failure. Without it, a canned reply is
 *   sent through onChunk/onComplete instead.
 * @param {Object} options - { parts, skip }, see TUTOR_PROMPT
 * @returns {Promise<string|null>} - The reply in Markdown (null after onError)
 */
const generateTutorResponseStream = async (
    userMessage,
    targetLanguage = 'ko',
    responseLanguage = 'en',
    context = null,
    conversationHistory = [],
    onChunk = null,
    onComplete = null,
    onError = null,
    options = {}
) => {
    try {
        const messages = tutorMessages(userMessage, targetLanguage, responseLanguage, context, conversationHistory, options);
        const response = (await tutorModel.streamTutorModel(messages, onChunk)).trim();
        if (!response) throw new Error('Tutor model returned an empty reply');
        if (onComplete) await onComplete(response);
        return response;
    } catch (error) {
        // The caller ends the stream with an error; don't also send it a
        // canned reply after that.
        if (onError) {
            onError(error);
            return null;
        }
        console.error('Tutor reply failed:', error?.message || error);
        const fallback = fallbackResponse(targetLanguage);
        if (onChunk) onChunk(fallback);
        if (onComplete) await onComplete(fallback);
        return fallback;
    }
};

module.exports = {
    generateTutorResponseStream,
    tutorMessages,
};
