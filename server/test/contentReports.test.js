const test = require('node:test');
const assert = require('node:assert');

process.env.MONGODB_DB = process.env.MONGODB_DB || 'test';

const { buildReport } = require('../controllers/contentReports');
const now = new Date('2026-12-22T20:00:00Z');

test('a report needs a known kind, a known reason and something to point at', () => {
    assert.strictEqual(buildReport({ kind: 'breakdown', reason: 'offensive' }), null);
    assert.strictEqual(buildReport({ kind: 'nope', reason: 'offensive', sentenceId: 5 }), null);
    assert.strictEqual(buildReport({ kind: 'breakdown', reason: 'spam', sentenceId: 5 }), null);
    const r = buildReport({ kind: 'breakdown', reason: 'offensive', sentenceId: '5', note: ' bad ' }, 7, now);
    assert.deepStrictEqual(r, { kind: 'breakdown', reason: 'offensive', sentenceId: 5, text: '', note: 'bad', userId: 7, at: now, status: 'open' });
});

test('signed-out reports without a sentence id keep a short copy of the sentence', () => {
    const r = buildReport({ kind: 'breakdown', reason: 'wrong', text: 'x'.repeat(900) }, undefined, now);
    assert.strictEqual(r.sentenceId, null);
    assert.strictEqual(r.text.length, 500);
    assert.strictEqual(r.userId, null);
});
