// The free month: who has earned one, what they get, and that nobody gets it twice.
process.env.STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY || 'sk_test_placeholder';
process.env.MONGODB_DB = process.env.MONGODB_DB || 'test';
const test = require('node:test');
const assert = require('node:assert');
const { memoryDb } = require('./fixtures/memoryDb');
const { runInviteRewards, rewardFor, paidBy } = require('../services/inviteRewards');
const { addGiftDays, giftEndsAt, tierWithoutPlan, expireGifts, GIFT_DAYS } = require('../utils/giftPlus');
const { isPaying, expireIfDue, carryOverTrialEnd, cardTrialDays } = require('../utils/autoTrial');
const { renderEmail } = require('../services/lifecycleEmails');

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date('2027-01-10T12:00:00Z');
const later = (days) => new Date(NOW.getTime() + days * DAY);
const env = { EMAIL_ENABLED: 'true', SESSION_SECRET: 's' };

const charge = (o = {}) => ({
    status: 'succeeded', paid: true, amount: 999, currency: 'usd', amount_refunded: 0, disputed: false,
    balance_transaction: { amount: 999 }, payment_method_details: { card: { fingerprint: 'card-friend' } }, ...o,
});
const plan = (o = {}) => ({
    id: 'sub_inviter', status: 'active', currency: 'usd', customer: 'cus_inviter',
    items: { data: [{ price: { unit_amount: 999, recurring: { interval: 'month' } } }] }, ...o,
});
// charges: { customerId: [charge] }, subs: { subId: sub }
const fakeStripe = ({ charges = {}, subs = {} } = {}) => {
    const credits = [];
    return {
        credits,
        charges: { list: async ({ customer }) => ({ data: charges[customer] || [] }) },
        subscriptions: { retrieve: async (id) => { if (!subs[id]) throw Object.assign(new Error('none'), { code: 'resource_missing' }); return subs[id]; } },
        customers: {
            createBalanceTransaction: async (customer, body, options) => { credits.push({ customer, ...body, key: options.idempotencyKey }); return { id: 'cbtxn' }; },
            listBalanceTransactions: async () => ({ data: credits }),
        },
    };
};

const friend = { userId: 2, tier: 2, subscription: { stripeSubscriptionId: 'sub_friend', customerId: 'cus_friend', status: 'active' }, referredBy: { userId: 1 } };
const free = { userId: 1, name: 'Dana Kim', email: 'dana@example.com', tier: 0 };
const paying = { ...free, tier: 2, subscription: { stripeSubscriptionId: 'sub_inviter', customerId: 'cus_inviter', status: 'active' } };
const world = (inviter, invite = {}) => memoryDb({
    users: [structuredClone(inviter), structuredClone(friend)],
    invites: [{ _id: 'inv1', friendId: 2, inviterId: 1, status: 'joined', joinedAt: later(-20), ...invite }],
});
const run = async (db, stripe, now = NOW) => {
    const mails = [];
    const counts = await runInviteRewards({ db, stripe, now, env, send: async (mail) => { mails.push(mail); } });
    return { counts, mails, invite: db.data.invites[0], inviter: db.data.users[0] };
};
const paidCharges = { cus_friend: [charge()] };

// ---------- when it is earned ----------

test('nothing until the friend has paid for a month', async () => {
    for (const charges of [
        {},                                                            // still on the trial
        { cus_friend: [charge({ status: 'failed', paid: false })] },
        { cus_friend: [charge({ amount: 100, balance_transaction: { amount: 100 } })] }, // a $1 pack
        { cus_friend: [charge({ amount_refunded: 999 })] },
        { cus_friend: [charge({ disputed: true })] },
    ]) {
        const db = world(free);
        const { invite, inviter, mails } = await run(db, fakeStripe({ charges }));
        assert.strictEqual(invite.status, 'joined');
        assert.strictEqual(inviter.tier, 0);
        assert.strictEqual(mails.length, 0);
    }
});

test('student prices add up to a month over two payments', async () => {
    const half = charge({ amount: 500, balance_transaction: { amount: 500 } });
    assert.strictEqual((await run(world(free), fakeStripe({ charges: { cus_friend: [half] } }))).invite.status, 'joined');
    assert.strictEqual((await run(world(free), fakeStripe({ charges: { cus_friend: [half, half] } }))).invite.status, 'given');
});

test('payments in another currency count in ours', async () => {
    const won = charge({ amount: 14500, currency: 'krw', balance_transaction: { amount: 985 } });
    assert.strictEqual((await paidBy(fakeStripe({ charges: { cus_friend: [won] } }), friend)).cents, 985);
    const halfBack = charge({ amount: 14500, currency: 'krw', amount_refunded: 7250, balance_transaction: { amount: 985 } });
    assert.strictEqual((await paidBy(fakeStripe({ charges: { cus_friend: [halfBack] } }), friend)).cents, 493);
});

test('a friend who bought Lifetime counts', async () => {
    const db = world(free);
    db.data.users[1] = { userId: 2, tier: 2, lifetime: { purchasedAt: NOW, customerId: 'cus_friend' }, referredBy: { userId: 1 } };
    assert.strictEqual((await run(db, fakeStripe({ charges: { cus_friend: [charge({ amount: 14900, balance_transaction: { amount: 14900 } })] } }))).invite.status, 'given');
});

test("same card as the inviter's: no month", async () => {
    const own = charge({ payment_method_details: { card: { fingerprint: 'card-friend' } } });
    const { invite, mails, counts } = await run(world(paying), fakeStripe({ charges: { ...paidCharges, cus_inviter: [own] }, subs: { sub_inviter: plan() } }));
    assert.strictEqual(invite.status, 'blocked');
    assert.strictEqual(invite.reason, 'same_card');
    assert.strictEqual(mails.length, 0);
    assert.strictEqual(counts.blocked, 1);
});

test('one card earns one month, however many accounts pay with it', async () => {
    const db = world(free);
    db.data.users.push({ ...friend, userId: 3, subscription: { stripeSubscriptionId: 'sub_3', customerId: 'cus_3', status: 'active' } });
    db.data.invites.push({ _id: 'inv2', friendId: 3, inviterId: 1, status: 'joined', joinedAt: later(-10) });
    const { counts } = await run(db, fakeStripe({ charges: { ...paidCharges, cus_3: [charge()] } }));
    assert.strictEqual(counts.given, 1);
    assert.deepStrictEqual(db.data.invites.map((i) => i.status), ['given', 'blocked']);
});

// ---------- what they get ----------

test('no plan: 30 days of Plus without a card, one email that names nobody', async () => {
    const db = world(free);
    const { inviter, invite, mails } = await run(db, fakeStripe({ charges: paidCharges }));
    assert.strictEqual(inviter.tier, 2);
    assert.strictEqual(inviter.giftPlus.endsAt.getTime(), later(30).getTime());
    assert.strictEqual(invite.reward.kind, 'gift');
    assert.strictEqual(mails.length, 1);
    assert.match(mails[0].text, /free until February 9, 2027/);
    assert.match(mails[0].text, /A friend you invited/);
});

test('paying monthly: the next bill is covered', async () => {
    const stripe = fakeStripe({ charges: paidCharges, subs: { sub_inviter: plan() } });
    const { inviter, mails } = await run(world(paying), stripe);
    assert.deepStrictEqual(stripe.credits.map(({ customer, amount, currency }) => ({ customer, amount, currency })), [{ customer: 'cus_inviter', amount: -999, currency: 'usd' }]);
    assert.strictEqual(inviter.giftPlus, undefined);
    assert.match(mails[0].text, /Your next monthly bill is covered/);
    // On the older $10 price the whole bill is covered too
    const older = fakeStripe({ charges: paidCharges, subs: { sub_inviter: plan({ items: { data: [{ price: { unit_amount: 1000, recurring: { interval: 'month' } } }] } }) } });
    await run(world(paying), older);
    assert.strictEqual(older.credits[0].amount, -1000);
});

test('paying yearly: a month comes off the renewal', async () => {
    const stripe = fakeStripe({ charges: paidCharges, subs: { sub_inviter: plan({ items: { data: [{ price: { unit_amount: 6999, recurring: { interval: 'year' } } }] } }) } });
    const { mails } = await run(world(paying), stripe);
    assert.strictEqual(stripe.credits[0].amount, -999);
    assert.match(mails[0].subject, /\$9\.99 off your next renewal/);
});

test('on a card trial: the first bill is covered', () => {
    assert.strictEqual(rewardFor(paying, plan({ status: 'trialing' }), NOW).kind, 'credit');
});

test('Lifetime: nothing to give, and no email', async () => {
    const { invite, mails } = await run(world({ ...free, tier: 2, lifetime: { purchasedAt: NOW } }), fakeStripe({ charges: paidCharges }));
    assert.strictEqual(invite.status, 'none');
    assert.strictEqual(mails.length, 0);
});

test('a plan that is ending: the month waits, then follows it', async () => {
    const db = world(paying);
    const stripe = { ...fakeStripe({ charges: paidCharges, subs: { sub_inviter: plan({ cancel_at_period_end: true }) } }) };
    let result = await run(db, stripe);
    assert.strictEqual(result.invite.status, 'earned');
    assert.strictEqual(result.invite.waiting, 'cancelling');
    assert.strictEqual(stripe.credits.length, 0);
    // The plan ended: Stripe says canceled and the webhook moved them to Free
    Object.assign(db.data.users[0], { tier: 0, subscription: { ...paying.subscription, status: 'cancelled' } });
    result = await run(db, fakeStripe({ charges: paidCharges, subs: { sub_inviter: plan({ status: 'canceled' }) } }), later(5));
    assert.strictEqual(result.invite.status, 'given');
    assert.strictEqual(result.invite.waiting, undefined);
    assert.strictEqual(result.inviter.tier, 2);
    assert.strictEqual(giftEndsAt(result.inviter).getTime(), later(35).getTime());
});

test('a failing card: the month waits until it is paid', async () => {
    const { invite } = await run(world(paying), fakeStripe({ charges: paidCharges, subs: { sub_inviter: plan({ status: 'past_due' }) } }));
    assert.strictEqual(invite.waiting, 'past_due');
});

test('twelve months a year at most; more wait', async () => {
    const db = world(free);
    for (let i = 0; i < 12; i++) db.data.invites.push({ _id: `old${i}`, inviterId: 1, status: 'given', givenAt: later(-10 * i), cards: [`c${i}`] });
    let { invite } = await run(db, fakeStripe({ charges: paidCharges }));
    assert.strictEqual(invite.waiting, 'cap');
    ({ invite } = await run(db, fakeStripe({ charges: paidCharges }), later(260)));
    assert.strictEqual(invite.status, 'given');
});

// ---------- never twice ----------

test('running again gives nothing more', async () => {
    for (const [inviter, subs] of [[free, {}], [paying, { sub_inviter: plan() }]]) {
        const db = world(inviter);
        const stripe = fakeStripe({ charges: paidCharges, subs });
        await run(db, stripe);
        const endsAt = db.data.users[0].giftPlus?.endsAt?.getTime();
        const again = await run(db, stripe, later(1));
        assert.strictEqual(again.counts.given, 0);
        assert.strictEqual(again.mails.length, 0);
        assert.strictEqual(db.data.users[0].giftPlus?.endsAt?.getTime(), endsAt);
        assert.ok(stripe.credits.length <= 1);
    }
});

test('two runs at the same moment give one month', async () => {
    const db = world(paying);
    const stripe = fakeStripe({ charges: paidCharges, subs: { sub_inviter: plan() } });
    await Promise.all([run(db, stripe), run(db, stripe)]);
    assert.strictEqual(stripe.credits.length, 1);
});

test('a run that died after paying is finished, not repeated', async () => {
    const db = world(paying, { status: 'giving', givenAt: later(-1), reward: { kind: 'credit', cents: 999, interval: 'month', customer: 'cus_inviter' } });
    const stripe = fakeStripe({ charges: paidCharges, subs: { sub_inviter: plan() } });
    stripe.credits.push({ customer: 'cus_inviter', amount: -999, metadata: { invite: 'inv1' } });
    const { invite, mails } = await run(db, stripe);
    assert.strictEqual(stripe.credits.length, 1);
    assert.strictEqual(invite.status, 'given');
    assert.strictEqual(mails.length, 1);
    // Died before paying: it is paid now
    const db2 = world(paying, { status: 'giving', givenAt: later(-1), reward: { kind: 'credit', cents: 999, interval: 'month', customer: 'cus_inviter' } });
    const stripe2 = fakeStripe({ charges: paidCharges, subs: { sub_inviter: plan() } });
    await run(db2, stripe2);
    assert.strictEqual(stripe2.credits.length, 1);
});

test('Stripe failing on one invite leaves it for the next run', async (t) => {
    t.mock.method(console, 'error', () => {});
    const db = world(free);
    const broken = fakeStripe({ charges: paidCharges });
    broken.charges.list = async () => { throw new Error('stripe down'); };
    const { counts, invite } = await run(db, broken);
    assert.strictEqual(counts.failed, 1);
    assert.strictEqual(invite.status, 'joined');
    assert.strictEqual((await run(db, fakeStripe({ charges: paidCharges }))).invite.status, 'given');
});

test('no email to people who turned emails off; the month still comes', async () => {
    const { mails, invite } = await run(world({ ...free, emailPrefs: { marketing: false } }), fakeStripe({ charges: paidCharges }));
    assert.strictEqual(mails.length, 0);
    assert.strictEqual(invite.status, 'given');
});

test('the reward email says nothing it cannot know', () => {
    const mail = renderEmail('inviteReward', { name: 'Dana Kim', userId: 1, secret: 's', data: { kind: 'credit', interval: 'month', cents: 1000 } });
    assert.match(mail.subject, /free month of Plus/);
    assert.doesNotMatch(mail.text, /undefined|null|NaN|Invalid/);
});

// ---------- the free month itself ----------

test('a second month is added after the first', async () => {
    const db = memoryDb({ users: [{ userId: 1, tier: 0 }] });
    const first = await addGiftDays(db, db.data.users[0], 'a', NOW);
    const second = await addGiftDays(db, structuredClone(db.data.users[0]), 'b', later(10));
    assert.strictEqual(first.getTime(), later(GIFT_DAYS).getTime());
    assert.strictEqual(second.getTime(), later(2 * GIFT_DAYS).getTime());
    // The same grant again changes nothing
    const repeat = await addGiftDays(db, structuredClone(db.data.users[0]), 'b', later(11));
    assert.strictEqual(repeat.getTime(), second.getTime());
});

test('a free month is Plus but not paying, and ends by itself', async () => {
    const db = memoryDb({ users: [{ userId: 1, tier: 0 }] });
    await addGiftDays(db, db.data.users[0], 'a', NOW);
    let user = structuredClone(db.data.users[0]);
    assert.strictEqual(user.tier, 2);
    assert.strictEqual(isPaying(user), false);
    user = await expireIfDue(db, user, later(29));
    assert.strictEqual(user.tier, 2);
    user = await expireIfDue(db, user, later(31));
    assert.strictEqual(user.tier, 0);
    assert.strictEqual(db.data.users[0].tier, 0);
    assert.strictEqual(giftEndsAt(user), null);
});

test('after a free month the card trial is still there', async () => {
    const old = process.env.AUTO_TRIAL_ENABLED;
    process.env.AUTO_TRIAL_ENABLED = 'false';
    const db = memoryDb({ users: [{ userId: 1, tier: 0 }] });
    await addGiftDays(db, db.data.users[0], 'a', NOW);
    assert.strictEqual(cardTrialDays(db.data.users[0]), 0);
    await expireGifts(db, later(31));
    assert.strictEqual(cardTrialDays(db.data.users[0]), 7);
    if (old === undefined) delete process.env.AUTO_TRIAL_ENABLED; else process.env.AUTO_TRIAL_ENABLED = old;
});

test('subscribing or buying Lifetime during the month keeps Plus when it ends', async () => {
    const giftPlus = { startedAt: NOW, endsAt: later(30), grants: ['a'] };
    const db = memoryDb({ users: [
        { userId: 1, tier: 2, giftPlus, subscription: { stripeSubscriptionId: 's', status: 'active' } },
        { userId: 2, tier: 2, giftPlus, lifetime: { purchasedAt: NOW } },
        { userId: 3, tier: 2, giftPlus, subscription: { stripeSubscriptionId: 's3', status: 'cancelled' } },
    ] });
    assert.strictEqual(isPaying(db.data.users[0]), true);
    assert.strictEqual(await expireGifts(db, later(31)), 1);
    assert.deepStrictEqual(db.data.users.map((u) => u.tier), [2, 2, 0]);
    assert.ok(db.data.users.every((u) => u.giftPlus.expiredAt));
});

test('subscribing during the month starts billing when it ends; cancelling keeps the days left', () => {
    const user = { userId: 1, tier: 2, giftPlus: { startedAt: NOW, endsAt: later(20), grants: ['a'] } };
    assert.strictEqual(carryOverTrialEnd(user, NOW.getTime()).getTime(), later(20).getTime());
    assert.strictEqual(tierWithoutPlan(user, NOW), 2);
    assert.strictEqual(tierWithoutPlan(user, later(21)), 0);
    assert.strictEqual(tierWithoutPlan({ tier: 2 }, NOW), 0);
});
