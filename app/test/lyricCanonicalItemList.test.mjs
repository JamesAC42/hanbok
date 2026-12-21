import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { classifyLyricPage } from '../src/lib/lyricMetadata.js';
import { buildItemList, lyricShareCard } from '../src/lib/structuredData.js';

const appRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(appRoot, rel), 'utf8');

test('buildItemList positions the rendered names and urls and drops blanks', () => {
    const list = buildItemList({
        name: ' Hanbok Korean phrases ',
        url: ' https://hanbokstudy.com/phrases ',
        items: [
            { name: ' 사랑해 ', url: ' https://hanbokstudy.com/phrases/saranghae ', extra: 'nope' },
            { name: '', url: 'https://hanbokstudy.com/phrases/blank' },
            { name: '여보', url: '' },
            null,
            { name: '진짜', url: 'https://hanbokstudy.com/phrases/jinjja' },
        ],
    });
    assert.equal(list['@type'], 'ItemList');
    assert.equal(list.name, 'Hanbok Korean phrases');
    assert.equal(list.url, 'https://hanbokstudy.com/phrases');
    assert.deepEqual(list.itemListElement, [
        {
            '@type': 'ListItem',
            position: 1,
            name: '사랑해',
            url: 'https://hanbokstudy.com/phrases/saranghae',
        },
        {
            '@type': 'ListItem',
            position: 2,
            name: '진짜',
            url: 'https://hanbokstudy.com/phrases/jinjja',
        },
    ]);
    assert.equal(JSON.stringify(list).includes('nope'), false);
    assert.equal(JSON.stringify(list).includes('aggregateRating'), false);
    assert.equal(buildItemList({ items: [] }), null);
    assert.equal(buildItemList(), null);
});

test('a missing lyric share card is generic and does not echo an id or draft title', () => {
    const missing = lyricShareCard(null);
    assert.equal(missing.found, false);
    assert.equal(missing.title, 'Song lyrics');
    assert.equal(missing.artist, 'Line-by-line English translations');
    assert.equal(JSON.stringify(missing).includes('nonexistent'), false);
    assert.equal(JSON.stringify(missing).includes('secret-draft'), false);

    const untitled = lyricShareCard({ lyricId: 'secret-draft', title: '   ', artist: 'Hidden Artist' });
    assert.equal(untitled.found, false);
    assert.equal(untitled.title, 'Song lyrics');
    assert.equal(JSON.stringify(untitled).includes('Hidden'), false);
    assert.equal(JSON.stringify(untitled).includes('secret-draft'), false);

    const song = lyricShareCard({ title: ' Drowning ', artist: ' WOODZ ', language: 'ko' }, 'Korean');
    assert.deepEqual(song, {
        found: true,
        eyebrow: 'KOREAN LYRICS',
        title: 'Drowning',
        artist: 'WOODZ',
    });
    const noArtist = lyricShareCard({ title: 'Untitled' }, '');
    assert.equal(noArtist.eyebrow, 'SONG LYRICS');
    assert.equal(noArtist.artist, '');
});

test('the lyrics layout no longer publishes a segment canonical', () => {
    const layout = read('src/app/lyrics/layout.jsx');
    assert.equal(layout.includes('canonical'), false);
    assert.match(layout, /template: '%s \| Hanbok'/);

    const index = read('src/app/lyrics/page.jsx');
    assert.match(index, /alternates: \{ canonical: '\/lyrics' \}/);
    assert.match(index, /buildItemList/);
    assert.match(index, /songHref/);
    assert.match(index, /songLinkLabel/);

    assert.match(read('src/app/lyrics/suggestions/layout.jsx'), /canonical: '\/lyrics\/suggestions'/);
    assert.match(read('src/app/lyrics/artist/[slug]/page.jsx'), /canonical: path/);
});

test('an unknown lyric has no canonical, and a published song canonical is its own path', () => {
    const missing = classifyLyricPage(null).metadata;
    assert.deepEqual(missing, {});
    assert.equal(missing.alternates, undefined);

    const metadata = classifyLyricPage({
        lyricId: 'woodz-drowning',
        title: 'Drowning',
        artist: 'WOODZ',
        language: 'ko',
    }).metadata;
    assert.equal(metadata.alternates.canonical, '/lyrics/woodz-drowning');
    assert.equal(metadata.openGraph.images, undefined);
    assert.equal(metadata.twitter.images, undefined);
    assert.equal(metadata.openGraph.url, '/lyrics/woodz-drowning');

    const page = read('src/app/lyrics/[lyricId]/page.jsx');
    assert.match(page, /notFound\(\)/);
    assert.doesNotMatch(page, /og-image\.png/);
    assert.doesNotMatch(page, /twitter-image\.png/);
    assert.doesNotMatch(page, /openGraph\s*:/);
    assert.doesNotMatch(page, /twitter\s*:/);
    assert.doesNotMatch(page, /export const revalidate/);
});

test('song share images are 1200 by 630 and render from getPublicLyric', () => {
    const og = read('src/app/lyrics/[lyricId]/opengraph-image.jsx');
    const twitter = read('src/app/lyrics/[lyricId]/twitter-image.jsx');
    for (const source of [og, twitter]) {
        assert.match(source, /width: 1200/);
        assert.match(source, /height: 630/);
        assert.match(source, /image\/png/);
    }
    assert.match(og, /getPublicLyric/);
    assert.match(og, /lyricShareCard/);
    assert.match(og, /fallbackCard/);
    assert.doesNotMatch(og, /notFound\(/);
    assert.match(twitter, /import Image from '\.\/opengraph-image'/);
    assert.match(twitter, /export default Image/);
});

test('hub indexes emit ItemList from the same hrefs they render', () => {
    const hubs = [
        ['src/app/phrases/page.jsx', 'phraseHref', 'Hanbok Korean phrases', '/phrases'],
        ['src/app/how-to-say/page.jsx', 'sayingHref', 'How to say it in Korean', '/how-to-say'],
        ['src/app/grammar/page.jsx', 'patternHref', 'Korean grammar patterns', '/grammar'],
        ['src/app/japanese/grammar/page.jsx', 'jaPatternHref', 'Japanese grammar list', '/japanese/grammar'],
        ['src/app/japanese/phrases/page.jsx', 'jaPhraseHref', 'Hanbok Japanese words', '/japanese/phrases'],
        ['src/app/chinese/phrases/page.jsx', 'zhPhraseHref', 'Hanbok Chinese words', '/chinese/phrases'],
        ['src/app/korean-words/page.jsx', 'wordListHref', 'Korean word lists', '/korean-words'],
        ['src/app/learn/page.jsx', '/learn/${item.slug}', 'Korean grammar guides', '/learn'],
    ];
    for (const [file, href, name, path] of hubs) {
        const source = read(file);
        assert.match(source, /buildItemList/, file);
        assert.match(source, new RegExp(href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), file);
        assert.match(source, new RegExp(`name: '${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}'`), file);
        assert.match(source, new RegExp(`url: \`\\$\\{SITE_URL\\}${path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\``), file);
        assert.match(source, /groups\.flatMap|wordLists\.map|TOPICS\.flatMap/, file);
    }
});
