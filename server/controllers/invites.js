// Refer a friend (utils/invites, services/inviteRewards).
const { getDb } = require('../database');
const { cleanInviteCode } = require('../lib/inviteCodes');
const { inviteTrialDays, plusTrialDays } = require('../utils/plusTrial');
const { getLifetimeOffer } = require('../utils/lifetime');
const { liveSubscriptionFor } = require('../utils/planSwitch');
const { isPaying } = require('../utils/autoTrial');
const { rewardFor } = require('../services/inviteRewards');
const {
    invitesEnabled, ensureInviteCode, inviterFirstName, cardAudience, cardSkipReason, cardUpdate, countActiveDays,
} = require('../utils/invites');
const { stagingToolsOn } = require('./stagingTools');

const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

const SITE = process.env.FRONTEND_URL || 'https://hanbokstudy.com';
const linkFor = (code) => `${SITE}/invite/${code}`;

// GET /api/invites/me: everything the Profile section shows.
const getMine = async (req, res) => {
    if (!invitesEnabled()) return res.json({ success: true, enabled: false });
    try {
        const db = getDb();
        const user = await db.collection('users').findOne({ userId: req.session.user.userId });
        if (!user) return res.status(404).json({ success: false, error: 'User not found' });
        const code = await ensureInviteCode(db, user);
        const rows = await db.collection('invites')
            .find({ inviterId: user.userId }, { projection: { status: 1 } }).toArray();

        // What a friend's payment would get them now. Stripe knows whether the
        // plan is yearly or ending; without an answer the page keeps it general.
        let reward = null;
        try {
            const { kind, reason, interval } = rewardFor(user, await liveSubscriptionFor(stripe, user));
            reward = { kind, reason, interval };
        } catch (error) {
            console.error('Invite reward lookup failed:', error.message);
        }

        res.json({
            success: true,
            enabled: true,
            link: linkFor(code),
            firstName: inviterFirstName(user),
            days: inviteTrialDays(),
            usualDays: plusTrialDays(),
            joined: rows.length,
            months: rows.filter((r) => ['given', 'giving'].includes(r.status)).length,
            onTheWay: rows.filter((r) => r.status === 'earned').length,
            reward,
        });
    } catch (error) {
        console.error('Invite details failed:', error);
        res.status(500).json({ success: false, error: 'Could not load your invite link' });
    }
};

// GET /api/invites/card: should the small card under a breakdown show, and the
// link for it. Asked only after the learner saved a word (utils/invites).
const getCard = async (req, res) => {
    if (!invitesEnabled() || !cardAudience().length) return res.json({ success: true, show: false });
    try {
        const db = getDb();
        const user = await db.collection('users').findOne({ userId: req.session.user.userId });
        if (!user) return res.json({ success: true, show: false });
        // Staging: always, so it can be looked at without a paid account.
        const always = stagingToolsOn() && process.env.INVITE_CARD_ALWAYS === 'true';
        if (!always) {
            const offer = await getLifetimeOffer({
                retrievePrice: (id) => stripe.prices.retrieve(id),
                retrieveCoupon: (id) => stripe.coupons.retrieve(id),
            });
            const activeDays = isPaying(user) ? 0 : await countActiveDays(db, user.userId);
            const skip = cardSkipReason(user, { activeDays, saleOn: !!offer?.sale });
            if (skip) return res.json({ success: true, show: false });
        }
        res.json({ success: true, show: true, link: linkFor(await ensureInviteCode(db, user)), days: inviteTrialDays(), ...(always && { always: true }) });
    } catch (error) {
        console.error('Invite card check failed:', error.message);
        res.json({ success: true, show: false });
    }
};

// POST /api/invites/event { type: 'seen' | 'dismissed' | 'shared' }
const postEvent = async (req, res) => {
    const update = cardUpdate(req.body?.type);
    if (!update) return res.status(400).json({ success: false, error: 'Unknown event' });
    try {
        await getDb().collection('users').updateOne({ userId: req.session.user.userId }, update);
        res.json({ success: true });
    } catch (error) {
        console.error('Invite event failed:', error.message);
        res.status(500).json({ success: false });
    }
};

// GET /api/invites/code/:code, public: whose invite this is, for the invite page.
// A first name at most, and only one the person gave us themselves.
const getInvite = async (req, res) => {
    const code = cleanInviteCode(req.params.code);
    if (!code || !invitesEnabled()) return res.json({ success: true, valid: false });
    try {
        const inviter = await getDb().collection('users').findOne(
            { inviteCode: code },
            { projection: { userId: 1, name: 1, signupMethod: 1, googleId: 1 } }
        );
        if (!inviter) return res.json({ success: true, valid: false });
        res.json({
            success: true,
            valid: true,
            code,
            firstName: inviterFirstName(inviter),
            days: inviteTrialDays(),
            own: req.session?.user?.userId === inviter.userId,
        });
    } catch (error) {
        console.error('Invite lookup failed:', error.message);
        res.status(500).json({ success: false, error: 'Could not open this invite' });
    }
};

module.exports = { getMine, getCard, postEvent, getInvite };
