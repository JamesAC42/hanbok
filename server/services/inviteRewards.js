// Gives people their free month once a friend they invited has paid for one.
//
// An hourly sweep instead of a webhook: it needs no new Stripe event, it works
// on staging (which has no webhook), and a missed run is picked up by the next.
//
// invites.status
//   joined   the friend has an account and hasn't paid EARN_CENTS yet
//   blocked  the friend's card is the inviter's own, or one that already earned a month
//   earned   the friend has paid; the reward waits here when it can't be given
//            yet (waiting: past_due | cancelling | trial | cap | currency)
//   giving   claimed by a run; picked up again if that run died half way
//   given    done, reward says what
//   none     nothing to give: the inviter has Lifetime Plus
//
// What the inviter gets (rewardFor):
//   paying monthly, or on a card trial   their next bill is covered (Stripe balance credit)
//   paying yearly                        one month's price off the next renewal
//   no plan                              30 days of Plus without a card (utils/giftPlus)
const { liveSubscriptionFor } = require('../utils/planSwitch');
const { trialEndsAt } = require('../utils/autoTrial');
const { hasLifetime } = require('../utils/lifetime');
const { addGiftDays, GIFT_DAYS } = require('../utils/giftPlus');
const { NEW_PLUS } = require('../utils/stripeTestPrices');

const DAY = 24 * 60 * 60 * 1000;
const SWEEP_MS = 60 * 60 * 1000;
const FIRST_SWEEP_MS = 3 * 60 * 1000;
const CLAIM_MS = 10 * 60 * 1000;
const MONTH_CENTS = NEW_PLUS.price_1QtBf2Dv6kE7Gatasq6pq1Tc.amount; // $9.99
// A month of Plus, with a little room for currency conversion.
const EARN_CENTS = 950;
// Free months one person can earn in a year. More wait until there is room.
const YEARLY_CAP = 12;

const customerIds = (user) => [...new Set([user?.subscription?.customerId, user?.lifetime?.customerId].filter(Boolean))];

// What this account has paid, after refunds and disputes, and with which cards.
const paidBy = async (stripe, user) => {
    let cents = 0;
    const cards = new Set();
    for (const customer of customerIds(user)) {
        let charges;
        try {
            charges = await stripe.charges.list({ customer, limit: 100, expand: ['data.balance_transaction'] });
        } catch (error) {
            // From the other Stripe mode, or deleted
            if (error?.code === 'resource_missing') continue;
            throw error;
        }
        for (const charge of charges.data) {
            const card = charge.payment_method_details?.card?.fingerprint;
            if (charge.status !== 'succeeded' || !charge.paid || !charge.amount) continue;
            if (card) cards.add(card);
            if (charge.disputed) continue;
            // The balance transaction is in our currency, whatever the friend paid in.
            const settled = typeof charge.balance_transaction === 'object' ? charge.balance_transaction?.amount : null;
            const gross = settled ?? (charge.currency === 'usd' ? charge.amount : 0);
            cents += Math.round(gross * (1 - (charge.amount_refunded || 0) / charge.amount));
        }
    }
    return { cents, cards: [...cards] };
};

// What this inviter gets now: { kind: 'credit' | 'gift' | 'none' | 'wait', ... }.
const rewardFor = (inviter, sub, now = new Date()) => {
    if (hasLifetime(inviter)) return { kind: 'none', reason: 'lifetime' };
    if (sub) {
        if (sub.status === 'past_due') return { kind: 'wait', reason: 'past_due' };
        // Credit on a plan that is ending would never be used: 30 days follow it instead.
        if (sub.cancel_at_period_end || sub.cancel_at) return { kind: 'wait', reason: 'cancelling' };
        if ((sub.currency || 'usd') !== 'usd') return { kind: 'wait', reason: 'currency' };
        const price = sub.items?.data?.[0]?.price;
        const monthly = price?.recurring?.interval === 'month';
        return {
            kind: 'credit',
            cents: monthly ? Math.max(MONTH_CENTS, price.unit_amount || 0) : MONTH_CENTS,
            interval: monthly ? 'month' : 'year',
            customer: typeof sub.customer === 'string' ? sub.customer : sub.customer.id,
        };
    }
    // The old no-card trial ends in days; its month follows it.
    const trialEnd = trialEndsAt(inviter);
    if (trialEnd && new Date(trialEnd) > now) return { kind: 'wait', reason: 'trial' };
    return { kind: 'gift', days: GIFT_DAYS };
};

const defaultSend = () => {
    const { createTransporter } = require('../utils/emailService');
    const transporter = createTransporter();
    return (mail) => transporter.sendMail({ from: `"Hanbok Study" <${process.env.EMAIL_USER}>`, ...mail });
};

// Tells the inviter once. Never names the friend.
const sendRewardEmail = async ({ db, invite, inviter, reward, send, env = process.env, now = new Date() }) => {
    const { getUnsubscribeSecret, renderEmail } = require('./lifecycleEmails');
    const secret = getUnsubscribeSecret(env);
    if (env.EMAIL_ENABLED !== 'true' || !secret) return 'disabled';
    if (!inviter.email || inviter.emailPrefs?.marketing === false) return 'unsubscribed';
    const claim = await db.collection('invites').updateOne(
        { _id: invite._id, emailedAt: { $exists: false } },
        { $set: { emailedAt: now } }
    );
    if (claim.modifiedCount !== 1) return 'already-sent';
    const mail = renderEmail('inviteReward', { name: inviter.name, userId: inviter.userId, secret, data: reward });
    await (send || defaultSend())({ to: inviter.email, ...mail });
    return 'sent';
};

// joined -> earned or blocked, once the friend has paid enough.
const checkFriend = async ({ db, stripe, invite, now }) => {
    const users = db.collection('users');
    const friend = await users.findOne({ userId: invite.friendId });
    if (!friend || !customerIds(friend).length) return null;
    const paid = await paidBy(stripe, friend);
    if (paid.cents < EARN_CENTS) return null;

    const inviter = await users.findOne({ userId: invite.inviterId });
    if (!inviter) return null;
    const own = await paidBy(stripe, inviter);
    const reused = paid.cards.length ? await db.collection('invites').findOne({
        _id: { $ne: invite._id }, inviterId: invite.inviterId, cards: { $in: paid.cards },
    }) : null;
    const sameCard = !!reused || paid.cards.some((card) => own.cards.includes(card));
    const status = sameCard ? 'blocked' : 'earned';
    const result = await db.collection('invites').updateOne(
        { _id: invite._id, status: 'joined' },
        { $set: { status, paidCents: paid.cents, cards: paid.cards, earnedAt: now, ...(sameCard && { reason: 'same_card' }) } }
    );
    return result.modifiedCount === 1 ? status : null;
};

// earned -> given (or none), or stays earned with the reason it has to wait.
const giveReward = async ({ db, stripe, invite, send, env = process.env, now = new Date() }) => {
    const invites = db.collection('invites');
    const inviter = await db.collection('users').findOne({ userId: invite.inviterId });
    if (!inviter) return null;

    let reward = invite.reward;
    if (invite.status === 'earned') {
        const yearAgo = new Date(now.getTime() - 365 * DAY);
        const recent = await invites.countDocuments({ inviterId: invite.inviterId, status: { $in: ['giving', 'given'] }, givenAt: { $gte: yearAgo } });
        reward = recent >= YEARLY_CAP
            ? { kind: 'wait', reason: 'cap' }
            : rewardFor(inviter, await liveSubscriptionFor(stripe, inviter), now);
        if (reward.kind === 'wait') {
            await invites.updateOne({ _id: invite._id, status: 'earned' }, { $set: { waiting: reward.reason } });
            return 'waiting';
        }
        if (reward.kind === 'none') {
            await invites.updateOne({ _id: invite._id, status: 'earned' }, { $set: { status: 'none', reason: reward.reason }, $unset: { waiting: '' } });
            return 'none';
        }
    }

    // Claim it, with the reward written down, so a run that dies after paying is
    // finished by the next one instead of paying again.
    const claim = await invites.updateOne(
        invite.status === 'earned' ? { _id: invite._id, status: 'earned' } : { _id: invite._id, status: 'giving', givenAt: invite.givenAt },
        { $set: { status: 'giving', reward, givenAt: now }, $unset: { waiting: '' } }
    );
    if (claim.modifiedCount !== 1) return null;

    const id = String(invite._id);
    if (reward.kind === 'credit') {
        const already = invite.status === 'giving'
            && (await stripe.customers.listBalanceTransactions(reward.customer, { limit: 100 })).data.some((t) => t.metadata?.invite === id);
        if (!already) {
            await stripe.customers.createBalanceTransaction(reward.customer, {
                amount: -reward.cents,
                currency: 'usd',
                description: 'Free month: a friend you invited joined Hanbok Plus',
                metadata: { invite: id },
            }, { idempotencyKey: `invite-${id}` });
        }
    } else {
        reward = { ...reward, endsAt: await addGiftDays(db, inviter, id, now, reward.days) };
    }
    await invites.updateOne({ _id: invite._id, status: 'giving' }, { $set: { status: 'given', reward } });

    try {
        await sendRewardEmail({ db, invite, inviter, reward, send, env, now });
    } catch (error) {
        console.error(`Invite reward email failed for user ${inviter.userId}:`, error.message);
    }
    return 'given';
};

// One pass over everything that could move. A failure on one invite leaves it
// as it was for the next run and doesn't stop the others.
const runInviteRewards = async ({ db, stripe, send, env = process.env, now = new Date() }) => {
    const invites = db.collection('invites');
    const counts = { earned: 0, blocked: 0, given: 0, waiting: 0, none: 0, failed: 0 };
    const each = async (rows, step) => {
        for (const invite of rows) {
            try {
                const outcome = await step(invite);
                if (outcome) counts[outcome] += 1;
            } catch (error) {
                counts.failed += 1;
                console.error(`Invite ${invite._id} (inviter ${invite.inviterId}) failed:`, error.message);
            }
        }
    };
    await each(
        await invites.find({ status: 'joined', friendId: { $exists: true } }).toArray(),
        (invite) => checkFriend({ db, stripe, invite, now })
    );
    await each(
        await invites.find({ $or: [
            { status: 'earned' },
            { status: 'giving', givenAt: { $lte: new Date(now.getTime() - CLAIM_MS) } },
        ] }).sort({ earnedAt: 1 }).toArray(),
        (invite) => giveReward({ db, stripe, invite, send, env, now })
    );
    return counts;
};

// Runs even with INVITES_ENABLED off, so months already earned are still given.
const startInviteRewards = (getDb) => {
    if (!process.env.STRIPE_SECRET_KEY) return null;
    const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
    let running = false;
    const tick = async () => {
        if (running) return;
        running = true;
        try {
            const counts = await runInviteRewards({ db: getDb(), stripe });
            if (Object.values(counts).some(Boolean)) console.log('Invite rewards:', JSON.stringify(counts));
        } catch (error) {
            console.error('Invite rewards failed:', error.message);
        } finally {
            running = false;
        }
    };
    setTimeout(tick, FIRST_SWEEP_MS).unref?.();
    const timer = setInterval(tick, SWEEP_MS);
    timer.unref?.();
    return timer;
};

module.exports = {
    EARN_CENTS, MONTH_CENTS, YEARLY_CAP,
    paidBy, rewardFor, checkFriend, giveReward, sendRewardEmail, runInviteRewards, startInviteRewards,
};
