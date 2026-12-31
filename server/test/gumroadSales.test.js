const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');

process.env.MONGODB_DB = process.env.MONGODB_DB || 'test';

const {
    pingKey, keyMatches, pingUrl, signatureValid, parseForm, recordFromPing, summarize, handlePing,
} = require('../services/gumroadSales');
const { printablesFrom, nyMidnight } = require('../controllers/admin/snapshot');

const ENV = { SESSION_SECRET: 'session-secret', FRONTEND_URL: 'https://hanbokstudy.com' };
const NOW = new Date('2026-12-28T12:00:00Z');

// A sale ping as Gumroad sends it (form-encoded), with the buyer's details in it.
const body = (o = {}) => new URLSearchParams({
    seller_id: 'seller', product_id: 'prod==', product_name: 'K-Drama Korean Set', product_permalink: 'kdrama-korean-set',
    short_product_id: 'qwpsm', sale_id: 'sale-1', sale_timestamp: '2026-12-27T15:00:00Z', order_number: '123',
    email: 'buyer@example.com', full_name: 'Mina Park', purchaser_id: 'p-99', price: '900', gumroad_fee: '146',
    currency: 'usd', quantity: '1', refunded: 'false', test: 'false', discover_fee_charged: 'false',
    ip_country: 'United States', referrer: 'https://hanbokstudy.com/phrases/oppa', resource_name: 'sale',
    'url_params[utm_source]': 'hanbok', 'url_params[utm_medium]': 'card', 'url_params[utm_campaign]': 'kdrama_wb',
    'url_params[utm_content]': 'oppa', 'custom_fields[Name]': 'Mina', ...o,
}).toString();

const fakeRes = () => {
    const res = { statusCode: null };
    res.status = (c) => { res.statusCode = c; return res; };
    res.end = () => res;
    return res;
};
const fakeDb = () => {
    const docs = new Map();
    return {
        docs,
        collection: () => ({
            updateOne: async (filter, update, opts = {}) => {
                const cur = docs.get(filter._id);
                if (!cur && opts.upsert) docs.set(filter._id, { ...update.$setOnInsert, ...update.$set });
                else if (cur && update.$set) Object.assign(cur, update.$set);
            },
        }),
    };
};
const ping = async ({ raw = body(), key = pingKey(ENV), env = ENV, headers = {}, db = fakeDb() } = {}) => {
    const res = fakeRes();
    await handlePing({ params: { key }, body: Buffer.from(raw), get: (h) => headers[h.toLowerCase()] }, res, { env, db, now: NOW });
    return { status: res.statusCode, db };
};

test('the ping URL carries a stable secret key; wrong keys get a 404', async () => {
    const key = pingKey(ENV);
    assert.match(key, /^[0-9a-f]{32}$/);
    assert.equal(pingKey(ENV), key);
    assert.notEqual(pingKey({ SESSION_SECRET: 'other' }), key);
    assert.equal(pingKey({}), null);
    assert.equal(pingUrl(ENV), `https://hanbokstudy.com/api/gumroad/ping/${key}`);
    assert.equal(keyMatches(key, ENV), true);
    assert.equal(keyMatches(key.slice(0, 31), ENV), false);
    assert.equal(keyMatches('', ENV), false);
    assert.equal((await ping({ key: 'nope' })).status, 404);
});

test('keeps no buyer details: no name, email, purchaser id or custom fields', () => {
    const r = recordFromPing(parseForm(body()), NOW);
    const text = JSON.stringify(r);
    for (const pii of ['buyer@example.com', 'Mina', 'p-99', '123']) assert.equal(text.includes(pii), false, pii);
    assert.deepEqual(
        { id: r._id, product: r.product, price: r.priceCents, fee: r.feeCents, source: r.source, content: r.content, ref: r.referrerHost, test: r.test },
        { id: 'sale-1:sale', product: 'kdrama-korean-set', price: 900, fee: 146, source: 'hanbok', content: 'oppa', ref: 'hanbokstudy.com', test: false },
    );
    assert.equal(r.at.toISOString(), '2026-12-27T15:00:00.000Z');
    assert.equal(recordFromPing(parseForm('price=900'), NOW), null);
    assert.equal(recordFromPing(parseForm(body({ resource_name: 'cancellation' })), NOW), null);
    assert.equal(recordFromPing(parseForm(body({ resource_name: 'dispute' })), NOW)._id, 'sale-1:dispute');
    assert.equal(recordFromPing(parseForm(body({ resource_name: '' })), NOW).kind, 'sale');
});

test('a sale is stored once even when Gumroad sends it twice; a refund marks it', async () => {
    const db = fakeDb();
    assert.equal((await ping({ db })).status, 200);
    assert.equal((await ping({ db, raw: body({ retry_count: '1', price: '1' }) })).status, 200);
    assert.equal(db.docs.size, 1);
    assert.equal(db.docs.get('sale-1:sale').priceCents, 900);
    await ping({ db, raw: body({ resource_name: 'refund', refunded: 'true' }) });
    assert.equal(db.docs.size, 2);
    assert.equal(db.docs.get('sale-1:sale').refunded, true);
});

test('a ping with no sale (a bare test ping) only notes that a ping arrived', async () => {
    const db = fakeDb();
    assert.equal((await ping({ db, raw: 'test=true&seller_id=x' })).status, 200);
    const doc = db.docs.get('other-ping');
    assert.equal(doc.test, true);
    const s = summarize([...db.docs.values()], NOW);
    assert.equal(s.sales.total, 0);
    assert.equal(s.testPings, 1);
    assert.equal(s.lastPingAt.toISOString(), NOW.toISOString());
});

test('signature: checked only when GUMROAD_PING_SECRET is set', async () => {
    const secret = 'ping-secret';
    const raw = body();
    const t = Math.floor(NOW.getTime() / 1000);
    const sign = (ts, payload = raw) => `t=${ts},v1=${crypto.createHmac('sha256', secret).update(`${ts}.${payload}`).digest('hex')}`;
    assert.equal(signatureValid(Buffer.from(raw), sign(t), secret, NOW.getTime()), true);
    assert.equal(signatureValid(Buffer.from(raw), sign(t, raw + 'x'), secret, NOW.getTime()), false);
    assert.equal(signatureValid(Buffer.from(raw), sign(t - 301), secret, NOW.getTime()), false);
    assert.equal(signatureValid(Buffer.from(raw), 'garbage', secret, NOW.getTime()), false);
    const env = { ...ENV, GUMROAD_PING_SECRET: secret };
    assert.equal((await ping({ env, headers: { 'x-gumroad-signature': sign(t) } })).status, 200);
    assert.equal((await ping({ env })).status, 400);
    assert.equal((await ping({ env, headers: { 'x-gumroad-signature': sign(t - 1000) } })).status, 400);
});

test('a failed save answers 500 so Gumroad retries', async () => {
    const db = { collection: () => ({ updateOne: async () => { throw new Error('down'); } }) };
    const res = fakeRes();
    const orig = console.error;
    console.error = () => {};
    await handlePing({ params: { key: pingKey(ENV) }, body: Buffer.from(body()), get: () => undefined }, res, { env: ENV, db, now: NOW });
    console.error = orig;
    assert.equal(res.statusCode, 500);
});

test('summary: test pings and $0 rows are not sales; sources, card pages and money add up', () => {
    const rec = (o) => recordFromPing(parseForm(body(o)), NOW);
    const docs = [
        rec({ sale_id: 'a' }),
        rec({ sale_id: 'b', 'url_params[utm_content]': 'saranghae', sale_timestamp: '2026-12-20T00:00:00Z' }),
        rec({ sale_id: 'c', 'url_params[utm_source]': 'discord', 'url_params[utm_content]': '', referrer: '' }),
        rec({ sale_id: 'd', 'url_params[utm_source]': '', discover_fee_charged: 'true', product_permalink: 'kdrama-workbook', price: '1900', gumroad_fee: '290' }),
        rec({ sale_id: 'e', 'url_params[utm_source]': '', referrer: 'https://www.reddit.com/r/Korean/' }),
        rec({ sale_id: 'old', sale_timestamp: '2026-11-01T00:00:00Z' }),
        rec({ sale_id: 'own', test: 'true' }),
        rec({ sale_id: 'zero', price: '0', product_permalink: 'hangul-writing-pack' }),
        rec({ sale_id: 'e', resource_name: 'refund', refunded: 'true' }),
        rec({ sale_id: 'a', resource_name: 'dispute' }),
    ];
    const s = summarize(docs, NOW);
    assert.deepEqual(s.sales, { total: 6, '1d': 4, '7d': 4, '30d': 5 });
    assert.equal(s.zeroPriceRows, 1);
    assert.equal(s.testPings, 1);
    assert.deepEqual(s.refunds, { total: 1, refundedSales: 1 });
    assert.equal(s.disputes, 1);
    assert.deepEqual(s.money['30d'], { grossCents: 900 * 4 + 1900, gumroadFeeCents: 146 * 4 + 290 });
    assert.deepEqual(s.byProduct['kdrama-workbook'], { sales: 1, grossCents: 1900 });
    assert.deepEqual(Object.keys(s.bySource30d).sort(), ['discord', 'gumroad_discover', 'hanbok', 'reddit.com']);
    assert.equal(s.bySource30d.hanbok.sales, 2);
    assert.deepEqual(s.cardSales, { total: 3, '7d': 1, '30d': 2 });
    assert.deepEqual(Object.keys(s.cardPages30d).sort(), ['oppa', 'saranghae']);
    assert.equal(s.lastSaleAt.toISOString(), '2026-12-27T15:00:00.000Z');
    assert.equal(s.lastPingAt.toISOString(), NOW.toISOString());
    assert.equal(JSON.stringify(s).includes('buyer@example.com'), false);
});

// The first real sale (Dec 31): referred by the site, no url_params, and one $0
// ping for each PDF in the set.
const untagged = (o = {}) => {
    const p = new URLSearchParams(body(o));
    for (const k of [...p.keys()]) if (k.startsWith('url_params')) p.delete(k);
    return p.toString();
};

test('a sale with no tags but referred by the site is a card sale; bundle rows are not sample downloads', () => {
    const rec = (raw) => recordFromPing(parseForm(raw), NOW);
    const link = (slug) => `https://hanbokmaster.gumroad.com/l/${slug}`;
    const docs = [
        rec(untagged({ sale_id: 's', price: '1080', product_permalink: link('kdrama-korean-set'), referrer: 'https://hanbokstudy.com/' })),
        ...['kdrama-workbook', 'hangul-writing-pack', 'kdrama-flashcards', 'korean-wall-charts']
            .map((slug) => rec(untagged({ sale_id: slug, price: '0', product_permalink: link(slug) }))),
        rec(untagged({ sale_id: 'free', price: '0', product_permalink: link('kdrama-korean-sample') })),
    ];
    const s = summarize(docs, NOW);
    assert.equal(s.sales.total, 1);
    assert.equal(s.zeroPriceRows, 5);
    assert.equal(s.sampleDownloads, 1);
    assert.deepEqual(s.bySource30d, { hanbok: { sales: 1, grossCents: 1080 } });
    assert.equal(s.cardSales.total, 1);
    assert.deepEqual(docs[0].paramNames, []);
});

test('plain hb_ tags name the source and page, in any form Gumroad sends url_params', () => {
    const tags = { hb_from: 'email', hb_page: 'oppa' };
    const forms = [
        new URLSearchParams({ 'url_params[hb_from]': 'email', 'url_params[hb_page]': 'oppa' }).toString(),
        new URLSearchParams({ url_params: JSON.stringify(tags) }).toString(),
        new URLSearchParams({ url_params: "{'hb_from' : 'email', 'hb_page' : 'oppa'}" }).toString(),
    ];
    for (const form of forms) {
        const r = recordFromPing(parseForm(`${untagged({ referrer: '' })}&${form}`), NOW);
        assert.deepEqual([r.source, r.content, r.paramNames], ['email', 'oppa', ['hb_from', 'hb_page']], form);
        assert.equal(summarize([r], NOW).bySource30d.email.sales, 1);
    }
    assert.deepEqual(parseForm('url_params=garbage').urlParams, {});
});

test('summary before any ping says so', () => {
    const s = summarize([], NOW);
    assert.equal(s.sales.total, 0);
    assert.equal(s.lastPingAt, null);
});

test('snapshot funnel: card views, clicks and card sales', () => {
    const p = summarize([recordFromPing(parseForm(body()), NOW)], NOW);
    const week = { events: [{ label: 'workbook_card_view', value: 400 }, { label: 'workbook_card_click', value: 10 }] };
    const out = printablesFrom(p, week, null);
    assert.deepEqual(out.funnel['7d'], { cardViews: 400, cardClicks: 10, sampleClicks: null, cardSales: 1, clickRate: 2.5, buyRate: 10 });
    assert.deepEqual(out.funnel['30d'], { cardViews: null, cardClicks: null, sampleClicks: null, cardSales: 1, clickRate: null, buyRate: null });
});

test('snapshot funnel uses the per-event totals, so a rare click is not lost', () => {
    const p = summarize([recordFromPing(parseForm(body()), NOW)], NOW);
    // The top-100 traffic list has the views but has cut the single click.
    const week = { events: [{ label: 'workbook_card_view', value: 345 }] };
    const cardTotals = { '7d': { views: 345, clicks: 1, sampleClicks: 0 }, '30d': { views: 345, clicks: 1, sampleClicks: 0 } };
    const out = printablesFrom(p, week, week, { now: NOW, cardTotals });
    assert.deepEqual(out.funnel['7d'], { cardViews: 345, cardClicks: 1, sampleClicks: 0, cardSales: 1, clickRate: 0.3, buyRate: 100 });
    assert.equal(printablesFrom(p, week, week, { now: NOW }).funnel['7d'].cardClicks, null);
});

test('days: the last 7 New York days with card views, clicks and sales', () => {
    // 15:00Z Dec 27 is 10 AM in New York; 03:00Z Dec 28 is still Dec 27 there.
    const docs = [
        recordFromPing(parseForm(body({ sale_id: 'x' })), NOW),
        recordFromPing(parseForm(body({ sale_id: 'y', sale_timestamp: '2026-12-28T03:00:00Z' })), NOW),
        recordFromPing(parseForm(body({ sale_id: 'z', sale_timestamp: '2026-12-28T06:00:00Z' })), NOW),
    ];
    const p = summarize(docs, NOW);
    assert.deepEqual(p.byDay30d['2026-12-27'], { sales: 2, grossCents: 1800 });
    const start = nyMidnight(new Date('2026-12-22T12:00:00Z'));
    assert.equal(start.toISOString(), '2026-12-22T05:00:00.000Z');
    assert.equal(nyMidnight(new Date('2026-07-04T12:00:00Z')).toISOString(), '2026-07-04T04:00:00.000Z');
    const bucket = (d, count) => ({ from: new Date(start.getTime() + d * 86400000), count });
    const cardDays = { views: [0, 1, 2, 3, 4, 5, 6].map((d) => bucket(d, 10 + d)), clicks: [bucket(5, 2)], sampleClicks: [bucket(5, 1)] };
    const days = printablesFrom(p, null, null, { now: NOW, cardDays }).days;
    assert.equal(days.length, 7);
    assert.deepEqual(days.map((d) => d.day), ['2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28']);
    assert.deepEqual(days[5], { day: '2026-12-27', cardViews: 15, cardClicks: 2, sampleClicks: 1, sales: 2, grossCents: 1800 });
    assert.deepEqual(days[6], { day: '2026-12-28', cardViews: 16, cardClicks: null, sampleClicks: null, sales: 1, grossCents: 900 });
    const noUmami = printablesFrom(p, null, null, { now: NOW }).days;
    assert.equal(noUmami[5].cardViews, null);
    assert.equal(noUmami[5].sales, 2);
});
