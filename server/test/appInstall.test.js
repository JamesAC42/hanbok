const test = require('node:test');
const assert = require('node:assert');

process.env.MONGODB_DB = process.env.MONGODB_DB || 'test';

const { buildEvent } = require('../controllers/appInstall');
const { summarizeAppInstalls } = require('../controllers/admin/appInstallStats');

const now = new Date('2026-12-02T12:00:00Z');
const ago = (days) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000);

test('buildEvent keeps only known events and needs someone to tie it to', () => {
    assert.strictEqual(buildEvent({ event: 'nope', visitorId: 'abcdefgh1' }, { now }), null);
    assert.strictEqual(buildEvent({ event: 'launch' }, { now }), null);
    assert.strictEqual(buildEvent({ event: 'launch', visitorId: 'bad id!' }, { now }), null);
    assert.deepStrictEqual(
        buildEvent({ event: 'launch', platform: 'android', shell: 'twa', visitorId: 'abcdefgh1' }, { userId: 7, group: 'plus', now }),
        { event: 'launch', platform: 'android', shell: 'twa', from: null, userId: 7, visitorId: 'abcdefgh1', group: 'plus', at: now },
    );
    const odd = buildEvent({ event: 'card_view', platform: 'windows', shell: 'x', from: 'y', visitorId: 'abcdefgh1' }, { now });
    assert.strictEqual(odd.platform, 'unknown');
    assert.strictEqual(odd.shell, 'browser');
    assert.strictEqual(odd.from, null);
});

test('summarizeAppInstalls counts people, not events, inside the range', () => {
    const rows = [
        { event: 'card_view', visitorId: 'v1', platform: 'android', at: ago(1) },
        { event: 'card_view', visitorId: 'v1', platform: 'android', at: ago(1) },
        { event: 'card_view', visitorId: 'v2', platform: 'ios', at: ago(2) },
        { event: 'card_click', visitorId: 'v1', platform: 'android', at: ago(1) },
        { event: 'prompt_accepted', visitorId: 'v1', platform: 'android', at: ago(1) },
        { event: 'installed', visitorId: 'v1', platform: 'android', at: ago(1) },
        { event: 'ios_steps', visitorId: 'v2', platform: 'ios', at: ago(2) },
        { event: 'launch', userId: 5, visitorId: 'v1', platform: 'android', shell: 'pwa', group: 'free', at: ago(0.5) },
        { event: 'launch', userId: 5, visitorId: 'v1', platform: 'android', shell: 'pwa', group: 'free', at: ago(0.2) },
        { event: 'launch', visitorId: 'v3', platform: 'android', shell: 'twa', group: 'anon', at: ago(3) },
        { event: 'launch', visitorId: 'v4', platform: 'android', shell: 'pwa', group: 'anon', at: ago(40) },
    ];
    const s = summarizeAppInstalls(rows, { now, days: 30 });
    assert.strictEqual(s.card.seen, 2);
    assert.strictEqual(s.card.clicked, 1);
    assert.strictEqual(s.card.clickRate, 0.5);
    assert.strictEqual(s.installs.people, 1);
    assert.strictEqual(s.installs.byPlatform.android, 1);
    assert.strictEqual(s.installs.iosStepsShown, 1);
    assert.strictEqual(s.appUse.sessions, 3);
    assert.strictEqual(s.appUse.people, 2);
    assert.deepStrictEqual(s.appUse.byShell, { pwa: 1, twa: 1 });
    assert.strictEqual(s.daily.length, 30);
    assert.strictEqual(s.daily.reduce((n, d) => n + d.sessions, 0), 3);
});

test('buildEvent keeps a two-letter country and drops unknown ones', () => {
    const body = { event: 'launch', shell: 'twa', visitorId: 'abcdefgh1' };
    assert.strictEqual(buildEvent(body, { country: 'US' }).country, 'US');
    assert.strictEqual(buildEvent(body, { country: 'XX' }).country, undefined);
    assert.strictEqual(buildEvent(body, { country: '<script>' }).country, undefined);
    assert.strictEqual(buildEvent(body, {}).country, undefined);
});
