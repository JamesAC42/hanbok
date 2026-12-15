import { test } from 'node:test';
import assert from 'node:assert/strict';
import { romanizeLine, romanizeLyrics } from '../src/lib/lyricRomanize.js';

test('romanizes Korean lines as they are pronounced', () => {
    assert.equal(romanizeLine('사랑해'), 'saranghae');
    assert.equal(romanizeLine('같이 있어요'), 'gachi isseoyo');
    assert.equal(romanizeLine('너의 이름을 불러'), 'neoui ireumeul bulleo');
    assert.equal(romanizeLine('미치도록 사랑했던'), 'michidorok saranghaetdeon');
});

test('keeps English in mixed lines and skips lines with no Korean', () => {
    assert.equal(romanizeLine('I wanna be your 사랑 oh yeah'), 'I wanna be your sarang oh yeah');
    assert.equal(romanizeLine('Oh I’m drowning'), null);
    assert.equal(romanizeLine('사랑해', 'ja'), null);
});

test('maps every line of a song by its index', () => {
    assert.deepEqual(romanizeLyrics('사랑해\n\nOh yeah\n비가 와'), ['saranghae', null, null, 'biga wa']);
    assert.equal(romanizeLyrics('Only English\nlines', 'ko'), null);
    assert.equal(romanizeLyrics('日本語', 'ja'), null);
});
