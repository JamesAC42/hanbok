// Refer a friend. Every account has an invite link, hanbokstudy.com/invite/<code>.
// - The friend: a new account made through the link gets a longer Plus trial at
//   checkout (INVITE_TRIAL_DAYS instead of PLUS_TRIAL_DAYS).
// - The person who invited them: a free month of Plus once that friend has paid
//   for about a month of Plus themselves (services/inviteRewards). A second
//   account of your own costs as much as it earns, so it is not worth making.
// INVITES_ENABLED=true turns on new links and new invited sign-ups. Invites that
// already exist keep their trial and their reward if it is turned off.
//
// users.inviteCode   this account's code, made the first time it is needed
// users.referredBy   { userId, code, at } on an account made through a link
// users.inviteCard   { seen, lastSeenAt, dismissedAt, sharedAt } the inline card
// invites            one row per invited account, see services/inviteRewards
const { newInviteCode, cleanInviteCode } = require('../lib/inviteCodes');
const { signupSheetFields } = require('./signupSheet');
const { dailyBonusFields } = require('./dailyBonus');
const { nextLineFields } = require('./nextLine');
const { isPaying } = require('./autoTrial');

const DAY = 24 * 60 * 60 * 1000;

const invitesEnabled = (env = process.env) => env.INVITES_ENABLED === 'true';

// ---------- links ----------

// This account's code, made on first use. Two requests at once end up with the
// same one, because only the first can set it.
const ensureInviteCode = async (db, user) => {
    if (user.inviteCode) return user.inviteCode;
    const users = db.collection('users');
    for (let attempt = 0; attempt < 5; attempt++) {
        try {
            const code = newInviteCode();
            const result = await users.updateOne(
                { userId: user.userId, inviteCode: { $exists: false } },
                { $set: { inviteCode: code } }
            );
            if (result.modifiedCount === 1) return code;
            return (await users.findOne({ userId: user.userId }, { projection: { inviteCode: 1 } }))?.inviteCode || null;
        } catch (error) {
            if (error?.code !== 11000) throw error; // taken by someone else: draw again
        }
    }
    throw new Error('Could not make an invite code');
};

// The first name shown on the invite page, or null. Accounts made from an email
// address alone never typed a name (ours is a guess from the address), so those
// stay unnamed.
const inviterFirstName = (user) => {
    if (!user || (user.signupMethod === 'emailLink' && !user.googleId)) return null;
    const first = String(user.name || '').trim().split(/\s+/)[0].slice(0, 24);
    return /\p{L}/u.test(first) && !/[@/:]/.test(first) ? first : null;
};

// ---------- sign-up ----------

// Who invited this new account, from the code the browser kept (attribution.friend).
// Null when there is no valid code. Never throws: sign-up must go through.
const findInviter = async (db, attribution, env = process.env) => {
    const code = cleanInviteCode(attribution?.friend);
    if (!code || !invitesEnabled(env)) return null;
    try {
        const inviter = await db.collection('users').findOne({ inviteCode: code }, { projection: { userId: 1 } });
        return inviter ? { userId: inviter.userId, code } : null;
    } catch (error) {
        console.error('Invite lookup failed:', error.message);
        return null;
    }
};

// Fields for a brand-new account that depend on whether it was invited. Invited
// accounts stay out of the sign-up split tests: their trial is longer, so
// they would skew either half. signupSheet 'invited' still shows the trial sheet
// but counts in neither half (snapshot bySheet reads only 'on' and 'off').
const newAccountFields = (inviter, now = new Date()) => (inviter
    ? { signupSheet: 'invited', referredBy: { userId: inviter.userId, code: inviter.code, at: now } }
    : { ...signupSheetFields(), ...dailyBonusFields(), ...nextLineFields() });

// The invite row for a new account that was just saved. Never throws.
const recordInvite = async (db, user) => {
    if (!user?.referredBy) return;
    try {
        await db.collection('invites').insertOne({
            friendId: user.userId,
            inviterId: user.referredBy.userId,
            code: user.referredBy.code,
            status: 'joined',
            joinedAt: user.referredBy.at,
        });
    } catch (error) {
        console.error(`Could not record the invite for user ${user.userId}:`, error.message);
    }
};

// ---------- the inline card ----------

// One small card under a breakdown, after the learner saved a word from it.
// Few people, few times: never in their first week, at most CARD_MAX_SHOWS
// times, CARD_GAP_DAYS apart, and never again once dismissed or once they have
// copied their link. INVITE_CARD_FOR says who: 'payers', 'payers,regulars'
// (free accounts with REGULAR_DAYS active days in the last 30), or empty = nobody.
const CARD_MIN_AGE_DAYS = 7;
const CARD_MAX_SHOWS = 3;
const CARD_GAP_DAYS = 14;
const REGULAR_DAYS = 3;

const cardAudience = (env = process.env) => String(env.INVITE_CARD_FOR || '')
    .split(',').map((s) => s.trim()).filter(Boolean);

// Why the card stays away, or null when it may show. activeDays is only needed
// for free accounts; saleOn: a Lifetime sale is on the site, and that is
// already one offer.
const cardSkipReason = (user, { activeDays = 0, saleOn = false, now = new Date(), env = process.env } = {}) => {
    const audience = cardAudience(env);
    if (!invitesEnabled(env) || !audience.length) return 'off';
    if (saleOn) return 'sale';
    if (user.lifetime?.purchasedAt) return 'lifetime';
    if (user.subscription?.status === 'past_due') return 'past-due';
    if (!user.dateCreated || now - new Date(user.dateCreated) < CARD_MIN_AGE_DAYS * DAY) return 'new';
    const card = user.inviteCard || {};
    if (card.dismissedAt) return 'dismissed';
    if (card.sharedAt) return 'shared';
    if ((card.seen || 0) >= CARD_MAX_SHOWS) return 'max';
    if (card.lastSeenAt && now - new Date(card.lastSeenAt) < CARD_GAP_DAYS * DAY) return 'gap';
    if (isPaying(user)) return audience.includes('payers') ? null : 'audience';
    if (!audience.includes('regulars')) return 'audience';
    return activeDays >= REGULAR_DAYS ? null : 'not-regular';
};

// What the account update is for each thing the browser reports about the card.
const cardUpdate = (type, now = new Date()) => {
    if (type === 'seen') return { $set: { 'inviteCard.lastSeenAt': now }, $inc: { 'inviteCard.seen': 1 } };
    if (type === 'dismissed') return { $set: { 'inviteCard.dismissedAt': now } };
    if (type === 'shared') return { $set: { 'inviteCard.sharedAt': now } };
    return null;
};

// Days with a breakdown in the last 30.
const countActiveDays = async (db, userId, now = new Date()) => {
    const rows = await db.collection('sentences').aggregate([
        { $match: { userId, dateCreated: { $gte: new Date(now.getTime() - 30 * DAY) } } },
        { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$dateCreated' } } } },
        { $limit: REGULAR_DAYS },
    ]).toArray();
    return rows.length;
};

module.exports = {
    invitesEnabled, ensureInviteCode, inviterFirstName,
    findInviter, newAccountFields, recordInvite,
    cardAudience, cardSkipReason, cardUpdate, countActiveDays,
    CARD_MIN_AGE_DAYS, CARD_MAX_SHOWS, CARD_GAP_DAYS, REGULAR_DAYS,
};
