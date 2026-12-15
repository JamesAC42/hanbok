const { generateTutorResponseStream } = require('./tutorResponseStream');

/**
 * A whole tutor reply at once (for the first message of a new chat, which is
 * answered before the page shows it). Same model and prompt as the streamed
 * replies; on failure it returns the canned "I'm here to help" reply.
 * @param {string} userMessage - The user's question or message
 * @param {string} targetLanguage - Language being learned (ko, ja, zh, etc.)
 * @param {string} responseLanguage - Language for the response (en, etc.)
 * @param {Object} context - Optional linked sentence ({ sentenceId, sentence })
 * @param {Array} conversationHistory - Previous messages for context (optional)
 * @returns {Promise<string>} - Generated response in markdown format
 */
const generateTutorResponse = (
    userMessage,
    targetLanguage = 'ko',
    responseLanguage = 'en',
    context = null,
    conversationHistory = []
) => generateTutorResponseStream(userMessage, targetLanguage, responseLanguage, context, conversationHistory);

module.exports = {
    generateTutorResponse
};
