import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (name) => JSON.parse(readFileSync(new URL(`../src/content/topik/${name}.json`, import.meta.url), 'utf8'));
const LEVELS = [1, 2, 3, 4];

test('each TOPIK level has 12 topics of 20 words, and no word is in two places', () => {
  const seen = new Map();
  for (const level of LEVELS) {
    const { topics } = read(`words-${level}`);
    assert.equal(topics.length, 12);
    for (const { title, words } of topics) {
      assert.equal(words.length, 20, `level ${level}, ${title}`);
      for (const { ko, en, ex, exEn } of words) {
        assert.ok(ko && en && ex && exEn, `level ${level}, ${ko}`);
        assert.ok(!seen.has(ko), `${ko} is in level ${seen.get(ko)} and level ${level}`);
        seen.set(ko, level);
      }
    }
  }
});

test('each TOPIK level has 5 reading passages', () => {
  for (const level of LEVELS) assert.equal(read(`reading-${level}`).length, 5);
});
