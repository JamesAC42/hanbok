const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

// The controllers ask for the database before anything else; a refused message must never use it.
const dbPath = require.resolve('../database');
const untouched = { collection: () => { throw new Error('the database was used'); } };
require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: { getDb: () => untouched } };

const { MAX_MESSAGE, messageProblem } = require('../lib/tutorLimits');
const { createConversation, addMessage, addMessageStream } = require('../controllers/conversations/conversations');

const call = async (handler, body) => {
    const res = { code: 200, streamed: false, status(c) { this.code = c; return this; }, json(d) { this.body = d; return this; }, setHeader() {}, flushHeaders() { this.streamed = true; }, write() { this.streamed = true; }, end() {} };
    await handler({ body, params: { conversationId: '1' }, session: { user: { userId: 1 } } }, res);
    return res;
};

test('a message at the limit is fine, one character more is not', () => {
    assert.strictEqual(messageProblem('가'.repeat(MAX_MESSAGE)), null);
    assert.match(messageProblem('가'.repeat(MAX_MESSAGE + 1)), /4,001 characters.*up to 4,000/);
});

test('empty messages and anything that is not text are refused', () => {
    for (const bad of ['', '   ', undefined, null, 5, ['a'], { length: 1 }]) assert.ok(messageProblem(bad));
});

test('every way into a chat refuses a message that is too long, before saving it or asking the model', async () => {
    const long = 'a'.repeat(MAX_MESSAGE + 1);
    for (const [handler, body] of [[createConversation, { initialMessage: long }], [addMessage, { role: 'user', content: long }], [addMessage, { role: 'assistant', content: long }], [addMessageStream, { role: 'user', content: long }]]) {
        const res = await call(handler, body);
        assert.strictEqual(res.code, 400, handler.name);
        assert.match(res.body.message, /Send a shorter part/);
        assert.strictEqual(res.streamed, false);
    }
});

test('the page and the server agree on the limit', () => {
    const page = fs.readFileSync(path.join(__dirname, '../../app/src/lib/tutorStream.js'), 'utf8');
    assert.strictEqual(Number(page.match(/MAX_MESSAGE = (\d+)/)[1]), MAX_MESSAGE);
});
