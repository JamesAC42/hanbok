// The App section of the admin Surveys tab: how many people install Hanbok
// as an app and come back through it. Rows come from controllers/appInstall.js.
const { getDb } = require('../../database');
const { EVENTS } = require('../appInstall');

const DAY = 24 * 60 * 60 * 1000;
const RANGES = { '7d': 7, '30d': 30, '90d': 90 };

const personOf = (r) => (r.userId ? `u:${r.userId}` : `v:${r.visitorId}`);
const uniq = (rows) => new Set(rows.map(personOf)).size;

// Pure, so the tests can feed it rows directly.
const summarizeAppInstalls = (rows, { now = new Date(), days = 30 } = {}) => {
    const since = new Date(now.getTime() - days * DAY);
    const inRange = rows.filter((r) => new Date(r.at) >= since);
    const of = (list, event) => list.filter((r) => r.event === event);

    const events = Object.fromEntries(EVENTS.map((e) => [e, { count: of(inRange, e).length, people: uniq(of(inRange, e)) }]));

    // People who installed: accepted Chrome's dialog, or the browser told us.
    const installRows = inRange.filter((r) => r.event === 'prompt_accepted' || r.event === 'installed');
    const launches = of(inRange, 'launch');
    const byKey = (list, key, values) => Object.fromEntries(values.map((v) => [v, uniq(list.filter((r) => r[key] === v))]));

    // Daily app sessions, for a small chart.
    const daily = [];
    for (let i = days - 1; i >= 0; i -= 1) {
        const start = new Date(now.getTime() - (i + 1) * DAY);
        const end = new Date(now.getTime() - i * DAY);
        const day = launches.filter((r) => new Date(r.at) >= start && new Date(r.at) < end);
        daily.push({ date: end.toISOString().slice(0, 10), sessions: day.length, people: uniq(day) });
    }

    const cardViews = events.card_view.people;
    return {
        days,
        installs: {
            people: uniq(installRows),
            byPlatform: byKey(installRows, 'platform', ['android', 'ios', 'desktop']),
            iosStepsShown: events.ios_steps.people,
        },
        card: {
            seen: cardViews,
            clicked: events.card_click.people,
            dismissed: events.card_dismiss.people,
            clickRate: cardViews ? events.card_click.people / cardViews : 0,
        },
        appUse: {
            sessions: launches.length,
            people: uniq(launches),
            byShell: byKey(launches, 'shell', ['pwa', 'twa']),
            byPlatform: byKey(launches, 'platform', ['android', 'ios', 'desktop']),
            byGroup: byKey(launches, 'group', ['anon', 'free', 'trial', 'basic', 'plus']),
        },
        events,
        daily,
    };
};

// GET /api/admin/stats/app-install?range=30d
const getAppInstallStats = async (req, res) => {
    try {
        const days = RANGES[req.query.range] || 30;
        const col = getDb().collection('app_install_events');
        const now = new Date();
        const rows = await col.find(
            { at: { $gte: new Date(now.getTime() - days * DAY) } },
            { projection: { event: 1, platform: 1, shell: 1, group: 1, userId: 1, visitorId: 1, at: 1 } },
        ).toArray();
        // All time: distinct people who installed, and who opened the app.
        const people = (event) => col.aggregate([
            { $match: { event: Array.isArray(event) ? { $in: event } : event } },
            { $group: { _id: { u: '$userId', v: '$visitorId' } } },
            { $count: 'n' },
        ]).toArray().then((r) => r[0]?.n || 0);
        const [installs, appUsers] = await Promise.all([people(['prompt_accepted', 'installed']), people('launch')]);
        res.json({ success: true, cachedAt: now, ...summarizeAppInstalls(rows, { now, days }), allTime: { installs, appUsers } });
    } catch (error) {
        console.error('Admin app install stats failed:', error);
        res.status(500).json({ success: false, error: 'Failed to load app installs' });
    }
};

module.exports = { getAppInstallStats, summarizeAppInstalls };
