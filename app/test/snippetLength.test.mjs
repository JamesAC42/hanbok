import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { japaneseGrammarDescription, koreanGrammarDescription, koreanGrammarTitle } from '../src/lib/snippetCopy.js';

const appRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(appRoot, rel), 'utf8');
const SUFFIX = ' | Hanbok';
const KB = 1024;

function quotedConst(source, name) {
    const match = source.match(new RegExp(`const ${name} = '((?:\\\\'|[^'])*)'`));
    assert.ok(match, `${name} string`);
    return match[1].replace(/\\'/g, "'");
}

test('every Japanese grammar description fit a snippet and match Article JSON-LD', () => {
    const patterns = JSON.parse(read('src/content/japanese-grammar/patterns.json'));
    assert.ok(patterns.length >= 179, `${patterns.length} patterns`);
    const page = read('src/app/japanese/grammar/[slug]/page.jsx');
    assert.equal(page.match(/japaneseGrammarDescription\(g\)/g).length, 2);
    assert.match(page, /@type': 'Article',\n\s*headline:.*\n\s*description,/);

    for (const pattern of patterns) {
        const named = pattern.form.includes('(') ? pattern.form : `${pattern.form} (${pattern.roman})`;
        const description = japaneseGrammarDescription(pattern);
        assert.ok(description.length <= 155, `${pattern.slug} is ${description.length}: ${description}`);
        assert.ok(description.length <= 160, pattern.slug);
        assert.equal(description, `What ${named} means in Japanese (${pattern.level}): ${pattern.meaning}. Formation, examples, and look-alikes.`);
    }
});

test('a very long Japanese grammar gloss truncates cleanly', () => {
    const meaning = 'do something completely or by accident and then feel regret about the result '.repeat(6).trim();
    const description = japaneseGrammarDescription({
        form: '〜てしまう',
        roman: 'te shimau',
        level: 'N4',
        meaning,
    });
    assert.ok(description.length <= 155, description.length);
    assert.ok(description.length > 120, description);
    assert.match(description, /^What 〜てしまう \(te shimau\) means in Japanese \(N4\): /);
    assert.match(description, /[a-z]… Formation, examples, and look-alikes\.$/);
    assert.equal(description.includes(meaning), false);
    assert.equal(description.includes('  '), false);

    const huge = japaneseGrammarDescription({
        form: 'X'.repeat(200),
        roman: 'eks',
        level: 'N5',
        meaning: 'hello there friend',
    });
    assert.ok(huge.length <= 155, `${huge.length}: ${huge}`);
    assert.ok(huge.startsWith('What '));
    assert.ok(huge.endsWith('…'));
});

test('every Korean grammar descriptions fit a snippet', () => {
    const patterns = JSON.parse(read('src/content/grammar/patterns.json'));
    assert.ok(patterns.length >= 130, String(patterns.length));
    const page = read('src/app/grammar/[slug]/page.jsx');
    assert.equal(page.match(/koreanGrammarDescription\(g\)/g).length, 2);
    assert.match(page, /const title = koreanGrammarTitle\(g\);/);
    assert.match(page, /@type': 'Article',\n\s*headline:.*\n\s*description,/);
    assert.equal(page.includes('you can tap to break down'), false);

    for (const pattern of patterns) {
        const description = koreanGrammarDescription(pattern);
        const expected = `What ${pattern.form} (${pattern.roman}) means in Korean (${pattern.level}): ${pattern.meaning}. Formation, examples, and look-alikes.`;
        assert.ok(description.length > 0, pattern.slug);
        assert.ok(description.length <= 155, `${pattern.slug} is ${description.length}: ${description}`);
        assert.equal(description.includes('…'), false, pattern.slug);
        assert.equal(description, expected);
    }
});

test('a very long Korean grammar gloss truncates on a word boundary', () => {
    const meaning = 'you know as you know and everyone already knows this shared fact '.repeat(6).trim();
    const description = koreanGrammarDescription({
        form: '-잖아(요)',
        roman: '-janha(yo)',
        level: 'Intermediate',
        meaning,
    });
    assert.ok(description.length > 0);
    assert.ok(description.length <= 155, `${description.length}: ${description}`);
    assert.match(description, /^What -잖아\(요\) \(-janha\(yo\)\) means in Korean \(Intermediate\): /);
    assert.match(description, /[a-z]… Formation, examples, and look-alikes\.$/);
    const gloss = description.slice(description.indexOf(': ') + 2, description.lastIndexOf('…'));
    assert.equal(meaning.startsWith(gloss), true, gloss);
    assert.equal(/[A-Za-z0-9]/.test(meaning[gloss.length] || ' '), false, meaning.slice(gloss.length, gloss.length + 8));
    assert.equal(description.includes('  '), false);

    const huge = koreanGrammarDescription({
        form: 'X'.repeat(200),
        roman: 'eks',
        level: 'Beginner',
        meaning: 'hello there friend',
    });
    assert.ok(huge.length > 0);
    assert.ok(huge.length <= 155, `${huge.length}: ${huge}`);
    assert.ok(huge.startsWith('What '));
    assert.ok(huge.endsWith('…'));
});

test('every Korean grammar titles lead with the ending', () => {
    const patterns = JSON.parse(read('src/content/grammar/patterns.json'));
    assert.ok(patterns.length >= 130, String(patterns.length));
    const page = read('src/app/grammar/[slug]/page.jsx');
    assert.match(page, /koreanGrammarTitle\(g\)/);
    assert.equal(page.includes('with Examples'), false);

    for (const pattern of patterns) {
        const title = koreanGrammarTitle(pattern);
        assert.equal(title, `${pattern.form}: ${pattern.meaning} (Korean Grammar)`);
        const rendered = `${title}${SUFFIX}`;
        assert.equal(rendered.startsWith(pattern.form), true, pattern.slug);
        assert.ok(pattern.form.length <= 50, `${pattern.slug} form is ${pattern.form.length} chars`);
        assert.equal(rendered.slice(0, 50).includes(pattern.form), true, pattern.slug);
        assert.equal(title.includes(SUFFIX), false);
    }
});

test('default phrase titles drop the filler and keep hand-written overrides', () => {
    const phrases = JSON.parse(read('src/content/phrases/phrases.json'));
    const page = read('src/app/phrases/[slug]/page.jsx');
    assert.match(page, /const title = p\.seo\?\.title \|\| titleFor\(p\);/);
    assert.equal(page.includes('What It Means + Examples'), false);
    assert.match(page, /const titleFor = \(p\) => `\$\{p\.roman\.charAt\(0\)\.toUpperCase\(\)\}\$\{p\.roman\.slice\(1\)\} \(\$\{p\.ko\}\) Meaning in Korean`;/);

    const titleFor = (phrase) => `${phrase.roman.charAt(0).toUpperCase()}${phrase.roman.slice(1)} (${phrase.ko}) Meaning in Korean`;
    let fallbacks = 0;
    for (const phrase of phrases) {
        if (phrase.seo?.title) continue;
        fallbacks += 1;
        const title = titleFor(phrase);
        assert.equal(title.includes('What It Means'), false, phrase.slug);
        assert.ok(title.includes(`(${phrase.ko})`), phrase.slug);
        assert.ok(title.length <= 55, `${phrase.slug} is ${title.length}: ${title}`);
        assert.ok(title.length + SUFFIX.length <= 60, phrase.slug);
    }
    assert.ok(phrases.length >= 358, `${phrases.length} phrases`);
    const written = phrases.filter((phrase) => phrase.seo?.title);
    assert.equal(written.length, 80);
    assert.equal(fallbacks, phrases.length - 80);
    for (const phrase of written) {
        assert.ok(phrase.seo.title.length + SUFFIX.length <= 60, `${phrase.slug} title is ${phrase.seo.title.length}`);
        assert.ok(phrase.seo.description && phrase.seo.description.length <= 160, `${phrase.slug} description is ${phrase.seo.description?.length}`);
        assert.ok(phrase.seo.description.includes(phrase.ko), `${phrase.slug} description names ${phrase.ko}`);
    }
});

test('analyzer and K-drama descriptions fit a snippet', () => {
    const korean = read('src/app/korean-sentence-analyzer/page.jsx');
    const japanese = read('src/app/japanese-sentence-analyzer/page.jsx');
    const drama = read('src/content/learn/korean-words-from-kdramas.jsx');
    const koreanDescription = quotedConst(korean, 'DESCRIPTION');
    const japaneseDescription = quotedConst(japanese, 'DESCRIPTION');
    const dramaDescription = drama.match(/description: '([^']*)'/)[1];

    for (const [label, text] of [['korean', koreanDescription], ['japanese', japaneseDescription], ['k-drama', dramaDescription]]) {
        assert.ok(text.length <= 155, `${label} is ${text.length}: ${text}`);
        assert.ok(text.length >= 80, label);
    }
    assert.match(koreanDescription, /dictionary form/);
    assert.match(koreanDescription, /particle/);
    assert.match(japaneseDescription, /reading/);
    assert.match(japaneseDescription, /dictionary form/);
    assert.match(dramaDescription, /daebak/);
    assert.match(dramaDescription, /aigoo/);
    assert.match(dramaDescription, /oppa/);
    assert.match(dramaDescription, /eotteokhae/);
    assert.match(dramaDescription, /K-drama/);
    assert.match(korean, /<Link href="\/analyze">Korean sentence analyzer<\/Link>/);
    assert.match(drama, /phraseForWord\(item\.ko\)/);
    assert.match(drama, /phraseHref\(phrase\)/);
});

test('default share images are 1200x630 and at most 200KB', () => {
    for (const rel of ['public/og-image.png', 'public/twitter-image.png']) {
        const buf = readFileSync(join(appRoot, rel));
        assert.equal(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', rel);
        assert.equal(buf.subarray(12, 16).toString('ascii'), 'IHDR', rel);
        assert.equal(buf.readUInt32BE(16), 1200, rel);
        assert.equal(buf.readUInt32BE(20), 630, rel);
        assert.ok(buf.length <= 200 * KB, `${rel} is ${buf.length} bytes`);
    }
});

test('speak history does not double the title suffix and legal pages are canonical', () => {
    const history = read('src/app/speak/history/layout.jsx');
    assert.match(history, /title: 'Your conversations'/);
    assert.equal(history.includes('| Hanbok'), false);
    // The speak layout sets a string-like title, which would otherwise clear the root template.
    const speak = read('src/app/speak/layout.jsx');
    assert.match(speak, /absolute: 'Speak Korean with an AI Tutor \| Hanbok'/);
    assert.match(speak, /template: '%s \| Hanbok'/);
    assert.match(read('public/privacy-policy.html'), /<link rel="canonical" href="https:\/\/hanbokstudy\.com\/privacy-policy\.html">/);
    assert.match(read('public/terms-of-service.html'), /<link rel="canonical" href="https:\/\/hanbokstudy\.com\/terms-of-service\.html">/);
});
