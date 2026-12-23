// Which kinds of device a signed-in account uses, saved on the account
// (users.devices) each time the site loads its session, so the admin page can
// find Android users (lib/androidTesters.js). Before Dec 22 2026 we never saved
// this, so only install-card and survey answers told us.
//
// users.devices = {
//   android | ios | desktop: Date  last seen on that kind of device
//   lastPlatform: 'android' | 'ios' | 'desktop'
//   timeZone: the browser's time zone (sent by AuthContext as ?tz=)
//   country:  two-letter code, only if a CDN in front sends CF-IPCountry
// }
// Written at most every few hours per device kind, not on every page load.
const { platformFromUserAgent, countryCode } = require('../lib/androidTesters');

const REFRESH_MS = 6 * 60 * 60 * 1000;

const validTimeZone = (tz) => {
    if (typeof tz !== 'string' || !tz.includes('/') || tz.length > 64) return false;
    try {
        new Intl.DateTimeFormat('en-US', { timeZone: tz });
        return true;
    } catch {
        return false;
    }
};

// Pure: the update to save, or null when nothing changed enough to write.
const deviceUpdate = (user, { userAgent, timeZone, country, now = new Date() } = {}) => {
    const platform = platformFromUserAgent(userAgent);
    if (!user || !platform) return null;
    const prev = user.devices || {};
    const set = {};
    const last = prev[platform] ? new Date(prev[platform]).getTime() : 0;
    if (!last || now.getTime() - last >= REFRESH_MS) set[`devices.${platform}`] = now;
    if (prev.lastPlatform !== platform) set['devices.lastPlatform'] = platform;
    if (validTimeZone(timeZone) && prev.timeZone !== timeZone) set['devices.timeZone'] = timeZone;
    const code = countryCode(country);
    if (code && prev.country !== code) set['devices.country'] = code;
    return Object.keys(set).length ? { $set: set } : null;
};

// Called from GET /api/session without waiting on it; never throws.
const recordDevice = async (db, user, req, now = new Date()) => {
    try {
        const update = deviceUpdate(user, {
            userAgent: req.headers?.['user-agent'],
            timeZone: typeof req.query?.tz === 'string' ? req.query.tz : null,
            country: req.headers?.['cf-ipcountry'],
            now,
        });
        if (!update) return false;
        await db.collection('users').updateOne({ userId: user.userId }, update);
        return true;
    } catch (error) {
        console.error('record device:', error.message);
        return false;
    }
};

module.exports = { deviceUpdate, recordDevice, validTimeZone, REFRESH_MS };
