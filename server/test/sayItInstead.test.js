// English or romanized input in the analyzer becomes a breakdown of the Korean.
process.env.MONGODB_DB = process.env.MONGODB_DB || 'test';
const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { typedInLatin, alreadyWrittenIn } = require('../utils/typedScript');

const stub = (relPath, exports) => {
    const file = require.resolve(path.join(__dirname, '..', relPath));
    require.cache[file] = { id: file, filename: file, loaded: true, exports };
};

let prompts, answers, rows, records;
stub('llm/gemini.js', { ANALYSIS_TIMEOUT_MS: 1000 });
stub('llm/generateResponse.js', async (prompt, provider) => {
    prompts.push({ prompt, provider });
    return provider === 'geminiAnalysis' ? { isValid: true, analysis: { sentence: { original: 'x' } } } : answers.shift();
});
stub('llm/analyzeImage.js', { extractTextFromImage: async () => ({ success: false }) });
stub('database.js', { getDb: () => ({ collection: (name) => ({
    find: () => ({ limit: () => ({ toArray: async () => [] }) }),
    findOne: async () => (name === 'rate_limits' ? records[0] || null : null),
    findOneAndUpdate: async () => ({ seq: 1 }),
    insertOne: async (doc) => { (name === 'rate_limits' ? records : rows).push(doc); },
    updateOne: async (filter, update) => {
        if (name === 'rate_limits' && records[0]) {
            for (const [k, n] of Object.entries(update.$inc || {})) records[0][k] = (records[0][k] || 0) + n;
        }
        return { modifiedCount: 1 };
    },
}) }) });
const submitSentence = require('../controllers/auth/submitSentence');

const submit = async (body) => {
    let sent;
    const res = { json: (b) => { sent = b; return res; }, status: () => res, set: () => res };
    await submitSentence({ body: { originalLanguage: 'ko', translationLanguage: 'en', ...body }, session: {}, headers: {}, socket: { remoteAddress: '1.2.3.4' } }, res);
    return sent;
};
beforeEach(() => { prompts = []; answers = []; rows = []; records = []; });

test('English is put into Korean and broken down', async () => {
    answers = [{ isValid: true, translation: '보고 싶어요' }];
    const sent = await submit({ text: 'I miss you', autoSayIt: true });
    assert.equal(sent.message.isValid, true);
    assert.equal(sent.originalText, 'I miss you');
    assert.equal(rows[0].text, '보고 싶어요');
    assert.ok(prompts[1].prompt.endsWith('보고 싶어요'));
    assert.equal(records[0].weekSentences, 1); // counts once, like any breakdown
});

test('Korean, and browsers that do not ask for it, go straight to the analyzer', async () => {
    await submit({ text: '보고 싶어요', autoSayIt: true });
    records = [];
    await submit({ text: 'I miss you' });
    assert.deepEqual(prompts.map((p) => p.provider), ['geminiAnalysis', 'geminiAnalysis']);
});

test('nonsense gets one plain error and uses nothing up', async () => {
    answers = [{ isValid: false, error: { type: 'nonsensical', message: 'home-row keys' } }];
    const sent = await submit({ text: 'asdfgh', autoSayIt: true });
    assert.deepEqual(sent.message, { isValid: false, error: { type: 'cannot_say' } });
    assert.equal(records[0].weekSentences, 0);
    assert.equal(rows.length, 0);
});

test('a used-up free try still stops at the sign-up wall, before any translation', async () => {
    const getPreviousSunday = require('../utils/getPreviousSunday');
    records = [{ identifier: '1.2.3.4', identifierType: 'ipAddress', weekSentences: 99, totalSentences: 99, weekStartDate: getPreviousSunday() }];
    const sent = await submit({ text: 'I miss you', autoSayIt: true });
    assert.equal(sent.message.error.type, 'signup_required');
    assert.equal(prompts.length, 0);
});

test('"How do I say" text that is already Korean is broken down as it is', async () => {
    const sent = await submit({ text: '저는 학생이에요', translate: true });
    assert.equal(sent.message.isValid, true);
    assert.equal(sent.wasTranslated, undefined);
    assert.equal(rows[0].text, '저는 학생이에요');
    assert.deepEqual(prompts.map((p) => p.provider), ['geminiAnalysis']);
});

test('a photo added on the Translate tab is read as a photo, never sent to the translator', async () => {
    const sent = await submit({ text: `data:image/jpeg;base64,${'A'.repeat(5000)}`, translate: true });
    assert.equal(sent.message.error.message, 'Please log in to submit a sentence.');
    assert.equal(prompts.length, 0);
});

test('text over 200 characters is refused before the translator is paid to read it', async () => {
    for (const text of ['I miss you. '.repeat(20), ['I miss you', 'x'.repeat(9999)]]) {
        const sent = await submit({ text, translate: true });
        assert.equal(sent.message.error.type, 'validation');
    }
    assert.equal(prompts.length, 0);
});

test('a model failure never shows its raw error text', async () => {
    answers = [{ isValid: false, error: { type: 'processing_error', message: 'Error processing translation: [GoogleGenerativeAI Error]' } }];
    const sent = await submit({ text: 'I miss you', translate: true });
    assert.equal(sent.message.error.message, 'Failed to translate the text');
});

test('which letters count', () => {
    assert.equal(typedInLatin('saranghae', 'ko'), true);
    assert.equal(typedInLatin('Où est la gare ?', 'ja'), true);
    assert.equal(typedInLatin('BTS 진짜 최고야', 'ko'), false);
    assert.equal(typedInLatin('123 !!', 'ko'), false);
    assert.equal(typedInLatin('xin chào', 'vi'), false);
    assert.equal(alreadyWrittenIn('東京に行きます', 'ja', 'en'), true);
    assert.equal(alreadyWrittenIn('学生', 'zh', 'ja'), false); // could be either
    assert.equal(alreadyWrittenIn('I love 떡볶이', 'ko', 'en'), false);
});
