/**
 * Tier limitations for Tutor conversations:
 * Free: 5 conversations/month, 1 conversation per sentence, and 5 messages per conversation
 * Basic: 50 conversations/month, 2 conversations per sentence, and 15 messages per conversation
 * Plus: 200 conversations/month, unlimited conversations per sentence, and 50 messages per conversation
 */
const TIER_LIMITS = {
  0: { maxUserMessages: 5, maxConversationsPerSentence: 1, monthlyConversations: 5 }, // Free
  1: { maxUserMessages: 15, maxConversationsPerSentence: 2, monthlyConversations: 50 }, // Basic
  2: { maxUserMessages: 50, maxConversationsPerSentence: Infinity, monthlyConversations: 200 } // Plus
};

// The longest message a chat takes. The last 10 messages are sent to the model
// again with each question, so one huge paste would be paid for several times.
// The page says the same limit: MAX_MESSAGE in app/src/lib/tutorStream.js.
const MAX_MESSAGE = 4000;

// Why a message can't be sent, or null when it's fine.
function messageProblem(content) {
  if (typeof content !== 'string' || !content.trim()) return 'Write a question first.';
  if (content.length > MAX_MESSAGE) {
    return `That's ${content.length.toLocaleString('en-US')} characters, and Horang can read up to ${MAX_MESSAGE.toLocaleString('en-US')} at a time. Send a shorter part.`;
  }
  return null;
}

module.exports = { TIER_LIMITS, MAX_MESSAGE, messageProblem };
