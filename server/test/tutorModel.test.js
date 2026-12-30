const test = require('node:test');
const assert = require('node:assert');

const tutorModel = require('../llm/tutorModel');
const { tutorModelConfig, openaiRequest, geminiRequest, DEFAULT_MODEL } = tutorModel;
const { generateTutorResponseStream, tutorMessages } = require('../llm/tutorResponseStream');
const { generateTutorResponse } = require('../llm/tutorResponse');
const { parseFlags } = require('../lib/flags');

const fs = require('fs');
const path = require('path');

test('tutorModelConfig: defaults to gpt-6.2-sol at low effort', () => {
    assert.deepStrictEqual(tutorModelConfig({}), { model: DEFAULT_MODEL, provider: 'openai', reasoning: 'low' });
    assert.strictEqual(DEFAULT_MODEL, 'gpt-6.2-sol');
});

test('tutorModelConfig: picks the provider from the model name', () => {
    assert.deepStrictEqual(tutorModelConfig({ TUTOR_MODEL: 'gemini-4-hydrogen', TUTOR_REASONING: 'low' }),
        { model: 'gemini-4-hydrogen', provider: 'gemini', reasoning: 'low' });
    assert.strictEqual(tutorModelConfig({ TUTOR_MODEL: 'gpt-6.1-terra' }).provider, 'openai');
});

test('tutorModelConfig: "default", empty and gpt-4.x send no reasoning setting', () => {
    assert.strictEqual(tutorModelConfig({ TUTOR_REASONING: 'default' }).reasoning, null);
    assert.strictEqual(tutorModelConfig({ TUTOR_REASONING: '' }).reasoning, null);
    assert.strictEqual(tutorModelConfig({ TUTOR_MODEL: 'gpt-4.1', TUTOR_REASONING: 'low' }).reasoning, null);
    assert.strictEqual(tutorModelConfig({ TUTOR_REASONING: ' Medium ' }).reasoning, 'medium');
});

test('both flag files set the tutor model', () => {
    for (const target of ['production', 'staging']) {
        const flags = parseFlags(fs.readFileSync(path.join(__dirname, '..', 'config', `flags.${target}.env`), 'utf8'));
        assert.ok(flags.TUTOR_MODEL, `${target} has TUTOR_MODEL`);
        assert.ok('TUTOR_REASONING' in flags, `${target} has TUTOR_REASONING`);
    }
});

test('openaiRequest streams and adds reasoning_effort only when set', () => {
    const messages = [{ role: 'user', content: 'hi' }];
    assert.deepStrictEqual(openaiRequest({ model: 'gpt-6.2-sol', reasoning: 'low' }, messages),
        { model: 'gpt-6.2-sol', messages, stream: true, stream_options: { include_usage: true }, reasoning_effort: 'low' });
    assert.deepStrictEqual(openaiRequest({ model: 'gpt-4.1', reasoning: null }, messages),
        { model: 'gpt-4.1', messages, stream: true, stream_options: { include_usage: true } });
});

test('geminiRequest: system prompt apart, assistant turns become model, starts with the learner', () => {
    const { systemInstruction, request } = geminiRequest({ model: 'gemini-4-hydrogen', reasoning: 'low' }, [
        { role: 'system', content: 'You are a tutor.' },
        { role: 'assistant', content: 'leftover reply from a cut history' },
        { role: 'user', content: 'What is 은/는?' },
        { role: 'assistant', content: 'A topic marker.' },
        { role: 'user', content: 'And 이/가?' },
        { role: 'user', content: 'Also 을/를?' },
    ]);
    assert.strictEqual(systemInstruction, 'You are a tutor.');
    assert.deepStrictEqual(request.contents.map((c) => c.role), ['user', 'model', 'user']);
    assert.strictEqual(request.contents[2].parts[0].text, 'And 이/가?\n\nAlso 을/를?');
    assert.deepStrictEqual(request.generationConfig, { thinkingConfig: { thinkingLevel: 'low' } });
    assert.deepStrictEqual(geminiRequest({ reasoning: null }, [{ role: 'user', content: 'x' }]).request.generationConfig, {});
});

test('tutorMessages: system prompt, last 10 turns, then the question', () => {
    const history = Array.from({ length: 14 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: `m${i}` }));
    history.push({ role: 'system', content: 'ignored' });
    const messages = tutorMessages('new question', 'ja', 'en', null, history);
    assert.strictEqual(messages[0].role, 'system');
    assert.match(messages[0].content, /expert Japanese language tutor/);
    assert.deepStrictEqual(messages.slice(1, -1).map((m) => m.content), ['m5', 'm6', 'm7', 'm8', 'm9', 'm10', 'm11', 'm12', 'm13']);
    assert.deepStrictEqual(messages[messages.length - 1], { role: 'user', content: 'new question' });
});

const withModel = async (fake, fn) => {
    const real = tutorModel.streamTutorModel;
    tutorModel.streamTutorModel = fake;
    try { return await fn(); } finally { tutorModel.streamTutorModel = real; }
};

test('generateTutorResponseStream passes chunks through and completes with the whole reply', async () => {
    const chunks = [];
    let completed = null;
    let sent = null;
    const reply = await withModel(async (messages, onChunk) => {
        sent = messages;
        onChunk('**어머님** is ');
        onChunk('the safer choice.\n');
        return '**어머님** is the safer choice.\n';
    }, () => generateTutorResponseStream('Can I call her 미숙 씨?', 'ko', 'en', null, [],
        (c) => chunks.push(c), async (full) => { completed = full; }, null));
    assert.deepStrictEqual(chunks, ['**어머님** is ', 'the safer choice.\n']);
    // No made-up "Language Learning Help" heading on replies that open with text.
    assert.strictEqual(reply, '**어머님** is the safer choice.');
    assert.strictEqual(completed, reply);
    assert.strictEqual(sent[sent.length - 1].content, 'Can I call her 미숙 씨?');
});

test('generateTutorResponseStream: errors go to onError when given, else a canned reply', async () => {
    let failed = null;
    const boom = async () => { throw new Error('429 out of credit'); };
    const out = await withModel(boom, () => generateTutorResponseStream('q', 'ko', 'en', null, [], null, null, (e) => { failed = e; }));
    assert.strictEqual(out, null);
    assert.match(failed.message, /out of credit/);

    const canned = await withModel(boom, () => generateTutorResponse('q', 'ja'));
    assert.match(canned, /I'm here to help/);
    assert.match(canned, /Japanese/);

    const empty = await withModel(async () => '  ', () => generateTutorResponse('q', 'ko'));
    assert.match(empty, /I'm here to help/);
});

test('generateTutorResponseStream: a failure while saving the reply reaches onError', async () => {
    let failed = null;
    await withModel(async () => 'fine', () => generateTutorResponseStream('q', 'ko', 'en', null, [], null,
        async () => { throw new Error('db down'); }, (e) => { failed = e; }));
    assert.match(failed.message, /db down/);
});
