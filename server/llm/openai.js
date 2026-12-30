const OpenAI = require("openai");
const { recordAiUsage } = require('../lib/aiUsage');

const MODEL = "gpt-4.1";
const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
});

const prompt_openai = async (text, { feature = 'other' } = {}) => {
    const response = await openai.chat.completions.create({
        model: MODEL,
        messages: [
            {role: "user", content: text}
        ]
    });
    recordAiUsage(feature, MODEL, response.usage);

    return response.choices[0].message.content;
}

module.exports = {openai, prompt_openai};
