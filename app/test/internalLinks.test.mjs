import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { GUIDE_LINKS } from '../src/components/footerLinks.js';
import { KDRAMA_HEAD_TERMS } from '../src/content/learn/kdramaHeadTerms.js';
import {
    catalogFromApi,
    filterLyrics,
    groupLyrics,
    recentLyrics,
    songHref,
    songLinkLabel,
} from '../src/lib/lyricsCatalog.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(join(root, path), 'utf8');

const songs = [
    { lyricId: 'stray-kids-gods-menu', title: "God's Menu", artist: 'Stray Kids', genre: 'K-Pop', dateCreated: '2026-12-08T00:00:00.000Z' },
    { lyricId: 'woodz-drowning', title: 'Drowning', artist: 'WOODZ', genre: 'kpop', dateCreated: '2026-01-01T00:00:00.000Z' },
    { lyricId: 'enhypen-moonstruck', title: 'Moonstruck', artist: 'ENHYPEN', genre: 'kpop' },
    { lyricId: 'day6-shoot-me', title: 'Shoot Me', artist: 'DAY6', genre: 'kpop' },
    { lyricId: 'ado-backlight', title: 'Backlight', artist: 'Ado', anime: 'One Piece Film Red', genre: 'anime' },
    { lyricId: 'yoasobi-idol', title: 'Idol', artist: 'YOASOBI', genre: 'jpop' },
];

test('footer guide links use the search labels', () => {
    assert.deepEqual(GUIDE_LINKS, [
        { href: '/phrases', label: 'Korean phrases' },
        { href: '/how-to-say', label: 'How to say' },
        { href: '/grammar', label: 'Korean grammar' },
        { href: '/korean-words', label: 'Word lists' },
        { href: '/topik', label: 'TOPIK practice' },
        { href: '/japanese/grammar', label: 'Japanese grammar' },
        { href: '/japanese/phrases', label: 'Japanese phrases' },
    ]);
});

test('K-drama head terms point at phrase slugs that exist', () => {
    const phrases = JSON.parse(read('src/content/phrases/phrases.json'));
    const slugs = new Set(phrases.map((phrase) => phrase.slug));
    const expected = ['saranghae', 'yeobo', 'sunbae', 'ahjussi', 'noona', 'unnie', 'oppa', 'aegyo', 'daebak', 'aigoo'];
    assert.deepEqual(KDRAMA_HEAD_TERMS.map((term) => term.slug), expected);
    for (const term of KDRAMA_HEAD_TERMS) {
        assert.equal(slugs.has(term.slug), true, term.slug);
    }
    const article = read('src/content/learn/korean-words-from-kdramas.jsx');
    for (const term of KDRAMA_HEAD_TERMS) {
        assert.match(article, new RegExp(term.ko));
    }
    assert.match(article, /headTermSlug/);
    assert.match(article, /linked\(ALSO\)/);
});

test('numbers guide and word list link to each other, and the guide keeps its title', () => {
    const guide = read('src/content/learn/korean-numbers-native-vs-sino.jsx');
    const list = read('src/app/korean-words/[slug]/page.jsx');
    assert.match(guide, /title: 'Korean Numbers: 하나 vs 일, Native vs Sino-Korean Made Easy'/);
    assert.match(guide, /href="\/korean-words\/numbers"/);
    assert.match(list, /href="\/learn\/korean-numbers-native-vs-sino"/);
    assert.match(read('src/app/learn/page.jsx'), /Korean grammar guides/);
});

test('lyrics hub renders the catalog in the first pass and does not hide it behind a blank shell', () => {
    const page = read('src/app/lyrics/page.jsx');
    const hub = read('src/components/lyrics/LyricsHub.jsx');
    const shell = read('src/components/lyrics/LyricsShell.jsx');
    assert.doesNotMatch(page, /['"]use client['"]/);
    assert.match(page, /getPublishedLyricsCatalog/);
    assert.match(page, /export const revalidate = 3600/);
    assert.doesNotMatch(page, /BlankShell/);
    assert.doesNotMatch(hub, /BlankShell/);
    assert.doesNotMatch(shell, /BlankShell/);
    assert.match(hub, /songHref/);
    assert.match(hub, /useState\('all'\)/);
    assert.match(hub, /useState\(''\)/);
    assert.match(read('src/lib/publishedLyrics.js'), /connection\(\)/);
});

test('published songs group by artist and link to the song page', () => {
    const catalog = catalogFromApi({ success: true, lyrics: songs });
    assert.equal(catalog.unavailable, false);
    const groups = groupLyrics(catalog.lyrics);
    const byArtist = Object.fromEntries(groups.map((group) => [group.artist, group]));
    for (const artist of ['Stray Kids', 'WOODZ', 'ENHYPEN', 'DAY6']) {
        assert.ok(byArtist[artist], artist);
    }
    assert.equal(songHref(byArtist['Stray Kids'].songs[0]), '/lyrics/stray-kids-gods-menu');
    assert.equal(songLinkLabel(byArtist.WOODZ.songs[0]), 'WOODZ - Drowning');
    assert.equal(songHref(byArtist.ENHYPEN.songs[0]), '/lyrics/enhypen-moonstruck');
    assert.equal(byArtist['One Piece Film Red'].songs[0].lyricId, 'ado-backlight');
    assert.equal(catalog.lyrics.find((song) => song.lyricId === 'stray-kids-gods-menu').genre, 'kpop');
});

test('filters narrow the list and the default filter keeps every song', () => {
    const catalog = catalogFromApi({ success: true, lyrics: songs });
    assert.equal(filterLyrics(catalog.lyrics, { query: '', genre: 'all' }).length, songs.length);
    assert.deepEqual(
        filterLyrics(catalog.lyrics, { genre: 'kpop' }).map((song) => song.lyricId),
        ['stray-kids-gods-menu', 'woodz-drowning', 'enhypen-moonstruck', 'day6-shoot-me'],
    );
    assert.equal(filterLyrics(catalog.lyrics, { query: 'moonstruck' })[0].lyricId, 'enhypen-moonstruck');
    assert.equal(filterLyrics(catalog.lyrics, { query: 'woodz' })[0].artist, 'WOODZ');
    assert.equal(filterLyrics(catalog.lyrics, { query: 'one piece' })[0].lyricId, 'ado-backlight');
});

test('a failed catalog fetch is not treated as an empty library', () => {
    assert.equal(catalogFromApi(null).unavailable, true);
    assert.equal(catalogFromApi({ success: false, lyrics: songs }).unavailable, true);
    assert.deepEqual(catalogFromApi({ success: true, lyrics: [] }), { lyrics: [], unavailable: false });
});

test('new this week only includes songs from the last seven days', () => {
    const now = new Date('2026-12-10T12:00:00.000Z').getTime();
    const fresh = recentLyrics(catalogFromApi({ success: true, lyrics: songs }).lyrics, now);
    assert.deepEqual(fresh.map((song) => song.lyricId), ['stray-kids-gods-menu']);
});
