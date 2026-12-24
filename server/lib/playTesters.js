// Who is using the Google Play test app (closed test, published Dec 23 2026),
// and who has kept it for the full 14 days. James promised testers who stay
// the full 14 days a free month of Plus; this list is how he checks, before he
// approves any grant. Read-only.
//
// Google doesn't tell us who opted in. What we have: every session opened in
// the Play app logs an app_install_events row { event: 'launch', shell: 'twa' },
// with the userId when signed in. Rows without a userId are tied to an account
// through the browser's visitor id when that browser signed in later.
//
// Status per account:
//   done      first and latest app session are 14+ days apart
//   onTrack   still opening the app (last session within 3 days), not 14 days yet
//   check     first session was 14+ days ago but the app hasn't been opened
//             since day 14, or it hasn't been opened for 3+ days. They may
//             still be opted in and installed without opening it, so James checks
//             (Google Group join date, or ask them). Nobody is dropped silently.
//
// Used by the admin Surveys tab (controllers/admin/playTesters.js) and as a
// command on the server:
//   docker compose exec -T api node lib/playTesters.js

const DAY = 24 * 60 * 60 * 1000;
const GOAL_DAYS = 14;
const QUIET_DAYS = 3;
const TEST_START = new Date('2026-12-23T05:56:00Z');

const key = (id) => (id === null || id === undefined ? null : String(id));
const toDate = (d) => { const x = new Date(d); return Number.isNaN(x.getTime()) ? null : x; };

// Pure. launches: Play-app launch rows; linkRows: any rows with userId and
// visitorId (to tie signed-out launches to an account); users: user docs.
const buildPlayTesters = ({ launches = [], linkRows = [], users = [], adminEmails = [], now = new Date() } = {}) => {
    const accountsOfVisitor = new Map();
    for (const r of [...linkRows, ...launches]) {
        const uid = key(r.userId);
        if (!uid || !r.visitorId) continue;
        if (!accountsOfVisitor.has(r.visitorId)) accountsOfVisitor.set(r.visitorId, new Set());
        accountsOfVisitor.get(r.visitorId).add(uid);
    }

    const byAccount = new Map();
    const unlinked = new Map(); // visitorId -> dates
    const countryOf = new Map(); // visitorId -> last known country
    for (const r of launches) {
        const at = toDate(r.at);
        if (!at) continue;
        const uid = key(r.userId);
        const ids = uid ? [uid] : [...(accountsOfVisitor.get(r.visitorId) || [])];
        if (!ids.length) {
            if (r.visitorId) {
                if (!unlinked.has(r.visitorId)) unlinked.set(r.visitorId, []);
                unlinked.get(r.visitorId).push(at);
                if (r.country) countryOf.set(r.visitorId, r.country);
            }
            continue;
        }
        // Before the test went live nobody outside Google could have the app.
        // Older rows came from links tapped in Gmail and other apps, which
        // the site mistook for the Play app until Dec 24.
        if (at < TEST_START) continue;
        for (const id of ids) {
            if (!byAccount.has(id)) byAccount.set(id, []);
            byAccount.get(id).push(at);
        }
    }

    const userById = new Map(users.map((u) => [key(u.userId), u]));
    const admins = new Set(adminEmails.map((e) => String(e).toLowerCase()));
    const summarize = (dates) => {
        const sorted = dates.slice().sort((a, b) => a - b);
        const first = sorted[0];
        const last = sorted[sorted.length - 1];
        const spanDays = Math.floor((last - first) / DAY);
        const sinceFirst = Math.floor((now - first) / DAY);
        const quiet = Math.floor((now - last) / DAY);
        const days = new Set(sorted.map((d) => d.toISOString().slice(0, 10))).size;
        let status;
        if (spanDays >= GOAL_DAYS) status = 'done';
        else if (quiet < QUIET_DAYS) status = 'onTrack';
        else status = 'check';
        return {
            firstLaunch: first, lastLaunch: last, sessions: sorted.length, daysUsed: days,
            spanDays, dayOfTest: Math.min(sinceFirst + 1, GOAL_DAYS), status,
            qualifiesOn: new Date(first.getTime() + GOAL_DAYS * DAY),
        };
    };

    const people = [];
    let skippedAdmin = 0;
    for (const [id, dates] of byAccount) {
        const u = userById.get(id) || {};
        const email = typeof u.email === 'string' ? u.email.trim().toLowerCase() : null;
        if (email && admins.has(email)) { skippedAdmin += 1; continue; }
        people.push({
            userId: id,
            email,
            name: u.name || null,
            plan: planOf(u),
            ...summarize(dates),
        });
    }
    const order = { done: 0, check: 1, onTrack: 2 };
    people.sort((a, b) => order[a.status] - order[b.status] || a.firstLaunch - b.firstLaunch);

    // Phones that never signed in. Ones first opened before the test went
    // live can only be Google's review and test devices (or James's own).
    const signedOut = [...unlinked.entries()].map(([vid, dates]) => {
        const s = summarize(dates);
        return { ...s, country: countryOf.get(vid) || null, beforeTest: s.firstLaunch < TEST_START };
    });
    const count = (s) => people.filter((p) => p.status === s).length;
    return {
        goalDays: GOAL_DAYS,
        testStart: TEST_START,
        totals: {
            accounts: people.length,
            done: count('done'),
            onTrack: count('onTrack'),
            check: count('check'),
            signedOutDevices: signedOut.length,
            signedOutBeforeTest: signedOut.filter((d) => d.beforeTest).length,
            skippedAdmin,
        },
        people,
        signedOut: signedOut.sort((a, b) => a.firstLaunch - b.firstLaunch),
    };
};

// Plan as James would say it. Lifetime first; a Stripe subscription otherwise.
const planOf = (u = {}) => {
    if (u.lifetime?.purchasedAt) return 'Plus lifetime';
    const sub = u.subscription || {};
    const name = u.tier === 2 ? 'Plus' : u.tier === 1 ? 'Basic' : 'Free';
    if (sub.stripeSubscriptionId && sub.status === 'trialing') return 'Plus trial';
    if (sub.stripeSubscriptionId && name !== 'Free') return `${name} (paying)`;
    return name;
};

const idForms = (ids) => [...new Set(ids)].flatMap((id) => {
    const n = Number(id);
    return Number.isFinite(n) && String(n) === String(id) ? [n, String(id)] : [String(id)];
});

const findPlayTesters = async (db, { now = new Date(), adminEmails = [] } = {}) => {
    const events = db.collection('app_install_events');
    const launches = await events.find(
        { event: 'launch', shell: 'twa', at: { $gte: new Date(TEST_START.getTime() - 7 * DAY) } },
        { projection: { _id: 0, userId: 1, visitorId: 1, at: 1, country: 1 } },
    ).toArray();
    const visitors = [...new Set(launches.filter((r) => !r.userId && r.visitorId).map((r) => r.visitorId))];
    const linkRows = visitors.length
        ? await events.find({ visitorId: { $in: visitors }, userId: { $ne: null } }, { projection: { _id: 0, userId: 1, visitorId: 1 } }).toArray()
        : [];
    const ids = [...new Set([...launches, ...linkRows].map((r) => key(r.userId)).filter(Boolean))];
    const users = ids.length
        ? await db.collection('users').find(
            { userId: { $in: idForms(ids) } },
            { projection: { _id: 0, userId: 1, email: 1, name: 1, tier: 1, subscription: 1, lifetime: 1 } },
        ).toArray()
        : [];
    return buildPlayTesters({ launches, linkRows, users, adminEmails, now });
};

// ---------- the command ----------

const runCommand = async () => {
    const path = require('path');
    try { require('dotenv').config(); } catch { /* env comes from the container */ }
    const { MongoClient } = require('mongodb');
    let adminEmails = [];
    try {
        adminEmails = require(module.id === '[stdin]' ? path.resolve(process.cwd(), 'lib/adminEmails') : './adminEmails');
    } catch { /* none */ }
    const url = process.env.MONGODB_URI || `mongodb://${process.env.MONGODB_USER}:${encodeURIComponent(process.env.MONGODB_PASSWORD || '')}@${process.env.MONGODB_HOST}:${process.env.MONGODB_PORT}/?authSource=admin`;
    const client = await MongoClient.connect(url);
    try {
        const db = client.db(String(process.env.MONGODB_DB || '').split('?')[0]);
        const r = await findPlayTesters(db, { adminEmails });
        const d = (x) => new Date(x).toISOString().slice(0, 10);
        const pad = (s, n) => String(s ?? '').padEnd(n).slice(0, n);
        const t = r.totals;
        console.log(`Play app testers, read-only. ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`);
        console.log(`${t.accounts} accounts opened the Play app: ${t.done} done 14 days, ${t.onTrack} on track, ${t.check} to check. ${t.signedOutDevices} phones used it signed out.`);
        console.log(`  ${pad('status', 9)} ${pad('email', 34)} ${pad('plan', 15)} ${pad('first', 10)} ${pad('latest', 10)} day  sessions`);
        for (const p of r.people) {
            console.log(`  ${pad(p.status, 9)} ${pad(p.email || p.userId, 34)} ${pad(p.plan, 15)} ${d(p.firstLaunch)} ${d(p.lastLaunch)} ${String(p.status === 'done' ? 14 : p.dayOfTest).padStart(3)}  ${p.sessions}`);
        }
    } finally {
        await client.close();
    }
};

if (require.main === module || module.id === '[stdin]') {
    runCommand().catch((e) => { console.error('FAIL:', e.message); process.exit(1); });
}

module.exports = { GOAL_DAYS, buildPlayTesters, findPlayTesters, planOf };
