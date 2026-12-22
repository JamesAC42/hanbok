// Who to ask to test the Android app (Google Play closed test, Dec 2026).
// Google wants at least 12 testers opted in for 14 days before the app can go
// public, and our test isn't offered in the EU/EEA. This finds signed-in
// accounts we've seen on an Android phone that we can email.
//
// How we know someone uses Android, strongest first:
//   seen       opened the site signed in on an Android phone or the Play app
//              (users.devices, recorded by utils/devices.js from Dec 22 2026)
//   app        an install card or app event sent from Android
//              (app_install_events), tied to the account by userId, or by the
//              browser's visitor id when they signed in on that browser later
//   survey     picked Android on the Oct to Dec app survey (app_survey)
//   googlePay  their paid plan's card is in Google Pay (weaker: Google Pay
//              works in Chrome on a computer too)
//
// Left out: unverified email sign-ups, marketing opt-outs, admin and test
// accounts. Deleted accounts are already gone from users. EU/EEA comes from
// the paying card's country, else the country we saw them in, else the
// browser's time zone; unknown stays unknown.
//
// Used by the admin Surveys tab (controllers/admin/androidTesters.js) and as a
// read-only command on the server that prints the list and a line to paste
// into BCC:
//   docker compose exec -T api node lib/androidTesters.js [--days 30] [--unknown]
// or, before this file is deployed, piped from GitHub:
//   curl -fsSL <raw url> | docker compose exec -T api node - [--unknown]
// So it only requires npm packages, never our own files, except lib/adminEmails
// (already on the server) when run as a command.

const DAY = 24 * 60 * 60 * 1000;

// ---------- pure helpers ----------

const EEA_COUNTRIES = new Set([
    'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE',
    'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE',
    'IS', 'LI', 'NO',
]);

// Time zones inside the EU/EEA. Europe/London, Zurich, Istanbul, Kyiv and the
// like are outside it.
const EEA_TIME_ZONES = new Set([
    'Europe/Vienna', 'Europe/Brussels', 'Europe/Sofia', 'Europe/Zagreb', 'Europe/Nicosia',
    'Asia/Nicosia', 'Asia/Famagusta', 'Europe/Prague', 'Europe/Copenhagen', 'Europe/Tallinn',
    'Europe/Helsinki', 'Europe/Mariehamn', 'Europe/Paris', 'Europe/Berlin', 'Europe/Busingen',
    'Europe/Athens', 'Europe/Budapest', 'Europe/Dublin', 'Europe/Rome', 'Europe/Riga',
    'Europe/Vilnius', 'Europe/Luxembourg', 'Europe/Malta', 'Europe/Amsterdam', 'Europe/Warsaw',
    'Europe/Lisbon', 'Atlantic/Madeira', 'Atlantic/Azores', 'Europe/Bucharest',
    'Europe/Bratislava', 'Europe/Ljubljana', 'Europe/Madrid', 'Africa/Ceuta', 'Atlantic/Canary',
    'Europe/Stockholm', 'Atlantic/Reykjavik', 'Europe/Vaduz', 'Europe/Oslo', 'Arctic/Longyearbyen',
]);

// android | ios | desktop, or null with no user agent. The Play app is Chrome
// on Android underneath, so it reads as android.
const platformFromUserAgent = (ua) => {
    if (typeof ua !== 'string' || !ua.trim()) return null;
    if (/Android/i.test(ua)) return 'android';
    if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
    return 'desktop';
};

const COUNTRY = /^[A-Z]{2}$/;
// Codes that aren't a place (Cloudflare uses XX for unknown, T1 for Tor)
const NOT_A_PLACE = new Set(['XX', 'T1', 'EU', 'AP']);
const countryCode = (value) => {
    const code = typeof value === 'string' ? value.trim().toUpperCase() : '';
    return COUNTRY.test(code) && !NOT_A_PLACE.has(code) ? code : null;
};

// Where someone is, as far as we can tell. eea is true, false or null (unknown).
const regionOf = ({ cardCountry, country, timeZone } = {}) => {
    const card = countryCode(cardCountry);
    if (card) return { country: card, timeZone: null, eea: EEA_COUNTRIES.has(card), from: 'card' };
    const seen = countryCode(country);
    if (seen) return { country: seen, timeZone: null, eea: EEA_COUNTRIES.has(seen), from: 'seen' };
    if (typeof timeZone === 'string' && timeZone.includes('/')) {
        return { country: null, timeZone, eea: EEA_TIME_ZONES.has(timeZone), from: 'timeZone' };
    }
    return { country: null, timeZone: null, eea: null, from: null };
};

const TEST_EMAIL = /@(example\.(com|org|net)|test\.com)$|\.(test|invalid|local)$/i;

// Why we wouldn't email this account, or null if we can.
const skipReason = (user, adminEmails = []) => {
    const email = typeof user?.email === 'string' ? user.email.trim().toLowerCase() : '';
    if (!email || !email.includes('@')) return 'noEmail';
    if (adminEmails.includes(email)) return 'admin';
    if (TEST_EMAIL.test(email)) return 'test';
    if (!user.googleId && user.verified === false) return 'unverified';
    if (user.emailPrefs && user.emailPrefs.marketing === false) return 'unsubscribed';
    return null;
};

const planOf = (user, now = new Date()) => {
    if (user.lifetime?.purchasedAt) return 'Plus lifetime';
    const name = user.tier === 2 ? 'Plus' : user.tier === 1 ? 'Basic' : 'Free';
    const sub = user.subscription || {};
    if (sub.stripeSubscriptionId && sub.status === 'trialing') return `${name === 'Free' ? 'Plus' : name} trial`;
    const trial = user.autoTrial;
    if (trial && !trial.expiredAt && !sub.stripeSubscriptionId && trial.endsAt && new Date(trial.endsAt) > now) {
        return 'Plus trial (no card)';
    }
    return name;
};

const key = (id) => (id === null || id === undefined ? null : String(id));
const latest = (...dates) => dates
    .map((d) => (d instanceof Date || typeof d === 'string' || typeof d === 'number' ? new Date(d) : null))
    .filter((d) => d && !Number.isNaN(d.getTime()))
    .sort((a, b) => b - a)[0] || null;

// Which accounts we've seen on which phone, from install events and survey
// answers. A browser's visitor id ties signed-out rows to every account that
// later signed in on that browser.
// Returns Map(userId string -> { android: { app, survey }, ios: bool }).
const phoneEvidence = ({ installRows = [], surveyRows = [] } = {}) => {
    const accountsOfVisitor = new Map();
    for (const row of [...installRows, ...surveyRows]) {
        const uid = key(row.userId);
        if (!row.visitorId || !uid) continue;
        if (!accountsOfVisitor.has(row.visitorId)) accountsOfVisitor.set(row.visitorId, new Set());
        accountsOfVisitor.get(row.visitorId).add(uid);
    }
    const accountsOf = (row) => {
        const uid = key(row.userId);
        if (uid) return [uid];
        return [...(accountsOfVisitor.get(row.visitorId) || [])];
    };
    const out = new Map();
    const entry = (uid) => {
        if (!out.has(uid)) out.set(uid, { android: { app: null, survey: false }, ios: false });
        return out.get(uid);
    };
    for (const row of installRows) {
        for (const uid of accountsOf(row)) {
            if (row.platform === 'android') {
                // The latest Android event's time, or true when rows carry none
                const e = entry(uid).android;
                const at = latest(row.at);
                e.app = at ? latest(e.app instanceof Date ? e.app : null, at) : (e.app || true);
            }
            if (row.platform === 'ios') entry(uid).ios = true;
        }
    }
    for (const row of surveyRows) {
        for (const uid of accountsOf(row)) {
            if (row.platform === 'android') entry(uid).android.survey = true;
            if (row.platform === 'iphone') entry(uid).ios = true;
        }
    }
    return out;
};

const EVIDENCE_ORDER = ['seen', 'app', 'survey', 'googlePay'];

// Pure: the two lists. `android` = accounts with any Android sign; `unknown`
// = accounts active in the window with no phone sign at all (for an email
// that asks "if you use an Android phone"). Both include EU/EEA rows marked
// eea: true, so the page can show them; the BCC lines leave them out.
const buildAndroidTesters = ({
    users = [], installRows = [], surveyRows = [], cards = new Map(), lastActive = new Map(),
    activeIds = new Set(), adminEmails = [], now = new Date(), days = 30,
} = {}) => {
    const evidence = phoneEvidence({ installRows, surveyRows });
    const since = new Date(now.getTime() - days * DAY);
    const admins = adminEmails.map((e) => String(e).toLowerCase());
    const android = [];
    const unknown = [];
    const skipped = { android: {}, unknown: {} };
    const bump = (list, reason) => { skipped[list][reason] = (skipped[list][reason] || 0) + 1; };

    for (const user of users) {
        const uid = key(user.userId);
        const ev = evidence.get(uid);
        const devices = user.devices || {};
        const card = cards.get(key(user.subscription?.customerId)) || {};
        const signs = [];
        if (devices.android) signs.push('seen');
        if (ev?.android.app) signs.push('app');
        if (ev?.android.survey) signs.push('survey');
        if (card.wallet === 'google_pay') signs.push('googlePay');
        const knownIos = !!(devices.ios || ev?.ios || card.wallet === 'apple_pay');
        const active = latest(lastActive.get(uid), devices.android, devices.ios, devices.desktop,
            ev?.android.app instanceof Date ? ev.android.app : null);

        let list = null;
        if (signs.length) list = 'android';
        else if (!knownIos && (activeIds.has(uid) || (active && active >= since))) list = 'unknown';
        if (!list) continue;

        const reason = skipReason(user, admins);
        if (reason) { bump(list, reason); continue; }

        const region = regionOf({ cardCountry: card.country, country: devices.country, timeZone: devices.timeZone || user.timeZone });
        const row = {
            userId: user.userId,
            email: user.email.trim(),
            name: typeof user.name === 'string' ? user.name.trim().slice(0, 80) : '',
            plan: planOf(user, now),
            lastActive: active,
            signedUp: user.dateCreated || null,
            country: region.country,
            timeZone: region.timeZone,
            eea: region.eea,
            regionFrom: region.from,
            evidence: signs,
        };
        (list === 'android' ? android : unknown).push(row);
    }

    const strength = (row) => (row.evidence.length ? EVIDENCE_ORDER.indexOf(row.evidence[0]) : 9);
    const byRecent = (a, b) => (b.lastActive?.getTime?.() || 0) - (a.lastActive?.getTime?.() || 0);
    android.sort((a, b) => strength(a) - strength(b) || byRecent(a, b));
    unknown.sort(byRecent);
    const bcc = (rows) => rows.filter((r) => r.eea !== true).map((r) => r.email);
    return {
        generatedAt: now,
        days,
        android: { people: android, bcc: bcc(android), eea: android.filter((r) => r.eea === true).length, skipped: skipped.android },
        unknown: { people: unknown, bcc: bcc(unknown), eea: unknown.filter((r) => r.eea === true).length, skipped: skipped.unknown },
    };
};

// ---------- reading the database (and Stripe, when given) ----------

const USER_PROJECTION = {
    _id: 0, userId: 1, email: 1, name: 1, verified: 1, googleId: 1, emailPrefs: 1, tier: 1,
    subscription: 1, autoTrial: 1, lifetime: 1, dateCreated: 1, devices: 1, timeZone: 1,
};

// Both number and string forms, since older rows may hold either.
const idForms = (ids) => [...new Set(ids)].flatMap((id) => {
    const n = Number(id);
    return Number.isFinite(n) && String(n) === String(id) ? [n, String(id)] : [String(id)];
});

const lastActiveOf = async (db, ids, since = null) => {
    const out = new Map();
    const keep = (rows) => {
        for (const row of rows) {
            const uid = key(row._id);
            if (uid) out.set(uid, latest(out.get(uid), row.at));
        }
    };
    const match = (field) => ({
        ...(ids ? { userId: { $in: idForms(ids) } } : { userId: { $ne: null } }),
        ...(since ? { [field]: { $gte: since } } : {}),
    });
    const [sentences, study] = await Promise.all([
        db.collection('sentences').aggregate([
            { $match: match('dateCreated') },
            { $group: { _id: '$userId', at: { $max: '$dateCreated' } } },
        ]).toArray(),
        db.collection('study_progress').aggregate([
            { $match: match('date') },
            { $group: { _id: '$userId', at: { $max: '$date' } } },
        ]).toArray(),
    ]);
    keep(sentences);
    keep(study);
    return out;
};

// Card country and wallet of every current subscription, by Stripe customer.
const cardsFromStripe = async (stripe) => {
    const out = new Map();
    if (!stripe) return out;
    for (const status of ['active', 'trialing', 'past_due']) {
        const list = stripe.subscriptions.list({
            status, limit: 100,
            expand: ['data.default_payment_method', 'data.customer.invoice_settings.default_payment_method'],
        });
        for await (const sub of list) {
            const customer = typeof sub.customer === 'object' ? sub.customer : null;
            const customerId = customer?.id || sub.customer;
            const method = sub.default_payment_method || customer?.invoice_settings?.default_payment_method;
            const card = typeof method === 'object' ? method?.card : null;
            if (!customerId || !card) continue;
            out.set(String(customerId), { country: card.country || null, wallet: card.wallet?.type || null });
        }
    }
    return out;
};

const findAndroidTesters = async (db, { stripe = null, now = new Date(), days = 30, adminEmails = [], log = console } = {}) => {
    const since = new Date(now.getTime() - days * DAY);
    const [installRows, surveyRows, devicesUsers, active] = await Promise.all([
        db.collection('app_install_events').find(
            { $or: [{ platform: { $in: ['android', 'ios'] } }, { userId: { $ne: null } }] },
            { projection: { _id: 0, userId: 1, visitorId: 1, platform: 1, at: 1 } },
        ).toArray(),
        db.collection('app_survey').find(
            { $or: [{ platform: { $in: ['android', 'iphone'] } }, { userId: { $ne: null } }] },
            { projection: { _id: 0, userId: 1, visitorId: 1, platform: 1 } },
        ).toArray(),
        db.collection('users').find(
            { $or: [{ 'devices.android': { $exists: true } }, { 'devices.ios': { $gte: since } }, { 'devices.desktop': { $gte: since } }] },
            { projection: { _id: 0, userId: 1 } },
        ).toArray(),
        lastActiveOf(db, null, since),
    ]);

    let cards = new Map();
    try {
        cards = await cardsFromStripe(stripe);
    } catch (e) {
        log.warn?.(`Stripe cards skipped: ${e.message}`);
    }

    const evidence = phoneEvidence({ installRows, surveyRows });
    const ids = new Set([...evidence.keys(), ...active.keys(), ...devicesUsers.map((u) => key(u.userId))].filter(Boolean));
    const customerIds = [...cards.entries()].filter(([, c]) => c.wallet === 'google_pay').map(([id]) => id);
    const users = await db.collection('users').find(
        { $or: [{ userId: { $in: idForms([...ids]) } }, { 'subscription.customerId': { $in: customerIds } }] },
        { projection: USER_PROJECTION },
    ).toArray();

    // Last active for the Android people who weren't active in the window.
    const missing = users.map((u) => key(u.userId)).filter((id) => !active.has(id));
    const older = missing.length ? await lastActiveOf(db, missing) : new Map();
    const lastActive = new Map([...older, ...active]);

    return buildAndroidTesters({
        users, installRows, surveyRows, cards, lastActive,
        activeIds: new Set(active.keys()), adminEmails, now, days,
    });
};

// ---------- the command ----------

const pad = (s, n) => String(s ?? '').padEnd(n).slice(0, n);
const day = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '?');
const where = (r) => (r.country || (r.timeZone ? r.timeZone.split('/').pop().replace(/_/g, ' ') : '?')) + (r.eea ? ' (EU/EEA)' : '');
const HOW = { seen: 'opened on Android', app: 'app/install card on Android', survey: 'survey: Android', googlePay: 'Google Pay' };

const printList = (title, part, out) => {
    const ok = part.people.filter((r) => r.eea !== true);
    out(`\n${title}: ${ok.length} to email${part.eea ? ` (+${part.eea} in the EU/EEA, left out)` : ''}`);
    const skipped = Object.entries(part.skipped).map(([k, n]) => `${n} ${k}`).join(', ');
    if (skipped) out(`Not listed: ${skipped}`);
    if (!part.people.length) return;
    out(`  ${pad('email', 36)} ${pad('plan', 20)} ${pad('last active', 11)} ${pad('where', 18)} how we know`);
    for (const r of part.people) {
        out(`${r.eea ? 'x ' : '  '}${pad(r.email, 36)} ${pad(r.plan, 20)} ${pad(day(r.lastActive), 11)} ${pad(where(r), 18)} ${r.evidence.map((e) => HOW[e]).join(', ') || '-'}`);
    }
    out(`\nBCC (${part.bcc.length}):\n${part.bcc.join(', ')}`);
};

const runCommand = async () => {
    const path = require('path');
    try { require('dotenv').config(); } catch { /* env comes from the container */ }
    const { MongoClient } = require('mongodb');
    const argv = process.argv.slice(2);
    const daysArg = argv.indexOf('--days');
    const days = daysArg >= 0 ? Math.max(1, parseInt(argv[daysArg + 1], 10) || 30) : 30;
    const showUnknown = argv.includes('--unknown');
    let adminEmails = [];
    try {
        adminEmails = require(module.id === '[stdin]' ? path.resolve(process.cwd(), 'lib/adminEmails') : './adminEmails');
    } catch { /* none */ }
    let stripe = null;
    if (process.env.STRIPE_SECRET_KEY) {
        try { stripe = require('stripe')(process.env.STRIPE_SECRET_KEY); } catch { /* skip cards */ }
    }
    const url = process.env.MONGODB_URI || `mongodb://${process.env.MONGODB_USER}:${encodeURIComponent(process.env.MONGODB_PASSWORD || '')}@${process.env.MONGODB_HOST}:${process.env.MONGODB_PORT}/?authSource=admin`;
    const client = await MongoClient.connect(url);
    try {
        const db = client.db(String(process.env.MONGODB_DB || '').split('?')[0]);
        const result = await findAndroidTesters(db, { stripe, days, adminEmails });
        const out = (line) => console.log(line);
        out(`Android testers, read-only. ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC. x = EU/EEA (not in the test).`);
        printList('Seen on Android', result.android, out);
        if (showUnknown) printList(`Active in the last ${days} days, phone not known`, result.unknown, out);
        else out(`\nActive in the last ${days} days, phone not known: ${result.unknown.bcc.length} more to email. Add --unknown to list them.`);
    } finally {
        await client.close();
    }
};

if (require.main === module || module.id === '[stdin]') {
    runCommand().catch((e) => { console.error('FAIL:', e.message); process.exit(1); });
}

module.exports = {
    EEA_COUNTRIES, EEA_TIME_ZONES, platformFromUserAgent, countryCode, regionOf, skipReason, planOf,
    phoneEvidence, buildAndroidTesters, findAndroidTesters, cardsFromStripe,
};
