import test from 'node:test';
import assert from 'node:assert';
import { setClip } from '../src/lib/audioClip.js';

const FILE = 'https://audio.example/hanbok/audio/v/speech1_1_s1.mp3';
// Counts how often src is set: each time stops whatever is playing
const fakeAudio = (src = '') => {
    const audio = { sets: 0, error: null, get src() { return src; }, set src(v) { src = v; this.sets++; } };
    return audio;
};

test('the same file is not set again, even with a newly signed link', () => {
    const audio = fakeAudio();
    assert.strictEqual(setClip(audio, `${FILE}?sig=a`), true);
    assert.strictEqual(setClip(audio, `${FILE}?sig=a`), false);
    assert.strictEqual(setClip(audio, `${FILE}?sig=b`), false);
    assert.strictEqual(audio.sets, 1);
});

test('a link that failed to load is replaced by a fresh one', () => {
    const audio = fakeAudio(`${FILE}?sig=old`);
    audio.error = { code: 4 };
    assert.strictEqual(setClip(audio, `${FILE}?sig=new`), true);
    assert.strictEqual(audio.src, `${FILE}?sig=new`);
});

test('a different clip (slow speed) is set; no clip or no element does nothing', () => {
    const audio = fakeAudio(`${FILE}?sig=a`);
    assert.strictEqual(setClip(audio, FILE.replace('_s1', '_s0.7')), true);
    assert.strictEqual(setClip(audio, null), false);
    assert.strictEqual(setClip(null, FILE), false);
});
