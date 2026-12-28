import test from 'node:test';
import assert from 'node:assert';
import { prefersSlow, setPrefersSlow, applySpeed, SLOW_RATE } from '../src/lib/audioSpeed.js';

test('the slow choice is remembered and can be turned off', () => {
    const store = new Map();
    globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
    assert.strictEqual(prefersSlow(), false);
    setPrefersSlow(true);
    assert.strictEqual(prefersSlow(), true);
    setPrefersSlow(false);
    assert.strictEqual(prefersSlow(), false);
    delete globalThis.localStorage;
    assert.strictEqual(prefersSlow(), false); // no storage: normal speed, no error
});

test('applySpeed sets both rates so a new card keeps the speed', () => {
    const audio = { defaultPlaybackRate: 1, playbackRate: 1 };
    applySpeed(audio, true);
    assert.deepStrictEqual(audio, { defaultPlaybackRate: SLOW_RATE, playbackRate: SLOW_RATE });
    applySpeed(audio, false);
    assert.deepStrictEqual(audio, { defaultPlaybackRate: 1, playbackRate: 1 });
    applySpeed(null, true); // no element yet: nothing happens
});
