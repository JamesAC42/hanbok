const test = require('node:test');
const assert = require('node:assert');

const { deviceUpdate, recordDevice, REFRESH_MS } = require('../utils/devices');

const now = new Date('2026-12-22T12:00:00Z');
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_1) AppleWebKit/605.1.15 Safari/605.1.15';

test('deviceUpdate saves the device kind, time zone and country', () => {
    assert.deepStrictEqual(
        deviceUpdate({ userId: 1 }, { userAgent: ANDROID, timeZone: 'America/Chicago', country: 'us', now }),
        { $set: { 'devices.android': now, 'devices.lastPlatform': 'android', 'devices.timeZone': 'America/Chicago', 'devices.country': 'US' } },
    );
});

test('deviceUpdate writes nothing when nothing changed recently', () => {
    const user = { devices: { android: new Date(now - REFRESH_MS / 2), lastPlatform: 'android', timeZone: 'Asia/Seoul' } };
    assert.strictEqual(deviceUpdate(user, { userAgent: ANDROID, timeZone: 'Asia/Seoul', now }), null);
    // A few hours later it refreshes the date
    const later = new Date(now.getTime() + REFRESH_MS);
    assert.deepStrictEqual(deviceUpdate(user, { userAgent: ANDROID, timeZone: 'Asia/Seoul', now: later }), { $set: { 'devices.android': later } });
    // Switching to a computer keeps the Android date and adds the desktop one
    assert.deepStrictEqual(
        deviceUpdate(user, { userAgent: MAC, now }),
        { $set: { 'devices.desktop': now, 'devices.lastPlatform': 'desktop' } },
    );
});

test('deviceUpdate ignores junk', () => {
    assert.strictEqual(deviceUpdate({}, { userAgent: '', now }), null);
    assert.deepStrictEqual(
        deviceUpdate({}, { userAgent: MAC, timeZone: 'Not/AZone', country: 'XX', now }),
        { $set: { 'devices.desktop': now, 'devices.lastPlatform': 'desktop' } },
    );
});

test('recordDevice saves on the account and never throws', async () => {
    const calls = [];
    const db = { collection: () => ({ updateOne: async (filter, update) => { calls.push([filter, update]); } }) };
    const req = { headers: { 'user-agent': ANDROID }, query: { tz: 'Europe/London' } };
    assert.strictEqual(await recordDevice(db, { userId: 7 }, req, now), true);
    assert.deepStrictEqual(calls[0][0], { userId: 7 });
    assert.strictEqual(calls[0][1].$set['devices.timeZone'], 'Europe/London');
    const broken = { collection: () => ({ updateOne: async () => { throw new Error('down'); } }) };
    const errors = console.error;
    console.error = () => {};
    try {
        assert.strictEqual(await recordDevice(broken, { userId: 7 }, req, now), false);
    } finally {
        console.error = errors;
    }
});
