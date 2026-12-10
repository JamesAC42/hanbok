import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildVideoObject, escapeSitemapText, lyricUploadDate, sitemapVideoEntry, youtubeVideoId, youtubeWatchUrl } from '../src/lib/lyricVideo.js';
import { lyricPageMeta } from '../src/app/lyrics/[lyricId]/lyricMeta.js';

const ID = 'dQw4w9WgXcQ';

test('accepts a stored 11-character id and the YouTube URL shapes the admin form parses', () => {
    assert.equal(youtubeVideoId(ID), ID);
    assert.equal(youtubeVideoId(`  ${ID}  `), ID);
    assert.equal(youtubeVideoId(`https://www.youtube.com/watch?v=${ID}`), ID);
    assert.equal(youtubeVideoId(`https://www.youtube.com/watch?feature=share&v=${ID}`), ID);
    assert.equal(youtubeVideoId(`https://youtu.be/${ID}`), ID);
    assert.equal(youtubeVideoId(`https://www.youtube.com/embed/${ID}`), ID);
    assert.equal(youtubeVideoId(`https://www.youtube.com/shorts/${ID}`), ID);
    assert.equal(youtubeVideoId(`https://www.youtube.com/live/${ID}`), ID);
    assert.equal(youtubeVideoId(`https://www.youtube.com/watch?v=${ID}&list=PLxxxx`), ID);
    assert.equal(youtubeVideoId(`https://www.youtube.com/watch?v=${ID}#t=12`), ID);
    assert.equal(youtubeVideoId('abc-def_ghi'), 'abc-def_ghi');
});

test('rejects missing, short, long, and non-YouTube values', () => {
    assert.equal(youtubeVideoId(''), null);
    assert.equal(youtubeVideoId('   '), null);
    assert.equal(youtubeVideoId(null), null);
    assert.equal(youtubeVideoId(undefined), null);
    assert.equal(youtubeVideoId(12345678901), null);
    assert.equal(youtubeVideoId('short'), null);
    assert.equal(youtubeVideoId(`${ID}x`), null);
    assert.equal(youtubeVideoId(`https://www.youtube.com/watch?v=${ID}x`), null);
    assert.equal(youtubeVideoId('https://example.com/watch?v=short'), null);
    assert.equal(youtubeVideoId('https://example.com/video'), null);
    assert.equal(youtubeVideoId('not a youtube id'), null);
});

test('builds a VideoObject from a bare id or a watch URL', () => {
    const description = 'Drowning by Woodz (Cho Seung-youn): English translation.';
    const video = buildVideoObject({
        name: 'Drowning by WOODZ',
        description,
        youtubeUrl: `https://www.youtube.com/watch?v=${ID}`,
        dateCreated: '2024-03-15T00:00:00.000Z',
    });
    assert.deepEqual(video, {
        '@context': 'https://schema.org',
        '@type': 'VideoObject',
        name: 'Drowning by WOODZ',
        description,
        thumbnailUrl: `https://i.ytimg.com/vi/${ID}/hqdefault.jpg`,
        embedUrl: `https://www.youtube.com/embed/${ID}`,
        uploadDate: '2024-03-15T00:00:00.000Z',
    });
    assert.equal(youtubeWatchUrl(ID), `https://www.youtube.com/watch?v=${ID}`);
});

test('includes uploadDate only for a real date on the lyric document', () => {
    const base = { name: 'Song by Artist', description: 'A description', youtubeUrl: ID };
    const fromString = buildVideoObject({ ...base, dateCreated: '2024-06-01T12:30:00.000Z' });
    assert.equal(fromString.uploadDate, '2024-06-01T12:30:00.000Z');

    const fromDate = buildVideoObject({ ...base, dateCreated: new Date('2024-06-01T12:30:00.000Z') });
    assert.equal(fromDate.uploadDate, '2024-06-01T12:30:00.000Z');

    for (const dateCreated of [undefined, null, '', '   ', 'not-a-date', '2024-13-40', 1717200000000, { $date: '2024-06-01' }]) {
        const video = buildVideoObject({ ...base, dateCreated });
        assert.equal(Object.hasOwn(video, 'uploadDate'), false, `should omit uploadDate for ${JSON.stringify(dateCreated)}`);
        assert.equal(lyricUploadDate(dateCreated), null);
    }
});

test('skips VideoObject when the id or the name is missing', () => {
    assert.equal(buildVideoObject({ name: 'Song', description: 'd', youtubeUrl: 'nope' }), null);
    assert.equal(buildVideoObject({ name: '  ', description: 'd', youtubeUrl: ID }), null);
    assert.equal(buildVideoObject({ description: 'd', youtubeUrl: ID }), null);
    const video = buildVideoObject({ name: 'Song', youtubeUrl: ID });
    assert.equal(video.description, '');
    assert.equal(Object.hasOwn(video, 'uploadDate'), false);
});

test('Woodz Drowning title names Cho Seung-youn and English, and the layout suffix stays off', () => {
    const meta = lyricPageMeta({
        lyricId: 'woodz-drowning',
        title: 'Drowning',
        artist: 'WOODZ',
    }, 'Korean');
    assert.equal(meta.title, 'Drowning lyrics: Woodz (Cho Seung-youn) English translation');
    assert.equal(meta.title.includes('| Hanbok'), false);
    assert.match(meta.description, /Cho Seung-youn/);
    assert.match(meta.description, /English translation/);
});

test("God's Menu description opens with the Michelin line and keeps the default title", () => {
    const meta = lyricPageMeta({
        lyricId: 'stray-kids-gods-menu',
        title: "God's Menu",
        artist: 'Stray Kids',
    }, 'Korean');
    assert.equal(meta.description.startsWith("cooking like a chef, I'm a 5 star Michelin"), true);
    assert.equal(meta.title, "God's Menu (Stray Kids) Lyrics: English Translation & Meaning");
});

test('other songs keep the title and description template', () => {
    const meta = lyricPageMeta({
        lyricId: 'day6-shoot-me',
        title: 'Shoot Me',
        artist: 'DAY6',
    }, 'Korean');
    assert.equal(meta.title, 'Shoot Me (DAY6) Lyrics: English Translation & Meaning');
    assert.equal(meta.description, 'Shoot Me by DAY6: full lyrics with a line-by-line English translation, plus study notes on the key Korean words and grammar. Tap any line for a full breakdown.');
    const noArtist = lyricPageMeta({ lyricId: 'woodz-drowning-lyrics', title: 'Drowning' }, 'Korean');
    assert.equal(noArtist.title, 'Drowning Lyrics: English Translation & Meaning');
});

test('sitemap video entry matches the song page VideoObject, including the two description overrides', () => {
    const drowning = {
        lyricId: 'woodz-drowning',
        title: 'Drowning',
        artist: 'WOODZ',
        language: 'ko',
        youtubeUrl: ID,
        dateCreated: '2024-03-15T00:00:00.000Z',
    };
    const drowningEntry = sitemapVideoEntry(drowning);
    const drowningVideo = buildVideoObject({
        name: 'Drowning by WOODZ',
        description: lyricPageMeta(drowning, 'Korean').description,
        youtubeUrl: drowning.youtubeUrl,
        dateCreated: drowning.dateCreated,
    });
    assert.equal(drowningEntry.title, drowningVideo.name);
    assert.equal(drowningEntry.title, 'Drowning by WOODZ');
    assert.equal(drowningEntry.description, drowningVideo.description);
    assert.match(drowningEntry.description, /Cho Seung-youn/);
    assert.match(drowningEntry.description, /English translation/);
    assert.equal(drowningEntry.thumbnail_loc, `https://i.ytimg.com/vi/${ID}/hqdefault.jpg`);
    assert.equal(drowningEntry.player_loc, `https://www.youtube.com/embed/${ID}`);
    assert.equal(drowningEntry.publication_date, drowningVideo.uploadDate);

    const menu = {
        lyricId: 'stray-kids-gods-menu',
        title: "God's Menu",
        artist: 'Stray Kids',
        language: 'ko',
        youtubeUrl: `https://www.youtube.com/watch?v=${ID}&t=12`,
        dateCreated: new Date('2024-04-01T00:00:00.000Z'),
    };
    const menuEntry = sitemapVideoEntry(menu);
    assert.equal(menuEntry.title, "God's Menu by Stray Kids");
    assert.equal(menuEntry.description.startsWith("cooking like a chef, I'm a 5 star Michelin"), true);
    assert.equal(menuEntry.thumbnail_loc, drowningEntry.thumbnail_loc);
    assert.equal(menuEntry.player_loc, drowningEntry.player_loc);
    assert.equal(menuEntry.publication_date, '2024-04-01T00:00:00.000Z');
    assert.equal(menuEntry.description, buildVideoObject({
        name: menuEntry.title,
        description: lyricPageMeta(menu, 'Korean').description,
        youtubeUrl: menu.youtubeUrl,
        dateCreated: menu.dateCreated,
    }).description);
});

test('sitemap video entry is omitted without a real YouTube id, and publication_date is omitted for a bad date', () => {
    const base = { lyricId: 'day6-shoot-me', title: 'Shoot Me', artist: 'DAY6', language: 'ko', youtubeUrl: ID };
    for (const youtubeUrl of [undefined, null, '', '   ', 'short', `${ID}x`, 'https://example.com/watch?v=nope']) {
        assert.equal(sitemapVideoEntry({ ...base, youtubeUrl }), null, `should omit videos for ${JSON.stringify(youtubeUrl)}`);
    }
    assert.equal(sitemapVideoEntry({ lyricId: 'x', title: '   ', youtubeUrl: ID }), null);
    assert.equal(sitemapVideoEntry(null), null);

    for (const dateCreated of [undefined, null, '', '   ', 'not-a-date', '2024-13-40', 1717200000000]) {
        const entry = sitemapVideoEntry({ ...base, dateCreated });
        assert.equal(Object.hasOwn(entry, 'publication_date'), false, `should omit publication_date for ${JSON.stringify(dateCreated)}`);
        assert.equal(entry.player_loc, `https://www.youtube.com/embed/${ID}`);
    }
});

test('sitemap video description follows the page template, and XML text is escaped for Next', () => {
    const lyric = {
        lyricId: 'amp-song',
        title: 'Rock & Roll <Live>',
        artist: 'A & B > C',
        language: 'ja',
        youtubeUrl: `https://youtu.be/${ID}`,
        dateCreated: '2024-01-02T03:04:05.000Z',
    };
    const entry = sitemapVideoEntry(lyric);
    assert.equal(entry.title, 'Rock & Roll <Live> by A & B > C');
    assert.equal(entry.description, 'Rock & Roll <Live> by A & B > C: full lyrics with a line-by-line English translation, plus study notes on the key Japanese words and grammar. Tap any line for a full breakdown.');
    assert.equal(entry.thumbnail_loc, `https://i.ytimg.com/vi/${ID}/hqdefault.jpg`);
    const xmlTitle = escapeSitemapText(entry.title);
    const xmlDescription = escapeSitemapText(entry.description);
    assert.equal(xmlTitle, 'Rock &amp; Roll &lt;Live&gt; by A &amp; B &gt; C');
    assert.equal(xmlDescription, escapeSitemapText(
        'Rock & Roll <Live> by A & B > C: full lyrics with a line-by-line English translation, plus study notes on the key Japanese words and grammar. Tap any line for a full breakdown.',
    ));
    assert.equal(/&(?!amp;|lt;|gt;)/.test(xmlDescription), false);
    assert.match(xmlDescription, /Japanese/);
});

test('sitemap.js stays force-dynamic and escapes video text before Next serializes it', () => {
    const src = fs.readFileSync(new URL('../src/app/sitemap.js', import.meta.url), 'utf8');
    assert.match(src, /export const dynamic = 'force-dynamic'/);
    assert.match(src, /sitemapVideoEntry\(lyric\)/);
    assert.match(src, /escapeSitemapText\(video\.title\)/);
    assert.match(src, /escapeSitemapText\(video\.description\)/);
    assert.equal(/\btry\b/.test(src), false);
    assert.equal(src.includes('revalidate ='), false);
});
