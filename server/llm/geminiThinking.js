require('dotenv').config();
const { GoogleGenerativeAI } = require("@google/generative-ai");
const { recordAiUsage } = require('../lib/aiUsage');

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const MODEL = "gemini-3.1-flash-lite";
const gemini = genAI.getGenerativeModel({
    model: MODEL,
    generationConfig: {
        responseMimeType: "application/json",
    },
});

const prompt_geminiThinking = async (text, { feature = 'other' } = {}) => {
    const result = await gemini.generateContent(text);
    recordAiUsage(feature, MODEL, result.response.usageMetadata);
    return result.response.text();
}


module.exports = {gemini, prompt_geminiThinking}
