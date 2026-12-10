import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
    ARTIST_HUBS,
    artistHubBySlug,
    artistHubPath,
    artistHubSitemapEntries,
    artistHubTitle,
    hubForArtist,
    songsForArtist,
} from '../src/lib/artistHubs.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(join(root, path), 'utf8');

const songs = [
    { lyricId: 'stray-kids-gods-menu', title: "God's Menu", artist: 'Stray Kids' },
    { lyricId: 'stray-kids-collision', title: 'Collision', artist: 'stray kids' },
    { lyricId: 'stray-kids-megaverse', title: 'Megaverse', artist: 'Stray Kids' },
    { lyricId: 'woodz-drowning', title: 'Drowning', artist: 'WOODZ (Cho Seung-youn)' },
    { lyricId: 'enhypen-moonstruck', title: 'Moonstruck', artist: 'ENHYPEN' },
    { lyricId: 'enhypen-still-monster', title: 'Still Monster', artist: 'ENHYPEN' },
    { lyricId: 'day6-shoot-me', title: 'Shoot Me', artist: 'DAY6' },
    { lyricId: 'day6-love-me-or-leave-me', title: 'Love me or Leave me', artist: 'DAY6' },
    { lyricId: 'hyunjin-quill-pen', title: 'Quill Pen', artist: 'Hyunjin' },
    { lyricId: 'woodz-not-theirs', title: 'Not WOODZ', artist: 'Someone Else' },
];

test('the four artist hubs are the only ones, with titles the layout can suffix', () => {
    assert.deepEqual(ARTIST_HUBS.map((hub) => hub.slug), ['woodz', 'stray-kids', 'enhypen', 'day6']);
    assert.deepEqual(ARTIST_HUBS.map((hub) => hub.artist), ['WOODZ', 'Stray Kids', 'ENHYPEN', 'DAY6']);
    for (const hub of ARTIST_HUBS) {
        assert.equal(artistHubTitle(hub), `${hub.artist} lyrics in English`);
        assert.equal(artistHubTitle(hub).includes('| Hanbok'), false);
        assert.equal(artistHubPath(hub), `/lyrics/artist/${hub.slug}`);
        assert.equal(hub.description.includes('| Hanbok'), false);
        for (const song of hub.rankedSongs) {
            assert.equal(hub.description.includes(song), true, `${hub.slug} description names ${song}`);
        }
    }
    assert.equal(artistHubBySlug('bts'), null);
    assert.equal(artistHubBySlug('WOODZ'), null);
    assert.equal(hubForArtist('Hyunjin'), null);
    assert.equal(hubForArtist(''), null);
});

test('descriptions name the songs that already rank', () => {
    const bySlug = Object.fromEntries(ARTIST_HUBS.map((hub) => [hub.slug, hub]));
    // Drowning is the only WOODZ URL in the lyric export (81,372 impressions).
    assert.deepEqual(bySlug.woodz.rankedSongs, ['Drowning']);
    assert.equal(
        bySlug.woodz.description,
        'WOODZ lyrics in English, including Drowning. Korean lines with a line-by-line translation.',
    );
    // Combined apex + www impressions: God's Menu 17,179, Collision 5,577.
    assert.deepEqual(bySlug['stray-kids'].rankedSongs, ["God's Menu", 'Collision']);
    assert.match(bySlug['stray-kids'].description, /God's Menu and Collision/);
    // Moonstruck 17,121, Still Monster 11,815.
    assert.deepEqual(bySlug.enhypen.rankedSongs, ['Moonstruck', 'Still Monster']);
    assert.match(bySlug.enhypen.description, /Moonstruck and Still Monster/);
    // Shoot Me 8,362, Love me or Leave me 5,712.
    assert.deepEqual(bySlug.day6.rankedSongs, ['Shoot Me', 'Love me or Leave me']);
    assert.match(bySlug.day6.description, /Shoot Me and Love me or Leave me/);
});

test('song lists keep that artist and drop everyone else', () => {
    assert.deepEqual(
        songsForArtist(songs, artistHubBySlug('woodz')).map((song) => song.lyricId),
        ['woodz-drowning'],
    );
    assert.deepEqual(
        songsForArtist(songs, 'Stray Kids').map((song) => song.lyricId),
        ['stray-kids-collision', 'stray-kids-gods-menu', 'stray-kids-megaverse'],
    );
    assert.deepEqual(
        songsForArtist(songs, artistHubBySlug('enhypen')).map((song) => song.title),
        ['Moonstruck', 'Still Monster'],
    );
    assert.deepEqual(
        songsForArtist(songs, artistHubBySlug('day6')).map((song) => song.lyricId),
        ['day6-love-me-or-leave-me', 'day6-shoot-me'],
    );
    assert.deepEqual(songsForArtist(songs, 'Hyunjin').map((song) => song.lyricId), ['hyunjin-quill-pen']);
    assert.deepEqual(songsForArtist(null, 'DAY6'), []);
    assert.equal(hubForArtist('WOODZ (Cho Seung-youn)').slug, 'woodz');
    assert.equal(hubForArtist('Stray Kids').slug, 'stray-kids');
});

test('the artist route, the lyrics hub, and the sitemap use these hubs', () => {
    const page = read('src/app/lyrics/artist/[slug]/page.jsx');
    const hub = read('src/components/lyrics/LyricsHub.jsx');
    const sitemap = read('src/app/sitemap.js');
    const layout = read('src/app/lyrics/layout.jsx');

    assert.match(page, /export const dynamicParams = false/);
    assert.match(page, /generateStaticParams/);
    assert.match(page, /notFound\(\)/);
    assert.match(page, /getPublishedLyricsCatalog/);
    assert.match(page, /artistHubTitle/);
    assert.match(page, /alternates: \{ canonical: path \}/);
    assert.match(page, /songHref/);
    assert.doesNotMatch(page, /\| Hanbok/);

    assert.match(hub, /artistHubPath/);
    assert.match(hub, /hubForArtist/);
    assert.match(hub, /ARTIST_HUBS/);

    assert.match(sitemap, /artistHubSitemapEntries\(SITE_URL\)/);
    assert.match(layout, /template: '%s \| Hanbok'/);

    assert.deepEqual(
        artistHubSitemapEntries('https://hanbokstudy.com').map((entry) => entry.url),
        [
            'https://hanbokstudy.com/lyrics/artist/woodz',
            'https://hanbokstudy.com/lyrics/artist/stray-kids',
            'https://hanbokstudy.com/lyrics/artist/enhypen',
            'https://hanbokstudy.com/lyrics/artist/day6',
        ],
    );
});

test('artist hub styles use rem', () => {
    const scss = read('src/styles/pages/lyrics.module.scss');
    const block = scss.slice(scss.indexOf('// Artist hubs'));
    assert.ok(block.includes('.artistHubs'));
    assert.doesNotMatch(block, /\dpx/);
});
