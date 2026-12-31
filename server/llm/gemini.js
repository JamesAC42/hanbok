require('dotenv').config();
const { GoogleGenerativeAI } = require("@google/generative-ai");
const { getAnalysisSchema, restoreMaps, hasRepetitionLoop } = require('./analysisSchema');
const { recordAiUsage } = require('../lib/aiUsage');

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const TEXT_MODEL = "gemini-flash-lite-latest";
const gemini = genAI.getGenerativeModel({
    model: TEXT_MODEL,
    generationConfig: {
        // Force JSON candidates so sentence analysis does not return
        // markdown / unquoted strings that fail JSON.parse.
        responseMimeType: "application/json",
    },
});

const prompt_gemini = async (text, { feature = 'other' } = {}) => {
    const result = await gemini.generateContent(text);
    recordAiUsage(feature, TEXT_MODEL, result.response.usageMetadata);
    return result.response.text();
}

// Sentence analysis: a pinned model and a response schema built from the
// prompt's own JSON template (see the "Model test results" section of the LLM
// pipeline review). gemini-3.8-flash scored higher in that comparison but in
// production it generates at ~100-130 tokens/s, so a long sentence takes 30-60 s
// and the analysis page times out. Flash-Lite with the schema is ~3x faster.
// Production sets GEMINI_ANALYSIS_MODEL in config/flags.*.env (Gemini 4 Helium
// from 2026-12-22: more accurate, about 8 s typical); this default is the fallback.
const ANALYSIS_MODEL = process.env.GEMINI_ANALYSIS_MODEL || "gemini-3.5-flash-lite";
// Flash-Lite runs without thinking by default; 3.8 Flash was tested at "low".
const ANALYSIS_THINKING = process.env.GEMINI_ANALYSIS_THINKING
    || (ANALYSIS_MODEL.includes("lite") ? "default" : "low");
const ANALYSIS_TIMEOUT_MS = 40000;
// The longest normal analyses use ~5,000 output tokens; anything past this is
// a runaway generation.
const ANALYSIS_MAX_OUTPUT_TOKENS = 8192;

// Lyric pages (jobs/lyricAnalysisProcessor) analyze up to ~30 lines per song
// and auto-publish several songs a day, so they keep the cheaper model unless
// GEMINI_LYRIC_ANALYSIS_MODEL says otherwise.
const LYRIC_ANALYSIS_MODEL = process.env.GEMINI_LYRIC_ANALYSIS_MODEL || "gemini-3.5-flash-lite";
const LYRIC_ANALYSIS_THINKING = process.env.GEMINI_LYRIC_ANALYSIS_THINKING
    || (LYRIC_ANALYSIS_MODEL.includes("lite") ? "default" : "low");

const analysisModel = genAI.getGenerativeModel({ model: ANALYSIS_MODEL });
const lyricAnalysisModel = genAI.getGenerativeModel({ model: LYRIC_ANALYSIS_MODEL });

// From 2027-01-12 Google charges Gemini 4 requests over 4,096 tokens 25% more
// input for saving them to its cache. Ours are about 6,060 tokens but share only
// the first ~3,000, too few to ever be read back (0 of the first 83 live
// breakdowns were), so saving them is switched off.
const cacheSettings = (model) => (/^gemini-(4|helium)/.test(model) ? { cacheControl: { mode: 'off' } } : {});

const buildAnalysisRequest = (text, thinking = ANALYSIS_THINKING) => {
    const schemaInfo = getAnalysisSchema(text);
    const generationConfig = {
        responseMimeType: "application/json",
        maxOutputTokens: ANALYSIS_MAX_OUTPUT_TOKENS
    };
    if (schemaInfo) {
        generationConfig.responseJsonSchema = schemaInfo.schema;
    }
    if (thinking && thinking !== "default") {
        generationConfig.thinkingConfig = { thinkingLevel: thinking };
    }
    return {
        request: {
            contents: [{ role: "user", parts: [{ text }] }],
            generationConfig
        },
        mapPaths: schemaInfo ? schemaInfo.mapPaths : []
    };
};

// onText (optional) gets the raw text generated so far, chunk by chunk, so
// the analysis can be shown while it is still being written.
const generateAnalysisText = async (request, onText, model = analysisModel, note = () => {}) => {
    if (!onText) {
        const result = await model.generateContent(request, { timeout: ANALYSIS_TIMEOUT_MS });
        note(result.response.usageMetadata);
        return result.response.text();
    }
    const result = await model.generateContentStream(request, { timeout: ANALYSIS_TIMEOUT_MS });
    let raw = '';
    // Every chunk carries the running token count, so a stream that breaks
    // off halfway is still counted.
    let usage = null;
    try {
        for await (const chunk of result.stream) {
            usage = chunk.usageMetadata || usage;
            let piece = '';
            try { piece = chunk.text(); } catch { piece = ''; }
            if (!piece) continue;
            raw += piece;
            try { onText(raw); } catch (error) { console.error('Analysis preview failed:', error.message); }
        }
    } finally {
        note(usage);
    }
    return raw;
};

const prompt_gemini_analysis = async (text, { onText, lyric = false, feature = 'breakdown' } = {}) => {
    const model = lyric ? LYRIC_ANALYSIS_MODEL : ANALYSIS_MODEL;
    const { request, mapPaths } = buildAnalysisRequest(text, lyric ? LYRIC_ANALYSIS_THINKING : ANALYSIS_THINKING);
    const raw = await generateAnalysisText({ ...request, ...cacheSettings(model) }, onText, lyric ? lyricAnalysisModel : analysisModel,
        (usage) => recordAiUsage(feature, model, usage));

    let parsed;
    try {
        parsed = JSON.parse(raw);
    } catch (error) {
        // Let generateResponse's parser and retry loop handle bad output.
        return raw;
    }
    if (hasRepetitionLoop(parsed)) {
        throw new Error('Model output repeated itself; retrying');
    }
    return mapPaths.length === 0 ? raw : JSON.stringify(restoreMaps(parsed, mapPaths));
}

const prompt_gemini_lyric_analysis = (text) => prompt_gemini_analysis(text, { lyric: true, feature: 'lyrics' });

module.exports = {gemini, prompt_gemini, prompt_gemini_analysis, prompt_gemini_lyric_analysis, buildAnalysisRequest, cacheSettings, ANALYSIS_MODEL, LYRIC_ANALYSIS_MODEL, ANALYSIS_TIMEOUT_MS}
