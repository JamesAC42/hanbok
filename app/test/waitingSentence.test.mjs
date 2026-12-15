import test from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
};
const { saveWaitingSentence, readWaitingSentence, clearWaitingSentenceIf, waitingSentenceHref } = await import('../src/lib/waitingSentence.js');

test('waiting sentence: tied to the account, kept until its breakdown succeeds', () => {
    store.clear();
    saveWaitingSentence('  今日は何するの？ ', 'ja', 7);
    assert.equal(readWaitingSentence(8), null, 'another account on the same browser sees nothing');
    assert.equal(readWaitingSentence(null), null);
    const saved = readWaitingSentence(7);
    assert.equal(saved.text, '今日は何するの？');
    assert.equal(saved.language, 'ja');

    clearWaitingSentenceIf('something else');
    assert.ok(readWaitingSentence(7), 'a different sentence does not clear it');
    clearWaitingSentenceIf('今日は何するの？');
    assert.equal(readWaitingSentence(7), null);
});

test('waiting sentence: expires after a day, link carries language and text', () => {
    store.clear();
    saveWaitingSentence('오늘 뭐 해?', 'ko', 7);
    const old = JSON.parse(store.get('hanbok_waiting_sentence'));
    store.set('hanbok_waiting_sentence', JSON.stringify({ ...old, at: Date.now() - 25 * 60 * 60 * 1000 }));
    assert.equal(readWaitingSentence(7), null);
    assert.equal(waitingSentenceHref({ text: '今日は？', language: 'ja' }), `/analyze?lang=ja&text=${encodeURIComponent('今日は？').replace(/%20/g, '+')}`);
});
