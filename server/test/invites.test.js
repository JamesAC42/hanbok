// Refer a friend: links, invited sign-ups, their trial, and who sees the card.
process.env.STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY || 'sk_test_placeholder';
process.env.MONGODB_DB = process.env.MONGODB_DB || 'test';
const test = require('node:test');
const assert = require('node:assert');
const { memoryDb } = require('./fixtures/memoryDb');

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date('2027-01-10T12:00:00Z');
const ago = (days) => new Date(NOW.getTime() - days * DAY);

// Stand-ins for the modules the controllers load.
let db = memoryDb();
const stub = (path, exports) => { require.cache[require.resolve(path)] = { id: path, filename: path, loaded: true, exports }; };
let googleUser = { sub: 'g-1', email: 'new@example.com', name: 'New Learner' };
let checkout = null;
stub('../database', { getDb: () => db });
stub('google-auth-library', { OAuth2Client: class { async verifyIdToken() { return { getPayload: () => googleUser }; } } });
stub('../utils/emailService', { sendVerificationEmail: async () => ({ success: true }), createTransporter: () => ({}) });
stub('../migrations/user_polyfill', async (user) => user);
stub('stripe', () => ({
    prices: { retrieve: async (id) => ({ id, type: 'recurring', product: 'prod' }), list: async () => ({ data: [{ id: 'price_test' }] }) },
    subscriptions: { retrieve: async () => { throw Object.assign(new Error('gone'), { code: 'resource_missing' }); } },
    coupons: { retrieve: async () => null },
    checkout: { sessions: { create: async (config) => { checkout = config; return { id: 'cs', url: 'https://pay', metadata: config.metadata }; } } },
}));

const { cleanInviteCode, newInviteCode } = require('../lib/inviteCodes');
const { sanitizeAttribution } = require('../utils/attribution');
const invites = require('../utils/invites');
const { trialDaysFor, isTrialEligible } = require('../utils/plusTrial');
const { cardTrialDays } = require('../utils/autoTrial');

const FLAGS = {
    INVITES_ENABLED: 'true', INVITE_TRIAL_DAYS: '14', INVITE_CARD_FOR: 'payers',
    SIGNUP_SHEET_TEST: 'true', DAILY_BONUS_TEST: 'true', NEXT_LINE_TEST: 'true', AUTO_TRIAL_ENABLED: 'false',
};
test.beforeEach(() => { Object.assign(process.env, FLAGS); db = memoryDb(); checkout = null; });

const CODE = 'abcd2345';
const inviter = { userId: 1, name: 'Dana Kim', email: 'dana@example.com', googleId: 'g', tier: 2, inviteCode: CODE };

const response = () => {
    const res = { statusCode: 200, body: null };
    res.status = (code) => { res.statusCode = code; return res; };
    res.json = (body) => { res.body = body; return res; };
    res.send = res.json;
    return res;
};
const redis = { setEx: async () => {}, get: async () => null, del: async () => {} };
const signUp = {
    login: async (attribution) => {
        const res = response();
        await require('../controllers/auth/login')({ body: { token: 't', attribution }, headers: {}, socket: {}, session: {} }, res, redis);
        return res;
    },
    register: async (attribution) => {
        const res = response();
        await require('../controllers/auth/register')({ body: { email: 'new@example.com', password: 'secret1', name: 'New Learner', attribution }, headers: {}, socket: {}, session: {} }, res, redis);
        return res;
    },
    startEmail: async (attribution) => {
        const res = response();
        await require('../controllers/auth/startEmail').startEmail({ body: { email: 'new@example.com', attribution }, headers: {}, socket: {}, session: {} }, res, redis);
        return res;
    },
};
const newAccount = () => db.data.users.find((u) => u.email === 'new@example.com');

test('codes: what we make reads back, near misses do not', () => {
    for (let i = 0; i < 50; i++) {
        const code = newInviteCode();
        assert.strictEqual(cleanInviteCode(` ${code.toUpperCase()} `), code);
    }
    for (const bad of ['', 'abcd234', 'abcd23456', 'abcd234o', 'abcd2341', 'ab-d2345', null, 7, { $ne: null }]) {
        assert.strictEqual(cleanInviteCode(bad), null);
    }
});

test('attribution keeps a valid invite code and counts it as a friend', () => {
    assert.deepStrictEqual(sanitizeAttribution({ friend: CODE }), { friend: CODE, heardFrom: 'friend' });
    assert.deepStrictEqual(sanitizeAttribution({ friend: CODE, heardFrom: 'reddit' }), { friend: CODE, heardFrom: 'reddit' });
    assert.strictEqual(sanitizeAttribution({ friend: { $ne: 1 } }), null);
});

for (const [path, run] of Object.entries(signUp)) {
    test(`${path}: an invited account is in neither sign-up test and has its inviter`, async () => {
        db = memoryDb({ users: [{ ...inviter }] });
        const res = await run({ friend: CODE });
        assert.ok(res.statusCode < 300, JSON.stringify(res.body));
        const user = newAccount();
        assert.strictEqual(user.signupSheet, 'invited');
        assert.strictEqual('dailyBonus' in user, false);
        assert.strictEqual('nextLine' in user, false);
        assert.strictEqual(user.referredBy.userId, 1);
        assert.strictEqual(cardTrialDays(user), 14);
        assert.deepStrictEqual(db.data.invites.map(({ friendId, inviterId, status }) => ({ friendId, inviterId, status })),
            [{ friendId: user.userId, inviterId: 1, status: 'joined' }]);
    });

    test(`${path}: everyone else keeps both tests and the usual trial`, async () => {
        for (const attribution of [undefined, { friend: 'zzzz9999' }, { utm_source: 'reddit' }]) {
            db = memoryDb({ users: [{ ...inviter }] });
            const res = await run(attribution);
            assert.ok(res.statusCode < 300, JSON.stringify(res.body));
            const user = newAccount();
            assert.ok(['on', 'off'].includes(user.signupSheet));
            assert.ok(['on', 'off'].includes(user.dailyBonus));
            assert.ok(['on', 'off'].includes(user.nextLine));
            assert.strictEqual(user.referredBy, undefined);
            assert.strictEqual(cardTrialDays(user), 7);
            assert.strictEqual(db.data.invites, undefined);
        }
    });

    test(`${path}: sign-up goes through when invites are off or the lookup fails`, async () => {
        process.env.INVITES_ENABLED = 'false';
        db = memoryDb({ users: [{ ...inviter }] });
        assert.ok((await run({ friend: CODE })).statusCode < 300);
        assert.strictEqual(newAccount().referredBy, undefined);

        process.env.INVITES_ENABLED = 'true';
        db = memoryDb({ users: [{ ...inviter }] });
        const { collection } = db;
        db.collection = (name) => {
            const c = collection.call(db, name);
            return { ...c, findOne: async (f) => { if (f?.inviteCode) throw new Error('down'); return c.findOne(f); } };
        };
        assert.ok((await run({ friend: CODE })).statusCode < 300);
        assert.ok(newAccount());
    });
}

test('login: an existing account that opens a link is not invited', async () => {
    db = memoryDb({ users: [{ ...inviter }, { userId: 5, name: 'New Learner', email: 'new@example.com', googleId: 'g-1', tier: 0 }] });
    await signUp.login({ friend: CODE });
    assert.strictEqual(newAccount().referredBy, undefined);
    assert.strictEqual(db.data.invites, undefined);
});

test('trial length: 14 days only for invited accounts, never shorter than the usual', () => {
    const friend = { tier: 0, referredBy: { userId: 1 } };
    assert.strictEqual(trialDaysFor(friend), 14);
    assert.strictEqual(trialDaysFor({ tier: 0 }), 7);
    assert.strictEqual(trialDaysFor(null), 7);
    process.env.INVITE_TRIAL_DAYS = '3';
    assert.strictEqual(trialDaysFor(friend), 7);
    // Turning invites off later doesn't take back a trial that was promised
    process.env.INVITE_TRIAL_DAYS = '14';
    process.env.INVITES_ENABLED = 'false';
    assert.strictEqual(trialDaysFor(friend), 14);
    assert.strictEqual(isTrialEligible({ ...friend, hasUsedFreeTrial: true }), false);
});

test('checkout: 14 days and matching words for an invited account, 7 for others', async () => {
    const pay = require('../controllers/createCheckoutSession');
    const buy = async (user) => {
        db = memoryDb({ users: [user] });
        const res = response();
        await pay({ body: { priceId: 'price_1QtBf2Dv6kE7Gatasq6pq1Tc', source: 'invite' }, session: { user: { userId: user.userId } } }, res);
        assert.strictEqual(res.body.url, 'https://pay');
        return checkout;
    };
    const invited = await buy({ userId: 8, tier: 0, email: 'a@example.com', referredBy: { userId: 1 } });
    assert.strictEqual(invited.subscription_data.trial_period_days, 14);
    assert.match(invited.custom_text.submit.message, /14-day trial/);
    assert.strictEqual(invited.metadata.invited, 'true');
    const usual = await buy({ userId: 9, tier: 0, email: 'b@example.com' });
    assert.strictEqual(usual.subscription_data.trial_period_days, 7);
    assert.match(usual.custom_text.submit.message, /7-day trial/);
    assert.strictEqual(usual.metadata.invited, undefined);
});

test('checkout during a free month: billing starts when the month ends', async () => {
    const endsAt = new Date(Date.now() + 10 * DAY);
    db = memoryDb({ users: [{ userId: 8, tier: 2, email: 'a@example.com', giftPlus: { startedAt: new Date(), endsAt, grants: ['x'] } }] });
    const res = response();
    await require('../controllers/createCheckoutSession')({ body: { priceId: 'price_1QtBf2Dv6kE7Gatasq6pq1Tc' }, session: { user: { userId: 8 } } }, res);
    assert.strictEqual(checkout.subscription_data.trial_end, Math.floor(endsAt.getTime() / 1000));
    assert.strictEqual(checkout.subscription_data.trial_period_days, undefined);
});

test('ensureInviteCode makes one code and keeps it', async () => {
    db = memoryDb({ users: [{ userId: 3 }] });
    const code = await invites.ensureInviteCode(db, { userId: 3 });
    assert.strictEqual(cleanInviteCode(code), code);
    // A second request that still has the old user in hand gets the same one
    assert.strictEqual(await invites.ensureInviteCode(db, { userId: 3 }), code);
});

test('ensureInviteCode draws again when the code is taken', async () => {
    let tries = 0;
    const taken = { collection: () => ({ updateOne: async () => { tries += 1; if (tries < 3) throw Object.assign(new Error('dup'), { code: 11000 }); return { modifiedCount: 1 }; } }) };
    assert.ok(await invites.ensureInviteCode(taken, { userId: 3 }));
    assert.strictEqual(tries, 3);
});

test('the invite page names the inviter only by a first name they gave us', () => {
    const { inviterFirstName } = invites;
    assert.strictEqual(inviterFirstName({ name: 'Dana Kim', googleId: 'g' }), 'Dana');
    assert.strictEqual(inviterFirstName({ name: '지은 박', password: 'x' }), '지은');
    // Made from an email address: we guessed the name
    assert.strictEqual(inviterFirstName({ name: 'dana.k', signupMethod: 'emailLink' }), null);
    assert.strictEqual(inviterFirstName({ name: 'Dana Kim', signupMethod: 'emailLink', googleId: 'g' }), 'Dana');
    for (const name of ['', '   ', '12345', 'dana@example.com', 'http://spam.example', undefined]) {
        assert.strictEqual(inviterFirstName({ name }), null, String(name));
    }
});

test('public lookup: a first name and nothing else about the person', async () => {
    db = memoryDb({ users: [{ ...inviter }] });
    const { getInvite } = require('../controllers/invites');
    const ask = async (code, session = {}) => { const res = response(); await getInvite({ params: { code }, session }, res); return res.body; };
    assert.deepStrictEqual(await ask(CODE), { success: true, valid: true, code: CODE, firstName: 'Dana', days: 14, own: false });
    assert.strictEqual((await ask(CODE, { user: { userId: 1 } })).own, true);
    assert.deepStrictEqual(await ask('zzzz9999'), { success: true, valid: false });
    assert.deepStrictEqual(await ask('nope'), { success: true, valid: false });
    process.env.INVITES_ENABLED = 'false';
    assert.deepStrictEqual(await ask(CODE), { success: true, valid: false });
});

// ---------- the card ----------

const payer = { userId: 2, tier: 2, dateCreated: ago(60), subscription: { stripeSubscriptionId: 'sub', status: 'active' } };
const skip = (user, options = {}) => invites.cardSkipReason(user, { now: NOW, env: FLAGS, ...options });

test('card: paying accounts only, until it is opened to regulars', () => {
    const free = { userId: 3, tier: 0, dateCreated: ago(60) };
    const both = { ...FLAGS, INVITE_CARD_FOR: 'payers,regulars' };
    assert.strictEqual(skip(payer), null);
    assert.strictEqual(skip(free, { activeDays: 9 }), 'audience');
    assert.strictEqual(skip(free, { activeDays: 3, env: both }), null);
    assert.strictEqual(skip(free, { activeDays: 2, env: both }), 'not-regular');
    assert.strictEqual(skip(payer, { env: { ...FLAGS, INVITE_CARD_FOR: '' } }), 'off');
    assert.strictEqual(skip(payer, { env: { ...FLAGS, INVITES_ENABLED: 'false' } }), 'off');
    // On a free month from an earlier invite: not a payer
    assert.strictEqual(skip({ ...free, tier: 2, giftPlus: { endsAt: ago(-5) } }), 'audience');
});

test('card: not in the first week, not during a Lifetime sale, not when billing is failing', () => {
    assert.strictEqual(skip({ ...payer, dateCreated: ago(6) }), 'new');
    assert.strictEqual(skip(payer, { saleOn: true }), 'sale');
    assert.strictEqual(skip({ ...payer, subscription: { ...payer.subscription, status: 'past_due' } }), 'past-due');
    assert.strictEqual(skip({ ...payer, lifetime: { purchasedAt: ago(3) } }), 'lifetime');
});

test('card: three times at most, two weeks apart, and never after a no or a share', () => {
    assert.strictEqual(skip({ ...payer, inviteCard: { seen: 1, lastSeenAt: ago(13) } }), 'gap');
    assert.strictEqual(skip({ ...payer, inviteCard: { seen: 1, lastSeenAt: ago(15) } }), null);
    assert.strictEqual(skip({ ...payer, inviteCard: { seen: 3, lastSeenAt: ago(90) } }), 'max');
    assert.strictEqual(skip({ ...payer, inviteCard: { seen: 1, lastSeenAt: ago(90), dismissedAt: ago(90) } }), 'dismissed');
    assert.strictEqual(skip({ ...payer, inviteCard: { sharedAt: ago(90) } }), 'shared');
});

test('card events are counted on the account, and unknown ones are refused', async () => {
    const { postEvent } = require('../controllers/invites');
    db = memoryDb({ users: [{ ...payer }] });
    const send = async (type) => { const res = response(); await postEvent({ body: { type }, session: { user: { userId: 2 } } }, res); return res.statusCode; };
    assert.strictEqual(await send('seen'), 200);
    assert.strictEqual(await send('seen'), 200);
    assert.strictEqual(await send('dismissed'), 200);
    assert.strictEqual(await send('$set'), 400);
    assert.strictEqual(db.data.users[0].inviteCard.seen, 2);
    assert.ok(db.data.users[0].inviteCard.dismissedAt instanceof Date);
});

test('snapshot counts invites, trials and rewards, with no names', async () => {
    const { buildInvites } = require('../controllers/admin/snapshot');
    db = memoryDb({
        users: [
            { ...inviter, inviteCard: { seen: 2, dismissedAt: ago(1) }, giftPlus: { endsAt: ago(-9) } },
            { userId: 11, tier: 2, hasUsedFreeTrial: true, referredBy: { userId: 1 }, subscription: { stripeSubscriptionId: 's', status: 'active' } },
            { userId: 12, tier: 0, referredBy: { userId: 1 } },
        ],
        invites: [
            { friendId: 11, inviterId: 1, joinedAt: ago(20), status: 'given', reward: { kind: 'credit', cents: 999 } },
            { friendId: 12, inviterId: 1, joinedAt: ago(2), status: 'joined' },
            { friendId: 13, inviterId: 1, joinedAt: ago(40), status: 'earned', waiting: 'cap' },
        ],
    });
    const out = await buildInvites(db, NOW);
    assert.deepStrictEqual(out.card, { people: 1, shows: 2, dismissed: 1 });
    assert.deepStrictEqual(out.friends, {
        joined7d: 1, joined30d: 2, joined: 3, inviters: 1, cardTrials: 1, onAPlan: 1,
        status: { given: 1, joined: 1, earned: 1 },
    });
    assert.deepStrictEqual(out.rewards, { given: 1, credits: 1, creditCents: 999, giftMonths: 0, onGiftNow: 1, waiting: { cap: 1 }, sameCard: 0 });
    assert.doesNotMatch(JSON.stringify(out), /Dana|example\.com/);
});
