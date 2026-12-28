// Deleting your own account (Settings > Delete account, and /delete-account).
// Google Play requires apps that let people make an account to also let them
// delete it, in the app and from a web page.
//
// What goes: the user row and everything saved under their userId (sentences,
// words, flashcards and decks, saved items, tutor chats, Speak and Compose
// practice, lyric comments and votes, survey answers, usage logs).
// What stays: payment records (transactions, affiliates), which the law asks
// us to keep, and nothing in them is used again. A running Stripe plan is
// cancelled right away so the card is never charged again.

// Owned by userId: deleteMany({ userId }) in each.
const OWNED = [
    'sentences', 'words', 'flashcards', 'flashcard_decks', 'study_progress', 'study_streaks',
    'saved_grammar', 'savedSentences', 'savedExtendedTexts', 'extended_texts', 'extended_text_jobs',
    'library_folders', 'user_favorite_lyrics', 'grammar_quiz_items', 'grammar_practice_log',
    'conversations', 'tutor_tries', 'tutor_events', 'speak_sessions', 'speak_events',
    'compose_sets', 'compose_prompts', 'compose_attempts', 'compose_events',
    'lyric_comments', 'lyric_comment_votes', 'lyric_suggestion_upvotes',
    'feature_usage', 'feedback', 'trial_feedback', 'app_survey', 'app_install_events',
    'extension_events', 'email_log', 'content_reports',
];

const CONFIRM_WORD = 'DELETE';

// Pure: should the plan be cancelled, and is the request allowed?
const checkRequest = ({ userId, confirm }) => {
    if (!userId) return { ok: false, status: 401, error: 'Sign in first' };
    if (String(confirm || '').trim().toUpperCase() !== CONFIRM_WORD) {
        return { ok: false, status: 400, error: `Type ${CONFIRM_WORD} to confirm` };
    }
    return { ok: true };
};

const hasLiveSubscription = (user) => {
    const sub = user?.subscription;
    return Boolean(sub?.stripeSubscriptionId) && !['cancelled', 'canceled', 'incomplete_expired'].includes(sub.status);
};

// Does the deleting. Exported with injectable db/stripe for the tests.
const deleteUserData = async ({ db, stripe, userId, log = console }) => {
    const user = await db.collection('users').findOne({ userId });
    if (!user) return { deleted: false, reason: 'not_found' };

    // 1. Stop billing first. If Stripe fails, stop here: deleting the account
    //    while a plan keeps charging would be worse than not deleting.
    let subscription = 'none';
    if (hasLiveSubscription(user)) {
        if (!stripe) throw new Error('Stripe is not configured');
        try {
            await stripe.subscriptions.cancel(user.subscription.stripeSubscriptionId);
            subscription = 'cancelled';
        } catch (error) {
            // Already gone on Stripe's side is fine.
            if (error?.code === 'resource_missing' || error?.statusCode === 404) subscription = 'already_gone';
            else throw error;
        }
    }

    // 2. Things linked by another id.
    const deckIds = (await db.collection('flashcard_decks').find({ userId }, { projection: { deckId: 1 } }).toArray())
        .map((d) => d.deckId).filter((id) => id !== undefined && id !== null);
    if (deckIds.length) await db.collection('deck_cards').deleteMany({ deckId: { $in: deckIds } });
    const conversationIds = (await db.collection('conversations').find({ userId }, { projection: { conversationId: 1 } }).toArray())
        .map((c) => c.conversationId).filter((id) => id !== undefined && id !== null);
    if (conversationIds.length) await db.collection('conversation_messages').deleteMany({ conversationId: { $in: conversationIds } });

    // Invites (utils/invites): the ones this account sent go. The one it came
    // from keeps no link to it, only that a friend joined, so the person who
    // invited them keeps a month they earned.
    await db.collection('invites').deleteMany({ inviterId: userId });
    await db.collection('invites').updateMany({ friendId: userId }, { $unset: { friendId: '' } });
    await db.collection('users').updateMany({ 'referredBy.userId': userId }, { $unset: { 'referredBy.userId': '', 'referredBy.code': '' } });

    // 3. Everything owned by userId, then the user.
    const counts = {};
    for (const name of OWNED) {
        const result = await db.collection(name).deleteMany({ userId });
        if (result?.deletedCount) counts[name] = result.deletedCount;
    }
    await db.collection('users').deleteOne({ userId });

    // A record with no personal data, so the admin can count deletions.
    await db.collection('account_deletions').insertOne({
        at: new Date(),
        tier: user.tier ?? null,
        hadLifetime: Boolean(user.lifetime?.purchasedAt),
        subscription,
    }).catch(() => {});
    log.log?.(`Account deleted: user ${userId}, plan ${subscription}`);
    return { deleted: true, subscription, counts };
};

let stripeClient;
const getStripe = () => {
    if (stripeClient === undefined) {
        const key = process.env.STRIPE_SECRET_KEY;
        stripeClient = key ? require('stripe')(key) : null;
    }
    return stripeClient;
};

// POST /api/account/delete { confirm: 'DELETE' }
const deleteAccount = async (req, res) => {
    const userId = req.session?.user?.userId;
    const check = checkRequest({ userId, confirm: req.body?.confirm });
    if (!check.ok) return res.status(check.status).json({ success: false, error: check.error });
    try {
        const { getDb } = require('../database');
        const result = await deleteUserData({ db: getDb(), stripe: getStripe(), userId });
        if (!result.deleted) return res.status(404).json({ success: false, error: 'Account not found' });
        req.session.destroy(() => {
            res.json({ success: true });
        });
    } catch (error) {
        console.error('Delete account failed:', error);
        res.status(500).json({
            success: false,
            error: 'Something went wrong while deleting your account. Please try again, or email admin@hanbokstudy.com and we will finish it.',
        });
    }
};

module.exports = { deleteAccount, deleteUserData, checkRequest, hasLiveSubscription, OWNED, CONFIRM_WORD };
