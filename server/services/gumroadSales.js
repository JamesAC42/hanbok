// Gumroad sales of the printable K-Drama Korean set, sent to us by Gumroad Ping
// (https://gumroad.com/ping): Gumroad POSTs each sale (and each refund) to
// /api/gumroad/ping/<key>, and the daily metrics snapshot counts them, so
// nobody has to refresh the Gumroad dashboard.
//
// What we keep is deliberately small: sale id, product, price, Gumroad's fee,
// country, whether it came through Gumroad Discover, and the tags from the
// product link. Gumroad keeps utm_* tags for its own Links page and left them out
// of the first real ping, so our links also carry plain ones: hb_from (hanbok =
// the site's sale card, email = the workbook email) and hb_page (the word page).
// Buyer names, emails, purchaser ids, card details and custom fields are
// dropped before anything is written.
//
// "test" pings (Gumroad's test button, or the seller buying their own product)
// are stored but never counted as sales.
//
// Security: the <key> in the URL is derived from a server secret, so nobody can
// guess the endpoint; an admin reads the full URL at /api/admin/gumroad/ping-url
// and pastes it into Gumroad (Settings > Advanced > Ping). If Gumroad's ping
// signing is turned on and GUMROAD_PING_SECRET is set in api.env, every ping's
// X-Gumroad-Signature is checked too.
const crypto = require('crypto');

const COLLECTION = 'gumroad_sales';
const MAX_SKEW_SECONDS = 300;
const DAY = 24 * 60 * 60 * 1000;
const KINDS = ['sale', 'refund', 'dispute', 'dispute_won'];

// ---------- endpoint key and signature (pure) ----------

const baseSecret = (env = process.env) =>
    env.GUMROAD_PING_KEY || env.EMAIL_UNSUBSCRIBE_SECRET || env.SESSION_SECRET || null;

// 32 hex characters, stable for as long as the server secret is.
const pingKey = (env = process.env) => {
    const secret = baseSecret(env);
    if (!secret) return null;
    if (env.GUMROAD_PING_KEY) return env.GUMROAD_PING_KEY;
    return crypto.createHmac('sha256', secret).update('gumroad-ping-v1').digest('hex').slice(0, 32);
};

const sameText = (a, b) => {
    const x = Buffer.from(String(a || ''));
    const y = Buffer.from(String(b || ''));
    return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y);
};

const keyMatches = (given, env = process.env) => {
    const key = pingKey(env);
    return !!key && sameText(given, key);
};

const pingUrl = (env = process.env) => {
    const key = pingKey(env);
    if (!key) return null;
    const base = (env.FRONTEND_URL || 'https://hanbokstudy.com').replace(/\/+$/, '');
    return `${base}/api/gumroad/ping/${key}`;
};

// X-Gumroad-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256 of "t." + raw body>
const signatureValid = (rawBody, header, secret, nowMs = Date.now()) => {
    if (!secret || !header) return false;
    const parts = Object.fromEntries(String(header).split(',').map((p) => {
        const i = p.indexOf('=');
        return [p.slice(0, i).trim(), p.slice(i + 1).trim()];
    }));
    const t = parts.t;
    if (!/^\d+$/.test(t || '') || Math.abs(nowMs / 1000 - Number(t)) > MAX_SKEW_SECONDS) return false;
    const expected = crypto.createHmac('sha256', secret).update(`${t}.`).update(rawBody).digest('hex');
    return sameText(expected, parts.v1);
};

// ---------- ping -> record (pure) ----------

const bool = (v) => v === true || v === 'true' || v === '1';
const cents = (v) => {
    const n = parseInt(v, 10);
    return Number.isFinite(n) ? n : null;
};
const short = (v, n = 80) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : null);

const hostOf = (url) => {
    if (!url || typeof url !== 'string') return null;
    try {
        return new URL(url).hostname.replace(/^www\./, '') || null;
    } catch {
        return short(url, 60);
    }
};

// url_params sent as one text value: JSON, or the {'a' : 'b'} form in Gumroad's docs.
const parseParamText = (text) => {
    for (const t of [text, text.replace(/'/g, '"').replace(/=>/g, ':')]) {
        try {
            const o = JSON.parse(t);
            if (o && typeof o === 'object' && !Array.isArray(o)) return o;
        } catch { /* not this form */ }
    }
    return {};
};

// Form fields -> plain object; url_params[utm_source]=x becomes urlParams.utm_source.
const parseForm = (raw) => {
    const fields = {};
    const urlParams = {};
    for (const [k, v] of new URLSearchParams(Buffer.isBuffer(raw) ? raw.toString('utf8') : String(raw || ''))) {
        const m = k.match(/^url_params\[(.+)\]$/);
        if (m) urlParams[m[1]] = v;
        else if (k === 'url_params') Object.assign(urlParams, parseParamText(v));
        else fields[k] = v;
    }
    return { fields, urlParams };
};

// Only what the scorecard needs. Nothing that names or reaches the buyer.
const recordFromPing = ({ fields, urlParams = {} }, now = new Date()) => {
    const saleId = short(fields.sale_id, 64);
    // Gumroad also pings disputes and subscription updates; we keep sales,
    // refunds and disputes, and ignore the rest.
    const kind = fields.resource_name || 'sale';
    if (!saleId || !KINDS.includes(kind)) return null;
    const at = new Date(fields.sale_timestamp || now);
    const param = (k) => short(urlParams[k], 60);
    const utm = (k) => param(`utm_${k}`);
    return {
        _id: `${saleId}:${kind}`,
        saleId,
        kind,
        at: Number.isNaN(at.getTime()) ? now : at,
        product: short(fields.product_permalink, 80),
        productName: short(fields.product_name, 120),
        priceCents: cents(fields.price),
        feeCents: cents(fields.gumroad_fee),
        quantity: cents(fields.quantity) || 1,
        refunded: bool(fields.refunded),
        test: bool(fields.test),
        discover: bool(fields.discover_fee_charged),
        country: short(fields.ip_country, 60),
        offerCode: short(fields.offer_code, 40),
        source: param('hb_from') || utm('source'),
        medium: utm('medium'),
        campaign: utm('campaign'),
        content: param('hb_page') || utm('content'),
        // Names only: shows which link tags Gumroad passes on.
        paramNames: Object.keys(urlParams).slice(0, 12).map((k) => k.slice(0, 40)),
        referrerHost: hostOf(fields.referrer),
        receivedAt: now,
    };
};

// ---------- scorecard numbers (pure) ----------

// New York days, the way James reads the 9 AM line.
const NY = 'America/New_York';
const nyDay = (date) => new Intl.DateTimeFormat('en-CA', { timeZone: NY, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(date));

const tally = (rows, keyOf) => {
    const out = {};
    for (const r of rows) {
        const k = keyOf(r) || '(none)';
        out[k] = out[k] || { sales: 0, grossCents: 0 };
        out[k].sales += 1;
        out[k].grossCents += r.priceCents || 0;
    }
    return out;
};

// The site only links to Gumroad from the sale card, so a sale referred by
// hanbokstudy.com with no tag came from the card too.
const SITE_HOST = 'hanbokstudy.com';
const sourceOf = (d) => d.source || (d.discover ? 'gumroad_discover' : null)
    || (d.referrerHost === SITE_HOST ? 'hanbok' : d.referrerHost);
const isSample = (d) => /(^|\/)kdrama-korean-sample$/.test(d.product || '');

const summarize = (docs, now = new Date()) => {
    const real = docs.filter((d) => !d.test);
    const refundIds = new Set(real.filter((d) => d.kind === 'refund').map((d) => d.saleId));
    // A paid sale has a price (it includes any tip). $0 rows are counted apart so
    // they never inflate sales: Gumroad pings each of the set's four PDFs as its
    // own $0 row, and a free sample download is a $0 row for the sample.
    const all = real.filter((d) => d.kind === 'sale');
    const sales = all.filter((d) => (d.priceCents || 0) > 0);
    const within = (rows, days) => rows.filter((d) => now - new Date(d.at) < days * DAY);
    const money = (rows) => ({
        grossCents: rows.reduce((s, r) => s + (r.priceCents || 0), 0),
        gumroadFeeCents: rows.reduce((s, r) => s + (r.feeCents || 0), 0),
    });
    const fromCard = sales.filter((d) => sourceOf(d) === 'hanbok');
    const last30 = within(sales, 30);
    const latest = (dates) => dates.reduce((m, d) => (d && (!m || new Date(d) > m) ? new Date(d) : m), null);
    return {
        sales: { total: sales.length, '1d': within(sales, 1).length, '7d': within(sales, 7).length, '30d': last30.length },
        zeroPriceRows: all.length - sales.length,
        sampleDownloads: all.filter(isSample).length,
        refunds: { total: refundIds.size, refundedSales: sales.filter((d) => d.refunded || refundIds.has(d.saleId)).length },
        disputes: real.filter((d) => d.kind === 'dispute').length,
        money: { total: money(sales), '7d': money(within(sales, 7)), '30d': money(last30) },
        byProduct: tally(sales, (d) => d.product),
        // Where buyers came from, last 30 days: the link's hb_from or utm_source
        // (hanbok = our sale card, email = the workbook email; discord, x, reddit
        // from posts), then Gumroad Discover, then the referring site.
        bySource30d: tally(last30, sourceOf),
        // Sales from the site's sale card, and which page the click came from (hb_page).
        cardSales: { total: fromCard.length, '7d': within(fromCard, 7).length, '30d': within(fromCard, 30).length },
        cardPages30d: tally(within(fromCard, 30), (d) => d.content),
        byCountry30d: tally(last30, (d) => d.country),
        // Paid sales per New York day, last 30 days: { 'YYYY-MM-DD': { sales, grossCents } }.
        byDay30d: tally(last30, (d) => nyDay(d.at)),
        lastSaleAt: latest(sales.map((d) => d.at)),
        // Proves the ping is wired up even before the first real sale.
        lastPingAt: latest(docs.map((d) => d.receivedAt)),
        testPings: docs.length - real.length,
    };
};

// The admin page that shows the ping URL (it holds the secret key, so it is
// only shown to a signed-in admin, never put in chat or in the repo).
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const setupPage = ({ url, signatureOn, printables: p }) => `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Gumroad sales ping</title>
<style>
body{font:16px/1.5 system-ui,sans-serif;max-width:680px;margin:0 auto;padding:24px 18px;color:#1d1d1f}
h1{font-size:22px;margin:0 0 12px}ol{padding-left:22px}li{margin:6px 0}
.url{display:block;margin:14px 0;padding:12px;border:1px solid #d0d0d6;border-radius:10px;background:#f6f6f8;font:14px/1.4 ui-monospace,monospace;word-break:break-all}
button{font:inherit;padding:10px 16px;border:0;border-radius:10px;background:#1d1d1f;color:#fff;cursor:pointer}
dl{display:grid;grid-template-columns:auto 1fr;gap:4px 14px;margin:22px 0 0}dt{color:#6e6e73}dd{margin:0}
</style></head><body>
<h1>Gumroad sales ping</h1>
<p>Gumroad sends each sale here, and the daily numbers count it. Keep this link private.</p>
<code class="url" id="u">${esc(url)}</code>
<button type="button" id="copy">Copy link</button>
<ol>
<li>Open gumroad.com/settings/advanced.</li>
<li>Paste the link into <b>Ping endpoint</b> and press <b>Update settings</b>.</li>
<li>Press <b>Send test ping to URL</b>, then reload this page: "Last ping" should show a time.</li>
</ol>
<dl>
<dt>Last ping</dt><dd>${p.lastPingAt ? esc(p.lastPingAt.toISOString()) : 'none yet'}</dd>
<dt>Test pings</dt><dd>${p.testPings} (never counted as sales)</dd>
<dt>Sales counted</dt><dd>${p.sales.total}</dd>
<dt>Signature check</dt><dd>${signatureOn ? 'on' : 'off (optional)'}</dd>
</dl>
<script>document.getElementById('copy').addEventListener('click',function(){navigator.clipboard.writeText(document.getElementById('u').textContent);this.textContent='Copied';});</script>
</body></html>`;

// ---------- DB + HTTP ----------

const getDb = () => require('../database').getDb();

const savePing = async (db, record) => {
    const col = db.collection(COLLECTION);
    await col.updateOne({ _id: record._id }, { $setOnInsert: record }, { upsert: true });
    if (record.kind === 'refund') {
        await col.updateOne({ _id: `${record.saleId}:sale` }, { $set: { refunded: true } });
    }
};

const buildPrintables = async (db, now = new Date()) => {
    const docs = await db.collection(COLLECTION)
        .find({}, { projection: { _id: 0 } })
        .sort({ at: -1 })
        .limit(5000)
        .toArray();
    return summarize(docs, now);
};

// POST /api/gumroad/ping/:key with the raw form body (express.raw).
const handlePing = async (req, res, { env = process.env, db, now = new Date() } = {}) => {
    if (!keyMatches(req.params.key, env)) return res.status(404).end();
    const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.from(String(req.body || ''));
    const secret = env.GUMROAD_PING_SECRET;
    if (secret && !signatureValid(raw, req.get ? req.get('x-gumroad-signature') : null, secret, now.getTime())) {
        // 4xx is not retried by Gumroad: a bad signature is dropped, not stored.
        console.warn('Gumroad ping: bad or missing signature');
        return res.status(400).end();
    }
    const record = recordFromPing(parseForm(raw), now);
    try {
        if (!record) {
            // A ping we don't count (no sale id, or a subscription update): only
            // note that one arrived, so the setup page can show the link works.
            await (db || getDb()).collection(COLLECTION).updateOne(
                { _id: 'other-ping' }, { $set: { kind: 'other', test: true, receivedAt: now } }, { upsert: true });
            return res.status(200).end();
        }
        await savePing(db || getDb(), record);
        if (!record.test) console.log(`Gumroad ${record.kind}: ${record.product} ${record.priceCents}c source=${record.source || '-'}`);
        return res.status(200).end();
    } catch (error) {
        console.error('Gumroad ping save failed:', error.message);
        return res.status(500).end(); // retried by Gumroad
    }
};

module.exports = {
    COLLECTION, nyDay, pingKey, keyMatches, pingUrl, signatureValid, parseForm, recordFromPing,
    summarize, savePing, buildPrintables, handlePing, setupPage,
};
