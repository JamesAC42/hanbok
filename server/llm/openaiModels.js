// The OpenAI models behind the small text and photo jobs. gpt-4.1 did all of
// these until OpenAI switched it off on 2027-01-14.
//
// FAST_MODEL: Speak captions and coach (once per spoken line) and Japanese
// readings.
// CAREFUL_MODEL: text in photos and the recap after a Speak call. In side by
// side checks gpt-6-luna added a mark to a manga line, and used the learner's
// own mistake as a grammar example; gpt-6.1-terra did neither.
const FAST_MODEL = process.env.OPENAI_FAST_MODEL || 'gpt-6-luna';
const CAREFUL_MODEL = process.env.OPENAI_CAREFUL_MODEL || 'gpt-6.1-terra';

// GPT-6 models think by default, which these jobs don't need and which makes
// captions late. They take a temperature only with thinking off, and call the
// output limit max_completion_tokens. gpt-4 models know neither setting.
const quickSettings = (model, { temperature, maxTokens } = {}) => {
    const old = /^gpt-4/i.test(model);
    return {
        ...(old ? {} : { reasoning_effort: 'none' }),
        ...(temperature === undefined ? {} : { temperature }),
        ...(maxTokens === undefined ? {} : { [old ? 'max_tokens' : 'max_completion_tokens']: maxTokens }),
    };
};

module.exports = { FAST_MODEL, CAREFUL_MODEL, quickSettings };
