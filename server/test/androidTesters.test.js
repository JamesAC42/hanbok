const test = require('node:test');
const assert = require('node:assert');

const {
    platformFromUserAgent, regionOf, skipReason, planOf, phoneEvidence, buildAndroidTesters,
} = require('../lib/androidTesters');

const now = new Date('2026-12-22T12:00:00Z');
const ago = (days) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000);

test('platformFromUserAgent tells phones apart', () => {
    assert.strictEqual(platformFromUserAgent('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36'), 'android');
    assert.strictEqual(platformFromUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15'), 'ios');
    assert.strictEqual(platformFromUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131'), 'desktop');
    assert.strictEqual(platformFromUserAgent(''), null);
    assert.strictEqual(platformFromUserAgent(undefined), null);
});

test('regionOf prefers the card, then the country seen, then the time zone', () => {
    assert.deepStrictEqual(regionOf({ cardCountry: 'DE', country: 'US', timeZone: 'America/Chicago' }), { country: 'DE', timeZone: null, eea: true, from: 'card' });
    assert.deepStrictEqual(regionOf({ country: 'gb' }), { country: 'GB', timeZone: null, eea: false, from: 'seen' });
    assert.strictEqual(regionOf({ country: 'XX', timeZone: 'Europe/Dublin' }).eea, true);
    assert.strictEqual(regionOf({ timeZone: 'Europe/London' }).eea, false);
    assert.strictEqual(regionOf({ timeZone: 'Europe/Oslo' }).eea, true);
    assert.deepStrictEqual(regionOf({}), { country: null, timeZone: null, eea: null, from: null });
});

test('skipReason leaves out who we should not email', () => {
    assert.strictEqual(skipReason({ email: 'Boss@Site.com', googleId: 'g' }, ['boss@site.com']), 'admin');
    assert.strictEqual(skipReason({ email: 'signup-test@example.test', googleId: 'g' }), 'test');
    assert.strictEqual(skipReason({ email: 'a@b.co', verified: false }), 'unverified');
    assert.strictEqual(skipReason({ email: 'a@b.co', verified: false, googleId: 'g' }), null);
    assert.strictEqual(skipReason({ email: 'a@b.co', verified: true, emailPrefs: { marketing: false } }), 'unsubscribed');
    assert.strictEqual(skipReason({ email: '' }), 'noEmail');
    assert.strictEqual(skipReason({ email: 'a@b.co', verified: true }), null);
});

test('planOf names the plan', () => {
    assert.strictEqual(planOf({ tier: 0 }, now), 'Free');
    assert.strictEqual(planOf({ tier: 1 }, now), 'Basic');
    assert.strictEqual(planOf({ tier: 2, lifetime: { purchasedAt: ago(3) } }, now), 'Plus lifetime');
    assert.strictEqual(planOf({ tier: 2, subscription: { stripeSubscriptionId: 's', status: 'trialing' } }, now), 'Plus trial');
    assert.strictEqual(planOf({ tier: 2, autoTrial: { endsAt: ago(-2) } }, now), 'Plus trial (no card)');
    assert.strictEqual(planOf({ tier: 0, autoTrial: { endsAt: ago(2) } }, now), 'Free');
});

test('phoneEvidence ties signed-out rows to accounts that signed in on that browser', () => {
    const ev = phoneEvidence({
        installRows: [
            { platform: 'android', visitorId: 'v1', userId: null, at: ago(5) },
            { platform: 'desktop', visitorId: 'v1', userId: 7, at: ago(1) },
            { platform: 'ios', visitorId: 'v2', userId: 8, at: ago(1) },
            { platform: 'android', visitorId: 'v3', userId: null, at: ago(1) },
        ],
        surveyRows: [
            { platform: 'android', userId: 9 },
            { platform: 'android', visitorId: 'v9', userId: null },
        ],
    });
    assert.deepStrictEqual(ev.get('7').android.app, ago(5));
    assert.strictEqual(ev.get('8').ios, true);
    assert.strictEqual(ev.get('8').android.app, null);
    assert.strictEqual(ev.get('9').android.survey, true);
    assert.strictEqual(ev.size, 3);
});

test('buildAndroidTesters lists Android people and active people with no known phone', () => {
    const users = [
        { userId: 1, email: 'admin@site.com', googleId: 'g', devices: { android: ago(1) } },
        { userId: 2, email: 'two@mail.co', googleId: 'g', tier: 0, devices: { android: ago(1), timeZone: 'America/Chicago' } },
        { userId: 3, email: 'three@mail.co', googleId: 'g', tier: 0, devices: { android: ago(2), timeZone: 'Europe/Paris' } },
        { userId: 4, email: 'four@mail.co', verified: false, devices: { android: ago(2) } },
        { userId: 5, email: 'five@mail.co', googleId: 'g', tier: 1, subscription: { customerId: 'cus_5' } },
        { userId: 6, email: 'six@mail.co', googleId: 'g', tier: 0, devices: { desktop: ago(3) } },
        { userId: 7, email: 'seven@mail.co', googleId: 'g', tier: 0, devices: { ios: ago(3) } },
        { userId: 8, email: 'eight@mail.co', googleId: 'g', tier: 2, subscription: { customerId: 'cus_8' } },
        { userId: 9, email: 'nine@mail.co', googleId: 'g', tier: 0 },
    ];
    const r = buildAndroidTesters({
        users,
        installRows: [{ platform: 'android', userId: 5, visitorId: 'v5', at: ago(4) }],
        cards: new Map([['cus_5', { country: 'US', wallet: null }], ['cus_8', { country: 'CA', wallet: 'google_pay' }]]),
        lastActive: new Map([['6', ago(1)], ['9', ago(60)]]),
        activeIds: new Set(['6']),
        adminEmails: ['Admin@site.com'],
        now,
        days: 30,
    });
    assert.deepStrictEqual(r.android.people.map((p) => p.userId), [2, 3, 5, 8]);
    assert.deepStrictEqual(r.android.bcc, ['two@mail.co', 'five@mail.co', 'eight@mail.co']);
    assert.strictEqual(r.android.eea, 1);
    assert.deepStrictEqual(r.android.skipped, { admin: 1, unverified: 1 });
    const five = r.android.people.find((p) => p.userId === 5);
    assert.deepStrictEqual(five.evidence, ['app']);
    assert.strictEqual(five.country, 'US');
    assert.strictEqual(five.plan, 'Basic');
    assert.deepStrictEqual(r.android.people.find((p) => p.userId === 8).evidence, ['googlePay']);
    // Desktop-only and active: phone unknown. iPhone and inactive people aren't listed.
    assert.deepStrictEqual(r.unknown.people.map((p) => p.userId), [6]);
    assert.deepStrictEqual(r.unknown.bcc, ['six@mail.co']);
});
