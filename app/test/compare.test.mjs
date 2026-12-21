import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { competitors, ROWS, KINDS, LANG_LABEL, ONE_LINER, tableRows } from '../src/content/compare/index.js';
import { PLAN_PRICES } from '../src/lib/plans.js';
import { homeJsonLd } from '../src/lib/structuredData.js';

const appRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(appRoot, rel), 'utf8');
const SUFFIX = ' | Hanbok';

const strings = (value) => {
    if (typeof value === 'string') return [value];
    if (Array.isArray(value)) return value.flatMap(strings);
    if (value && typeof value === 'object') return Object.values(value).flatMap(strings);
    return [];
};

test('every comparison page has the parts the template renders', () => {
    const slugs = new Set();
    const rowKeys = new Set(ROWS.map((r) => r.key));
    const kinds = new Set(KINDS.map((k) => k.key));
    for (const c of competitors) {
        assert.match(c.slug, /^[a-z0-9-]+$/, c.slug);
        assert.ok(!slugs.has(c.slug), `duplicate ${c.slug}`);
        slugs.add(c.slug);
        assert.ok(LANG_LABEL[c.lang], `${c.slug} lang`);
        assert.ok(kinds.has(c.kind), `${c.slug} kind`);
        for (const key of ['name', 'site', 'summary', 'bestFor', 'h1', 'lead', 'together']) {
            assert.ok(c[key], `${c.slug} ${key}`);
        }
        for (const key of ['pickThem', 'pickUs', 'theyWin', 'weWin', 'faq', 'sources']) {
            assert.ok(c[key].length >= 2, `${c.slug} needs at least 2 ${key}`);
        }
        for (const key of Object.keys(c.rows)) assert.ok(rowKeys.has(key), `${c.slug} unknown row ${key}`);
        assert.ok(tableRows(c).length >= 8, `${c.slug} table is too short`);
        for (const src of c.sources) assert.match(src.url, /^https:\/\//, `${c.slug} source ${src.label}`);
    }
});

test('comparison titles and descriptions fit a search snippet', () => {
    for (const c of competitors) {
        assert.ok((c.seo.title + SUFFIX).length <= 62, `${c.slug} title is ${(c.seo.title + SUFFIX).length}`);
        assert.ok(c.seo.description.length <= 155, `${c.slug} description is ${c.seo.description.length}`);
    }
});

test('comparison copy has no em dashes', () => {
    for (const c of competitors) {
        for (const text of strings(c)) assert.ok(!text.includes('—'), `${c.slug}: ${text}`);
    }
});

test('Hanbok prices in the comparison table match the plan prices', () => {
    const price = ROWS.find((r) => r.key === 'price').us;
    // Basic is no longer sold (BASIC_FOR_SALE), so the table names Plus only.
    assert.ok(!price.includes('Basic'), price);
    assert.ok(price.includes(`$${PLAN_PRICES.plus.monthly} a month`), price);
    assert.ok(price.includes(`$${PLAN_PRICES.plus.yearly} a year`), price);
});

test('the one-line description is the same everywhere it appears', () => {
    const readme = readFileSync(join(appRoot, '..', 'README.md'), 'utf8');
    assert.ok(readme.includes(ONE_LINER), 'README');
    const org = homeJsonLd([]).find((node) => node['@type'] === 'Organization');
    assert.equal(org.description, ONE_LINER);
    assert.match(read('src/app/llms.txt/route.js'), /`> \$\{ONE_LINER\}`/);
    assert.match(read('src/app/about/page.jsx'), /\{ONE_LINER\}/);
});

test('every comparison page is in the sitemap and llms.txt', () => {
    assert.match(read('src/app/sitemap.js'), /competitors\.map/);
    assert.match(read('src/app/sitemap.js'), /'\/alternatives'/);
    assert.match(read('src/app/llms.txt/route.js'), /competitors\.map/);
});
