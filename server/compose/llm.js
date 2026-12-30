// Structured JSON calls for composition practice. The primary model is an
// OpenAI reasoning model (strict JSON schema); if it fails or times out the
// same schema goes to Gemini, so a grade almost always comes back.
const { recordAiUsage } = require('../lib/aiUsage');

const GRADE_MODEL = process.env.COMPOSE_GRADE_MODEL || 'gpt-5.5';
const GRADE_EFFORT = process.env.COMPOSE_GRADE_EFFORT || 'low';
const FALLBACK_MODEL = process.env.COMPOSE_FALLBACK_MODEL || 'gemini-3.8-flash';
// 3.5 Flash streams the first sentence in ~1.5 s; 3.8 Flash took ~9 s to start.
const PROMPT_MODEL = process.env.COMPOSE_PROMPT_MODEL || 'gemini-3.5-flash';

const withTimeout = (ms) => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms);
    return { signal: ctrl.signal, done: () => clearTimeout(timer) };
};

const callOpenAI = async ({ model, effort, system, user, schema, name, feature = 'other', timeoutMs = 30000 }) => {
    const t = withTimeout(timeoutMs);
    try {
        const r = await fetch('https://api.openai.com/v1/responses', {
            method: 'POST',
            signal: t.signal,
            headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model,
                ...(effort ? { reasoning: { effort } } : {}),
                instructions: system,
                input: user,
                store: false,
                text: { format: { type: 'json_schema', name, strict: true, schema } },
            }),
        });
        const out = await r.json();
        if (!r.ok) throw new Error(out?.error?.message || `OpenAI HTTP ${r.status}`);
        recordAiUsage(feature, model, out.usage);
        const msg = (out.output || []).find((o) => o.type === 'message');
        const text = msg?.content?.find((c) => c.type === 'output_text')?.text;
        if (!text) throw new Error('OpenAI returned no text');
        return JSON.parse(text);
    } finally {
        t.done();
    }
};

// Gemini's schema dialect has no additionalProperties/anyOf-null quirks we
// rely on, so strip additionalProperties before sending.
const toGeminiSchema = (s) => {
    if (Array.isArray(s)) return s.map(toGeminiSchema);
    if (!s || typeof s !== 'object') return s;
    const out = {};
    for (const [k, v] of Object.entries(s)) {
        if (k === 'additionalProperties') continue;
        out[k] = toGeminiSchema(v);
    }
    return out;
};

const callGemini = async ({ model, system, user, schema, feature = 'other', thinking = 'low', timeoutMs = 30000 }) => {
    const t = withTimeout(timeoutMs);
    try {
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
            method: 'POST',
            signal: t.signal,
            headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                systemInstruction: { parts: [{ text: system }] },
                contents: [{ role: 'user', parts: [{ text: user }] }],
                generationConfig: {
                    responseMimeType: 'application/json',
                    responseJsonSchema: toGeminiSchema(schema),
                    ...(thinking ? { thinkingConfig: { thinkingLevel: thinking } } : {}),
                },
            }),
        });
        const out = await r.json();
        if (!r.ok) throw new Error(out?.error?.message || `Gemini HTTP ${r.status}`);
        recordAiUsage(feature, model, out.usageMetadata);
        const text = (out.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
        if (!text) throw new Error('Gemini returned no text');
        return JSON.parse(text);
    } finally {
        t.done();
    }
};


// Same as callGemini, streamed: onText gets the raw JSON written so far after
// each chunk, so callers can hand out finished pieces before the end.
const streamGemini = async ({ model, system, user, schema, feature = 'other', thinking = 'low', timeoutMs = 45000, onText }) => {
    const t = withTimeout(timeoutMs);
    let usage = null;
    try {
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`, {
            method: 'POST',
            signal: t.signal,
            headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                systemInstruction: { parts: [{ text: system }] },
                contents: [{ role: 'user', parts: [{ text: user }] }],
                generationConfig: {
                    responseMimeType: 'application/json',
                    responseJsonSchema: toGeminiSchema(schema),
                    ...(thinking ? { thinkingConfig: { thinkingLevel: thinking } } : {}),
                },
            }),
        });
        if (!r.ok || !r.body) {
            const out = await r.json().catch(() => ({}));
            throw new Error(out?.error?.message || `Gemini HTTP ${r.status}`);
        }
        const decoder = new TextDecoder();
        let buffer = '';
        let raw = '';
        for await (const chunk of r.body) {
            buffer += decoder.decode(chunk, { stream: true });
            let nl;
            while ((nl = buffer.indexOf('\n')) >= 0) {
                const line = buffer.slice(0, nl).trim();
                buffer = buffer.slice(nl + 1);
                if (!line.startsWith('data:')) continue;
                let ev;
                try { ev = JSON.parse(line.slice(5)); } catch { continue; }
                usage = ev.usageMetadata || usage;
                const piece = (ev.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join('');
                if (!piece) continue;
                raw += piece;
                if (onText) onText(raw);
            }
        }
        if (!raw) throw new Error('Gemini returned no text');
        return JSON.parse(raw);
    } finally {
        recordAiUsage(feature, model, usage);
        t.done();
    }
};

// Grade with the reasoning model, fall back to Gemini. Returns { data, model }.
const gradeCall = async (args) => {
    try {
        const data = await callOpenAI({ ...args, model: GRADE_MODEL, effort: GRADE_EFFORT, timeoutMs: 35000 });
        return { data, model: GRADE_MODEL };
    } catch (e) {
        console.error('compose: grader failed, falling back', e.message);
        const data = await callGemini({ ...args, model: FALLBACK_MODEL, timeoutMs: 35000 });
        return { data, model: FALLBACK_MODEL };
    }
};

// Prompt sets: Gemini first (fast, cheap), then the OpenAI model.
const promptCall = async (args) => {
    try {
        const data = await callGemini({ ...args, model: PROMPT_MODEL, timeoutMs: 40000 });
        return { data, model: PROMPT_MODEL };
    } catch (e) {
        console.error('compose: prompt model failed, falling back', e.message);
        const data = await callOpenAI({ ...args, model: GRADE_MODEL, effort: 'low', timeoutMs: 45000 });
        return { data, model: GRADE_MODEL };
    }
};

module.exports = { gradeCall, promptCall, streamGemini, callOpenAI, callGemini, toGeminiSchema, GRADE_MODEL, FALLBACK_MODEL, PROMPT_MODEL };
