// The model Horang (the tutor) runs on. Chosen in server/config/flags.<target>.env:
//   TUTOR_MODEL      an OpenAI model id (gpt-...) or a Gemini one (gemini-...)
//   TUTOR_REASONING  OpenAI reasoning effort (none, low, medium, high) or Gemini
//                    thinking level (low, high). "default" sends nothing.
// Read on every request, so a flag change only needs the usual restart.
//
// 2026-12-15 test (27 real tutor questions, blind-graded): gpt-6.2-sol at low
// effort had the fewest errors; gpt-4.1 got rules wrong (e.g. which person
// に marks with もらう/くれる). Same input price as gpt-4.1.
const OpenAI = require('openai');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const { recordAiUsage } = require('../lib/aiUsage');

const DEFAULT_MODEL = 'gpt-6.2-sol';
const DEFAULT_REASONING = 'low';
const TIMEOUT_MS = 90000;

const tutorModelConfig = (env = process.env) => {
    const model = String(env.TUTOR_MODEL || DEFAULT_MODEL).trim();
    const provider = /^gemini/i.test(model) ? 'gemini' : 'openai';
    let reasoning = String(env.TUTOR_REASONING ?? DEFAULT_REASONING).trim().toLowerCase();
    // gpt-4.x has no reasoning setting and rejects the parameter.
    if (!reasoning || reasoning === 'default' || /^gpt-4/i.test(model)) reasoning = null;
    return { model, provider, reasoning };
};

const openaiRequest = (config, messages) => {
    const body = { model: config.model, messages, stream: true, stream_options: { include_usage: true } };
    if (config.reasoning) body.reasoning_effort = config.reasoning;
    return body;
};

// Gemini takes the system prompt separately, calls the assistant "model", and
// wants the turns to start with the user and alternate.
const geminiRequest = (config, messages) => {
    const system = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
    const contents = [];
    for (const m of messages) {
        if (m.role !== 'user' && m.role !== 'assistant') continue;
        const role = m.role === 'user' ? 'user' : 'model';
        if (!contents.length && role !== 'user') continue;
        const last = contents[contents.length - 1];
        if (last && last.role === role) last.parts[0].text += `\n\n${m.content}`;
        else contents.push({ role, parts: [{ text: m.content }] });
    }
    const generationConfig = {};
    if (config.reasoning) generationConfig.thinkingConfig = { thinkingLevel: config.reasoning };
    return { systemInstruction: system || undefined, request: { contents, generationConfig } };
};

let openaiClient = null;
let geminiClient = null;
const clients = {
    openai: () => (openaiClient ||= new OpenAI({ apiKey: process.env.OPENAI_API_KEY })),
    gemini: () => (geminiClient ||= new GoogleGenerativeAI(process.env.GEMINI_API_KEY)),
};

const streamOpenAI = async (config, messages, onChunk) => {
    const stream = await clients.openai().chat.completions.create(
        openaiRequest(config, messages),
        { timeout: TIMEOUT_MS }
    );
    let text = '';
    for await (const chunk of stream) {
        // The last chunk has the token count and no text.
        if (chunk.usage) recordAiUsage('tutor', config.model, chunk.usage);
        const piece = chunk.choices[0]?.delta?.content || '';
        if (!piece) continue;
        text += piece;
        if (onChunk) onChunk(piece);
    }
    return text;
};

const streamGemini = async (config, messages, onChunk) => {
    const { systemInstruction, request } = geminiRequest(config, messages);
    const model = clients.gemini().getGenerativeModel({ model: config.model, systemInstruction });
    const result = await model.generateContentStream(request, { timeout: TIMEOUT_MS });
    let text = '';
    let usage = null;
    try {
        for await (const chunk of result.stream) {
            usage = chunk.usageMetadata || usage;
            let piece = '';
            try { piece = chunk.text(); } catch { piece = ''; }
            if (!piece) continue;
            text += piece;
            if (onChunk) onChunk(piece);
        }
    } finally {
        recordAiUsage('tutor', config.model, usage);
    }
    return text;
};

// messages: [{ role: 'system' | 'user' | 'assistant', content }]. Calls onChunk
// with each new piece of text and resolves with the whole reply.
const streamTutorModel = (messages, onChunk, config = tutorModelConfig()) =>
    (config.provider === 'gemini' ? streamGemini : streamOpenAI)(config, messages, onChunk);

module.exports = {
    tutorModelConfig,
    openaiRequest,
    geminiRequest,
    streamTutorModel,
    DEFAULT_MODEL,
};
