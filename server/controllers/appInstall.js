// Installing Hanbok as an app (the PWA, and the Play Store app built from it).
// The site logs install events here (app/src/lib/pwa.js): the install card
// was seen, clicked or dismissed, Chrome's install dialog was accepted or
// dismissed, an iPhone visitor was shown the Add to Home Screen steps, the
// browser said the app was installed, and a session was opened from the
// installed app. One row per event in app_install_events. The admin App tab
// (controllers/admin/appInstallStats.js) counts them.
const { getDb } = require('../database');
const { groupOf } = require('./appSurvey');

const EVENTS = ['card_view', 'card_click', 'card_dismiss', 'prompt_accepted', 'prompt_dismissed', 'ios_steps', 'installed', 'launch'];
const PLATFORMS = ['android', 'ios', 'desktop'];
const SHELLS = ['browser', 'pwa', 'twa'];
const FROM = ['card', 'app_page'];
const VISITOR_ID = /^[A-Za-z0-9-]{8,64}$/;
// Two-letter country from the CF-IPCountry header; XX and T1 (Tor) mean unknown.
const countryOf = (c) => (typeof c === 'string' && /^[A-Z]{2}$/.test(c) && c !== 'XX' ? c : null);

// Pure: the row to store, or null when the body doesn't make sense.
const buildEvent = (body, { userId = null, group = 'anon', country = null, now = new Date() } = {}) => {
    const { event, platform, shell, from, visitorId } = body || {};
    if (!EVENTS.includes(event)) return null;
    const vid = typeof visitorId === 'string' && VISITOR_ID.test(visitorId) ? visitorId : null;
    if (!userId && !vid) return null;
    return {
        event,
        platform: PLATFORMS.includes(platform) ? platform : 'unknown',
        shell: SHELLS.includes(shell) ? shell : 'browser',
        from: FROM.includes(from) ? from : null,
        userId: userId || null,
        visitorId: vid,
        group,
        ...(countryOf(country) ? { country: countryOf(country) } : {}),
        at: now,
    };
};

// POST /api/app-install { event, platform, shell, from, visitorId }. Open to
// signed-out visitors; rate limited per IP in index.js.
const saveAppInstallEvent = async (req, res) => {
    try {
        const db = getDb();
        const userId = req.session?.user?.userId || null;
        const user = userId
            ? await db.collection('users').findOne({ userId }, { projection: { tier: 1, autoTrial: 1, subscription: 1 } })
            : null;
        const row = buildEvent(req.body, { userId, group: groupOf(user), country: req.headers?.['cf-ipcountry'] });
        if (!row) return res.status(400).json({ success: false, error: 'Nothing to save' });
        await db.collection('app_install_events').insertOne(row);
        res.json({ success: true });
    } catch (e) {
        console.error('app install event', e);
        res.status(500).json({ success: false, error: 'Could not save that' });
    }
};

module.exports = { saveAppInstallEvent, buildEvent, EVENTS, PLATFORMS, SHELLS };
