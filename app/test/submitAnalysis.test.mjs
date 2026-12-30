import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import { submitAnalysis } from '../src/lib/submitAnalysis.js';

const realFetch = globalThis.fetch;
let sent, replies, page;
const json = (body) => ({ headers: { get: () => 'application/json' }, json: async () => body });
const cutOff = () => {
    let i = 0;
    const line = new TextEncoder().encode('{"type":"partial","analysis":{"components":[]}}\n');
    return {
        headers: { get: () => 'application/x-ndjson' },
        body: { getReader: () => ({ read: async () => { if (i++) throw new TypeError('Load failed'); return { value: line, done: false }; } }) },
    };
};
beforeEach(() => {
    sent = []; replies = [];
    globalThis.fetch = async (url, options) => {
        sent.push({ url, body: JSON.parse(options.body) });
        const next = replies.shift();
        if (next === 'hang') return new Promise((_, reject) => options.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))));
        if (next instanceof Error) throw next;
        return next;
    };
    const target = new EventTarget();
    page = target;
    globalThis.document = Object.assign(target, { visibilityState: 'visible' });
    globalThis.window = new EventTarget();
});
afterEach(() => { globalThis.fetch = realFetch; delete globalThis.document; delete globalThis.window; });
const quick = { waits: [1, 1], timeoutMs: 30 };

test('sends once when it works, with an id the server accepts', async () => {
    replies = [json({ sentenceId: 1 })];
    assert.deepStrictEqual(await submitAnalysis({ text: '안녕' }, quick), { sentenceId: 1 });
    assert.strictEqual(sent.length, 1);
    assert.strictEqual(sent[0].body.text, '안녕');
    assert.match(sent[0].body.attempt, /^[A-Za-z0-9-]{16,64}$/);
});

test('asks again with the same id after a dropped connection, a broken stream or an error page', async () => {
    const tries = [];
    const partials = [];
    replies = [cutOff(), new TypeError('Failed to fetch'), json({ sentenceId: 2 })];
    const out = await submitAnalysis({ text: '안녕' }, { ...quick, onTry: (n) => tries.push(n), onPartial: (p) => partials.push(p) });
    assert.deepStrictEqual(out, { sentenceId: 2 });
    assert.deepStrictEqual(tries, [1, 2, 3]);
    assert.strictEqual(partials.length, 1);
    assert.strictEqual(new Set(sent.map((s) => s.body.attempt)).size, 1);
});

test('gives up after three tries, and a new request gets a new id', async () => {
    replies = Array.from({ length: 3 }, () => new TypeError('Failed to fetch'));
    await assert.rejects(submitAnalysis({ text: '안녕' }, quick), /Failed to fetch/);
    assert.strictEqual(sent.length, 3);
    replies = [json({})];
    await submitAnalysis({ text: '안녕' }, quick);
    assert.notStrictEqual(sent[3].body.attempt, sent[0].body.attempt);
});

test('a slow server times out once, but a page that was hidden asks again when it is back', async () => {
    replies = ['hang'];
    await assert.rejects(submitAnalysis({ text: '안녕' }, quick), { name: 'AbortError' });
    assert.strictEqual(sent.length, 1);

    replies = ['hang', json({ sentenceId: 3 })];
    const wait = submitAnalysis({ text: '안녕' }, quick);
    page.visibilityState = 'hidden';
    page.dispatchEvent(new Event('visibilitychange'));
    await new Promise((r) => setTimeout(r, 60));
    assert.strictEqual(sent.length, 2, 'nothing is sent while the page is hidden');
    page.visibilityState = 'visible';
    page.dispatchEvent(new Event('visibilitychange'));
    assert.deepStrictEqual(await wait, { sentenceId: 3 });
    assert.strictEqual(sent.length, 3);
});
