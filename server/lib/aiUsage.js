// What the site spends on AI: every text model call adds its tokens and
// estimated cost to one row per hour, feature and model (collection
// ai_usage_hours). No user, sentence or answer is stored. The admin Money tab
// and the metrics snapshot read it (controllers/admin/aiCosts.js).
//
// Each server counts into its own database, so staging and test runs never
// show up in the live site's numbers.
const { priceFor } = require('./aiPrices');

const count = (value) => (Number.isFinite(value) && value > 0 ? value : 0);

// One shape for the usage objects of Gemini, OpenAI Chat and OpenAI Responses.
// `input` includes the tokens read from or written to the provider's cache.
const tokensFrom = (usage) => {
    if (!usage || typeof usage !== 'object') return null;
    if ('promptTokenCount' in usage || 'candidatesTokenCount' in usage) {
        return {
            input: count(usage.promptTokenCount),
            cached: count(usage.cachedContentTokenCount),
            written: 0,
            output: count(usage.candidatesTokenCount) + count(usage.thoughtsTokenCount),
        };
    }
    const details = usage.prompt_tokens_details || usage.input_tokens_details || {};
    const tokens = {
        input: count(usage.prompt_tokens ?? usage.input_tokens),
        cached: count(details.cached_tokens),
        written: count(details.cache_write_tokens),
        output: count(usage.completion_tokens ?? usage.output_tokens),
    };
    return tokens.input || tokens.output ? tokens : null;
};

// Dollars, or null for a model whose price isn't listed.
const costOf = (model, tokens, at = new Date()) => {
    const price = priceFor(model, at);
    if (!price) return null;
    const plain = Math.max(0, tokens.input - tokens.cached - tokens.written);
    return (plain * price.input
        + tokens.cached * price.cached
        + tokens.written * (price.written ?? price.input)
        + tokens.output * price.output) / 1e6;
};

const hourOf = (at) => new Date(Math.floor(new Date(at).getTime() / 3600000) * 3600000);

// Never throws and is never awaited by callers: a lost count must not cost a
// learner their answer.
const recordAiUsage = async (feature, model, usage, { db, at = new Date() } = {}) => {
    try {
        const tokens = tokensFrom(usage);
        if (!tokens) return false;
        // Required here so the model modules load without a database (tests).
        const database = db || require('../database').getDb();
        if (!database) return false;
        const hour = hourOf(at);
        const cost = costOf(model, tokens, at);
        await database.collection('ai_usage_hours').updateOne(
            { _id: `${hour.toISOString().slice(0, 13)}|${feature}|${model}` },
            {
                $setOnInsert: { hour, feature, model },
                $inc: { calls: 1, ...tokens, costUsd: cost ?? 0, unpriced: cost === null ? 1 : 0 },
            },
            { upsert: true },
        );
        return true;
    } catch (error) {
        console.error('AI usage count failed:', error?.message || error);
        return false;
    }
};

module.exports = { recordAiUsage, tokensFrom, costOf, hourOf };
