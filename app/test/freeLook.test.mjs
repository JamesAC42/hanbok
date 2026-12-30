import test from 'node:test';
import assert from 'node:assert/strict';
import { claimFreeLook, holdFreeLook, isFreeLookHeld } from '../src/lib/freeLook.js';

const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
const saved = () => JSON.parse(store.get('hanbok_free_look'));

test('one look a day, kept on the sentence that got it', () => {
    store.clear();
    assert.equal(claimFreeLook('a'), true);
    assert.equal(claimFreeLook('b'), false);
    assert.equal(claimFreeLook('a'), true);
});

test('signing up from a lock opens that sentence, not the next one opened', () => {
    store.clear();
    claimFreeLook('b');
    holdFreeLook('a');
    assert.equal(isFreeLookHeld('a'), true);
    assert.equal(claimFreeLook('c'), false);
    assert.equal(claimFreeLook('a'), true);
    assert.equal(isFreeLookHeld('a'), false);
    assert.equal(claimFreeLook('a'), true);
});

test('a held look still opens when the sign-up finishes the next day', () => {
    store.clear();
    holdFreeLook('a');
    store.set('hanbok_free_look', JSON.stringify({ ...saved(), day: '2020-01-01' }));
    assert.equal(claimFreeLook('a'), true);
    assert.equal(claimFreeLook('b'), false);
});

test('a hold for a sentence they never return to ends the next day', () => {
    store.clear();
    holdFreeLook('a');
    store.set('hanbok_free_look', JSON.stringify({ ...saved(), day: '2020-01-01' }));
    assert.equal(claimFreeLook('b'), true);
});
