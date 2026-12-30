const OpenAI = require("openai");
const { recordAiUsage } = require('../lib/aiUsage');
const { FAST_MODEL, quickSettings } = require('./openaiModels');

const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
});

const prompt_openai = async (text, { feature = 'other' } = {}) => {
    const response = await openai.chat.completions.create({
        model: FAST_MODEL,
        ...quickSettings(FAST_MODEL),
        messages: [
            {role: "user", content: text}
        ]
    });
    recordAiUsage(feature, FAST_MODEL, response.usage);

    return response.choices[0].message.content;
}

module.exports = {openai, prompt_openai};
