import test from 'node:test';
import assert from 'node:assert/strict';
import { viaSource } from '../src/lib/viaSource.js';

test('viaSource names where a view came from', () => {
    const own = 'hanbokstudy.com';
    const cases = [
        ['?utm_source=meta&utm_medium=paid_social', 'https://l.facebook.com/', 'ad'],
        ['?utm_source=signup-smoke&utm_medium=paid_social', '', 'smoke'],
        ['', '', 'direct'],
        ['', 'https://www.google.com/', 'google'],
        ['', 'https://www.google.co.uk/', 'google'],
        ['', 'android-app://com.google.android.googlequicksearchbox/', 'google'],
        ['', 'android-app://com.google.android.gm/', 'other'],
        ['', 'https://duckduckgo.com/', 'search'],
        ['', 'https://m.facebook.com/', 'social'],
        ['', 'https://t.co/abc', 'social'],
        ['', 'https://hanbokstudy.com/phrases', 'site'],
        ['', 'https://chatgpt.com/', 'other'],
        ['', 'nonsense', 'other'],
    ];
    for (const [search, ref, want] of cases) assert.equal(viaSource(search, ref, own), want, `${search} ${ref}`);
});
