import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import nextConfig from '../next.config.mjs';
import { classifyLyricPage } from '../src/lib/lyricMetadata.js';
import {
    TUTOR_SENTENCE_KEY,
    forgetTutorSentence,
    holdTutorSentence,
    peekTutorSentence,
    releaseTutorSentence,
    rememberTutorSentence,
    resetTutorSentenceState,
} from '../src/lib/tutorSentence.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(join(root, path), 'utf8');

const memoryStore = () => {
    const data = new Map();
    return {
        getItem: (key) => (data.has(key) ? data.get(key) : null),
        setItem: (key, value) => data.set(key, String(value)),
        removeItem: (key) => data.delete(key),
    };
};

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
    resetTutorSentenceState();
});

test('missing lyric is a 404 with empty metadata and no noindex title', () => {
    const result = classifyLyricPage(null);
    assert.equal(result.missing, true);
    assert.deepEqual(result.metadata, {});
    assert.equal('robots' in result.metadata, false);
    assert.equal('title' in result.metadata, false);
});

test('a published lyric is indexable and does not set robots', () => {
    const { missing, metadata } = classifyLyricPage({
        lyricId: 'woodz-drowning',
        title: 'Drowning',
        artist: 'WOODZ',
        language: 'ko',
    });
    assert.equal(missing, false);
    assert.equal(metadata.title, 'Drowning lyrics: Woodz (Cho Seung-youn) English translation');
    assert.equal(metadata.alternates.canonical, '/lyrics/woodz-drowning');
    assert.match(metadata.description, /Cho Seung-youn/);
    assert.match(metadata.description, /English translation/);
    assert.match(metadata.description, /Korean/);
    assert.equal(metadata.robots, undefined);
    const menu = classifyLyricPage({
        lyricId: 'stray-kids-gods-menu',
        title: "God's Menu",
        artist: 'Stray Kids',
        language: 'ko',
    }).metadata;
    assert.equal(menu.description.startsWith("cooking like a chef, I'm a 5 star Michelin"), true);
    assert.equal(menu.robots, undefined);
    assert.equal(classifyLyricPage({ lyricId: 'untitled', title: 'Untitled', language: 'ja' }).metadata.title,
        'Untitled Lyrics: English Translation & Meaning');
});

test('lyric page calls notFound and does not emit the soft-404 noindex title', () => {
    const page = read('src/app/lyrics/[lyricId]/page.jsx');
    assert.match(page, /notFound\(\)/);
    assert.match(page, /classifyLyricPage/);
    assert.doesNotMatch(page, /index:\s*false/);
    assert.doesNotMatch(page, /title:\s*'Lyrics'/);
});

test('stale k-drama learn slug redirects permanently to the live article', async () => {
    const redirects = await nextConfig.redirects();
    const hit = redirects.find((rule) => rule.source === '/learn/25-korean-words-you-hear-in-every-k');
    assert.ok(hit, 'redirect is registered');
    assert.equal(hit.destination, '/learn/korean-words-from-kdramas');
    assert.equal(hit.statusCode, 301);
    const lessons = redirects.findIndex((rule) => rule.source === '/lessons');
    const stale = redirects.findIndex((rule) => rule.source === hit.source);
    assert.ok(lessons !== -1 && Math.abs(stale - lessons) <= 2);
});

test('remembered sentence id is read once and cleared from storage', () => {
    const store = memoryStore();
    rememberTutorSentence('abc123def456', store);
    assert.equal(store.getItem(TUTOR_SENTENCE_KEY), 'abc123def456');

    assert.equal(peekTutorSentence('', store), 'abc123def456');
    assert.equal(store.getItem(TUTOR_SENTENCE_KEY), null);
    // Second read uses the in-memory copy, not storage.
    assert.equal(peekTutorSentence('', store), 'abc123def456');
});

test('a sentenceId in the URL wins and the stash is still cleared', () => {
    const store = memoryStore();
    rememberTutorSentence('from-click', store);
    assert.equal(peekTutorSentence('?sentenceId=66895', store), '66895');
    assert.equal(store.getItem(TUTOR_SENTENCE_KEY), null);
    // The URL id must not leak onto a later bare visit.
    assert.equal(peekTutorSentence('', store), null);
});

test('forget drops the id so a new chat does not reuse it', () => {
    const store = memoryStore();
    rememberTutorSentence(42, store);
    assert.equal(peekTutorSentence('', store), '42');
    forgetTutorSentence(store);
    store.setItem(TUTOR_SENTENCE_KEY, 'later');
    assert.equal(peekTutorSentence('', store), null);
});

test('empty ids are not stashed', () => {
    const store = memoryStore();
    rememberTutorSentence('   ', store);
    rememberTutorSentence(null, store);
    assert.equal(store.getItem(TUTOR_SENTENCE_KEY), null);
    assert.equal(peekTutorSentence('?sentenceId=', store), null);
});

test('release forgets on the next turn unless hold cancels it', async () => {
    const store = memoryStore();
    rememberTutorSentence('keep', store);
    peekTutorSentence('', store);
    releaseTutorSentence();
    holdTutorSentence();
    await tick();
    assert.equal(peekTutorSentence('', store), 'keep');

    releaseTutorSentence();
    await tick();
    assert.equal(peekTutorSentence('', store), null);
});

test('a new click is not forgotten by the previous page releasing', async () => {
    const store = memoryStore();
    rememberTutorSentence('old', store);
    peekTutorSentence('', store);
    releaseTutorSentence();
    rememberTutorSentence('new', store);
    await tick();
    assert.equal(peekTutorSentence('', store), 'new');
});

test('tutor links point at /tutor and stash the sentence id on click', () => {
    const analyzer = read('src/components/SentenceAnalyzer.jsx');
    const nextSteps = read('src/components/analysis/NextSteps.jsx');
    for (const src of [analyzer, nextSteps]) {
        assert.equal(src.includes('/tutor?sentenceId='), false);
        assert.match(src, /href="\/tutor"/);
        assert.match(src, /rememberTutorSentence/);
    }
    const srcTree = [
        'src/components/SentenceAnalyzer.jsx',
        'src/components/analysis/NextSteps.jsx',
        'src/app/tutor/page.jsx',
    ].map(read).join('\n');
    assert.equal(srcTree.includes('/tutor?sentenceId='), false);
});

test('tutor empty state has an h1 and the layout stays indexable at /tutor', () => {
    const page = read('src/app/tutor/page.jsx');
    const emptyAt = page.indexOf('styles.emptyState');
    assert.ok(emptyAt !== -1);
    const empty = page.slice(emptyAt, emptyAt + 800);
    assert.match(empty, /<h1>/);
    assert.doesNotMatch(empty, /<h2>/);
    assert.match(page, /peekTutorSentence/);
    assert.match(page, /forgetTutorSentence/);

    const layout = read('src/app/tutor/layout.jsx');
    assert.match(layout, /canonical:\s*'\/tutor'/);
    assert.doesNotMatch(layout, /noindex|robots/);
});
