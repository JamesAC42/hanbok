// One free question to Horang from the /tutor page.
// Signed out: no account needed. The answer streams like a normal Tutor reply
// and is kept in tutor_tries so that, if the visitor signs up within a day,
// POST /api/tutor/try/claim turns it into their first Tutor conversation.
// Free accounts (they can't start blank chats) get one too, per account
// instead of per IP, and it is saved straight into their chats.
//
// What tutor_tries keeps, and for how long:
//   - the question and answer text: until the try is saved as a chat (then it
//     lives only in that account's chat) or, if nobody claims it, until the
//     one-day claim window ends (scrubUnclaimedTries, run hourly by
//     services/tutorTryCleanup.js);
//   - the IP address (and the account id for a free account's try): until a
//     TTL index deletes the whole record TRY_TTL_DAYS after it was asked. The
//     once-a-week limit needs them for that long, so TUTOR_TRY_DAYS can't go
//     past TRY_TTL_DAYS - 1.
//
// Flags (server/config/flags.<target>.env):
//   TUTOR_TRY_ENABLED   'false' turns the free question off (default on)
//   TUTOR_TRY_DAILY_CAP free questions answered per UTC day, site-wide (default 200)
//   TUTOR_TRY_DAYS      window for the per-IP limit, in days (default 7, at most 7)
//   TUTOR_TRY_PER_IP    free questions per IP in that window (default 1)
//   TUTOR_TRY_FREE_ACCOUNTS 'false' stops free accounts getting one (default on)
//   TUTOR_TRY_PER_ACCOUNT   free questions per free account in that window (default 1)
const crypto = require('crypto');
const { getDb } = require('../../database');
const { clientIp } = require('../../utils/authRateLimit');
const { logTutorEvent } = require('../../lib/tutorEvents');
const SupportedLanguages = require('../../supported_languages');
const { tutorModelConfig } = require('../../llm/tutorModel');
const { wantsParts } = require('../../lib/tutorParts');

const MAX_QUESTION = 300;
const CLAIM_HOURS = 24;
const HOUR_MS = 60 * 60 * 1000;
// Whole try records (with the IP) are deleted this many days after they were asked.
const TRY_TTL_DAYS = 8;
// A claim that crashed mid-save frees the try again after this long.
const CLAIM_LOCK_MS = 60 * 1000;

const intFlag = (name, fallback) => {
    const n = parseInt(process.env[name], 10);
    return Number.isNaN(n) || n < 0 ? fallback : n;
};

const tryConfig = () => ({
    enabled: String(process.env.TUTOR_TRY_ENABLED || '').toLowerCase() !== 'false',
    dailyCap: intFlag('TUTOR_TRY_DAILY_CAP', 200),
    days: Math.min(TRY_TTL_DAYS - 1, Math.max(1, intFlag('TUTOR_TRY_DAYS', 7))),
    perIp: Math.max(1, intFlag('TUTOR_TRY_PER_IP', 1)),
    freeAccounts: String(process.env.TUTOR_TRY_FREE_ACCOUNTS || '').toLowerCase() !== 'false',
    perAccount: Math.max(1, intFlag('TUTOR_TRY_PER_ACCOUNT', 1)),
});

// Trimmed question with runs of spaces collapsed, or null if it can't be asked.
const cleanQuestion = (value) => {
    if (typeof value !== 'string') return null;
    const q = value.replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '').replace(/[ \t]+/g, ' ').trim();
    if (q.length < 2 || q.length > MAX_QUESTION) return null;
    return q;
};

// Any language the Tutor teaches, except English (answers are in English).
const tryLanguage = (value) => (
    typeof value === 'string' && value !== 'en' && Object.prototype.hasOwnProperty.call(SupportedLanguages, value)
        ? value
        : 'ko'
);

const startOfUtcDay = (now) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

// Why this visitor can't ask right now, or null if they can.
// 'used': this IP (or, for a free account, this account) already had its free
// question(s) in the last `days` days.
// 'busy': the site-wide daily cap is reached.
const blockReason = async (db, ip, now = new Date(), userId = null) => {
    const { enabled, dailyCap, days, perIp, perAccount } = tryConfig();
    if (!enabled) return 'off';
    const since = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
    if (userId) {
        const mine = await db.collection('tutor_tries').countDocuments({ userId, createdAt: { $gte: since } }, { limit: perAccount });
        if (mine >= perAccount) return 'used';
    } else if (ip) {
        const mine = await db.collection('tutor_tries').countDocuments({ ip, userId: null, createdAt: { $gte: since } }, { limit: perIp });
        if (mine >= perIp) return 'used';
    }
    const today = await db.collection('tutor_tries').countDocuments({ createdAt: { $gte: startOfUtcDay(now) } });
    if (today >= dailyCap) return 'busy';
    return null;
};

const REFUSALS = {
    off: 'The free question is off right now. Make a free account to ask Horang.',
    used: 'You already used your free question this week. Make a free account to keep asking.',
    busy: 'Horang has answered a lot of free questions today. Make a free account to ask yours.',
    signedIn: 'You are signed in, so ask on the Tutor page.',
};
// The same reasons, told to someone on a free account.
const ACCOUNT_REFUSALS = {
    off: 'The free question is off right now. Break down a sentence and ask Horang about it.',
    used: 'You used this week\'s free question. Break down a sentence and ask Horang about it, or try Plus to ask about anything.',
    busy: 'Horang has answered a lot of free questions today. Break down a sentence and ask about it instead.',
};

// The signed-in account asking, with its tier, or null when signed out.
const accountOf = async (db, req) => {
    const sessionUser = req.session?.user;
    if (!sessionUser?.userId) return null;
    const user = await db.collection('users').findOne({ userId: sessionUser.userId }, { projection: { userId: 1, tier: 1 } });
    return user || { userId: sessionUser.userId, tier: sessionUser.tier || 0 };
};

// Paid plans start blank chats on the Tutor page itself.
const canUseTry = (account) => !account || ((account.tier || 0) === 0 && tryConfig().freeAccounts);

// GET /api/tutor/try: can this visitor still ask their free question?
async function tryStatus(req, res) {
    try {
        const db = getDb();
        const account = await accountOf(db, req);
        if (!canUseTry(account)) return res.json({ canAsk: false, reason: 'signedIn' });
        const reason = await blockReason(db, account ? null : clientIp(req), new Date(), account?.userId);
        const refusals = account ? ACCOUNT_REFUSALS : REFUSALS;
        res.json({ canAsk: !reason, reason: reason || null, message: reason ? refusals[reason] : null, account: account ? 'free' : null });
    } catch (error) {
        console.error('tutor try status', error);
        res.json({ canAsk: true, reason: null });
    }
}

const sse = (res, data) => res.write(`data: ${JSON.stringify(data)}\n\n`);

// POST /api/tutor/try { question, language }: streams Horang's answer as
// server-sent events in the same shape as /messages/stream (aiChunk, then
// aiComplete, which carries tryId for the claim after sign-up, or for a free
// account the conversationId it was saved as).
async function askTry(req, res) {
    const question = cleanQuestion(req.body?.question);
    const language = tryLanguage(req.body?.language);
    if (!question) return res.status(400).json({ success: false, message: `Ask a question of up to ${MAX_QUESTION} characters.` });

    const db = getDb();
    const ip = clientIp(req);
    let account;
    let reason;
    try {
        account = await accountOf(db, req);
        if (!canUseTry(account)) return res.status(409).json({ success: false, reason: 'signedIn', message: REFUSALS.signedIn });
        reason = await blockReason(db, account ? null : ip, new Date(), account?.userId);
    } catch (error) {
        console.error('tutor try limit', error);
        return res.status(500).json({ success: false, message: 'Horang could not answer just now. Try again in a moment.' });
    }
    if (reason) return res.status(429).json({ success: false, reason, message: (account ? ACCOUNT_REFUSALS : REFUSALS)[reason] });

    // Hold the slot before the model runs, so a double click can't ask twice.
    const tryId = crypto.randomBytes(12).toString('hex');
    const createdAt = new Date();
    await db.collection('tutor_tries').insertOne({ tryId, ip, userId: account?.userId ?? null, question, language, answer: null, createdAt, claimedBy: null });

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();
    res.write(':\n');
    sse(res, { type: 'connected' });

    const started = Date.now();
    let firstChunkMs = null;
    const fail = async (error) => {
        console.error('tutor try answer', error?.message || error);
        // Give the slot back: a failed answer shouldn't use up the free question.
        await db.collection('tutor_tries').deleteOne({ tryId }).catch(() => {});
        if (res.writableEnded) return;
        sse(res, { type: 'error', error: 'Horang could not answer just now. Try again in a moment.' });
        res.write('data: [DONE]\n\n');
        res.end();
    };

    try {
        // Required here so the pure helpers above load without an OpenAI key (tests).
        const { generateTutorResponseStream } = require('../../llm/tutorResponseStream');
        await generateTutorResponseStream(
            question,
            language,
            'en',
            null,
            [],
            (chunk) => {
                if (firstChunkMs === null) firstChunkMs = Date.now() - started;
                sse(res, { type: 'aiChunk', chunk });
            },
            async (answer) => {
                const replyMs = Date.now() - started;
                await db.collection('tutor_tries').updateOne({ tryId }, { $set: { answer, replyMs, firstChunkMs, model: tutorModelConfig().model } });
                // A free account's question goes straight into its chats.
                const conversationId = account ? await saveTryAsConversation(db, tryId, account).catch((error) => {
                    console.error('tutor try save', error);
                    return null;
                }) : null;
                sse(res, { type: 'aiComplete', content: answer, tryId, conversationId });
                res.write('data: [DONE]\n\n');
                res.end();
            },
            fail,
            // Follow-up questions lead into the account; a sentence to write would be lost.
            { parts: wantsParts(req.body?.parts), skip: ['write'] }
        );
    } catch (error) {
        await fail(error);
    }
}

// The conversation and its two messages a claimed try becomes.
const claimedConversation = ({ tryDoc, user, conversationId, userMessageId, aiMessageId, now }) => {
    const title = tryDoc.question.length <= 50 ? tryDoc.question : `${tryDoc.question.slice(0, 47)}...`;
    return {
        conversation: {
            conversationId,
            userId: user.userId,
            title,
            sentenceId: null,
            dateCreated: tryDoc.createdAt,
            lastUpdated: now,
            messageCount: 2,
            userMessageCount: 1,
            isDeleted: false,
            targetLanguage: tryDoc.language,
            tier: user.tier || 0,
            source: tryDoc.userId ? 'account_try' : 'public_try',
        },
        messages: [
            { messageId: userMessageId, conversationId, role: 'user', content: tryDoc.question, timestamp: tryDoc.createdAt },
            { messageId: aiMessageId, conversationId, role: 'assistant', content: tryDoc.answer, timestamp: new Date(tryDoc.createdAt.getTime() + (tryDoc.replyMs || 0)), ...(tryDoc.model ? { model: tryDoc.model } : {}) },
        ],
    };
};

const withoutKey = (doc, key) => {
    const { [key]: _drop, ...rest } = doc;
    return rest;
};

// Thrown when another request is saving the same try right now; the caller
// should try again in a moment (the claim endpoint answers 409).
class TryBusyError extends Error {
    constructor() {
        super('This free question is being saved right now.');
        this.code = 'TRY_BUSY';
    }
}

// Turns an answered try into a conversation owned by `user`, exactly once, and
// can be retried after any failure:
//   - a try already saved for this account resolves to that same chat;
//   - a short lock (claimLock) keeps two requests from saving it at once;
//   - the ids are reserved once and kept on the try (claimIds), and the chat and
//     messages are upserted by those ids, so a retry after a half-finished save
//     finishes it instead of making a second chat;
//   - once saved, the question and answer are removed from tutor_tries.
// Resolves the conversationId, or null when there is nothing to claim (expired,
// unanswered, someone else's, or already in another account).
// `nextId` and `now` are for tests.
async function saveTryAsConversation(db, tryId, user, { now = new Date(), nextId } = {}) {
    // Lazy: conversations.js is the big controller; only this needs its id counter.
    const getNextSequence = nextId || require('./conversations').getNextSequence;
    const tries = db.collection('tutor_tries');
    const uid = user.userId;

    const saved = await tries.findOne({ tryId, claimedBy: uid, conversationId: { $type: 'number' } }, { projection: { conversationId: 1 } });
    if (saved) return saved.conversationId;

    const since = new Date(now.getTime() - CLAIM_HOURS * HOUR_MS);
    const lock = crypto.randomBytes(8).toString('hex');
    const locked = await tries.findOneAndUpdate(
        {
            tryId,
            answer: { $type: 'string' },
            createdAt: { $gte: since },
            conversationId: null,
            claimedBy: { $in: [null, uid] },
            // A free account's own question can only go into that account.
            userId: { $in: [null, uid] },
            $or: [{ claimLock: null }, { claimLockAt: { $lt: new Date(now.getTime() - CLAIM_LOCK_MS) } }],
        },
        { $set: { claimedBy: uid, claimedAt: now, claimLock: lock, claimLockAt: now } },
        { returnDocument: 'after' }
    );
    const tryDoc = locked?.value ?? locked;
    if (!tryDoc?.tryId) {
        const busy = await tries.findOne({ tryId, conversationId: null, claimLock: { $type: 'string' }, claimLockAt: { $gte: new Date(now.getTime() - CLAIM_LOCK_MS) } }, { projection: { tryId: 1 } });
        if (busy) throw new TryBusyError();
        return null;
    }

    const mine = { tryId, claimLock: lock };
    let ids = tryDoc.claimIds;
    try {
        if (!ids) {
            ids = {
                conversationId: await getNextSequence('conversationId'),
                userMessageId: await getNextSequence('messageId'),
                aiMessageId: await getNextSequence('messageId'),
            };
            await tries.updateOne(mine, { $set: { claimIds: ids } });
        }
        const { conversation, messages } = claimedConversation({ tryDoc, user, ...ids, now });
        await db.collection('conversations').updateOne(
            { conversationId: ids.conversationId, userId: uid },
            { $setOnInsert: withoutKey(withoutKey(conversation, 'conversationId'), 'userId') },
            { upsert: true }
        );
        for (const message of messages) {
            await db.collection('conversation_messages').updateOne(
                { conversationId: ids.conversationId, messageId: message.messageId },
                { $setOnInsert: withoutKey(withoutKey(message, 'conversationId'), 'messageId') },
                { upsert: true }
            );
        }
        await tries.updateOne(mine, {
            $set: { conversationId: ids.conversationId },
            $unset: { claimLock: '', claimLockAt: '', question: '', answer: '' },
        });
    } catch (error) {
        await tries.updateOne(mine, { $unset: { claimLock: '', claimLockAt: '' } }).catch(() => {});
        throw error;
    }
    const from = tryDoc.userId ? 'account_try' : 'public_try';
    logTutorEvent(db, { type: 'chat_start', conversationId: ids.conversationId, userId: uid, tier: user.tier || 0, meta: { from, on: tryDoc.language } });
    return ids.conversationId;
}

// Deletes the question and answer text of tries whose claim window has ended
// (with an hour to spare for a save in flight). Resolves how many it cleared.
async function scrubUnclaimedTries(db, now = new Date()) {
    const result = await db.collection('tutor_tries').updateMany(
        {
            createdAt: { $lt: new Date(now.getTime() - (CLAIM_HOURS + 1) * HOUR_MS) },
            $or: [{ question: { $exists: true } }, { answer: { $exists: true } }],
        },
        { $unset: { question: '', answer: '' } }
    );
    return result?.modifiedCount || 0;
}

// POST /api/tutor/try/claim { tryId } (signed in): the free question and its
// answer become a Tutor conversation in this account, once. Answers
// { conversationId } or { conversationId: null } when there is nothing to claim.
async function claimTry(req, res) {
    try {
        const tryId = typeof req.body?.tryId === 'string' && /^[a-f0-9]{24}$/.test(req.body.tryId) ? req.body.tryId : null;
        if (!tryId) return res.json({ conversationId: null });
        const db = getDb();
        const userId = req.session.user.userId;
        const user = await db.collection('users').findOne({ userId }, { projection: { userId: 1, tier: 1 } });
        if (!user) return res.json({ conversationId: null });
        const conversationId = await saveTryAsConversation(db, tryId, user);
        res.json({ conversationId });
    } catch (error) {
        // The browser keeps the question and asks again on anything but a 200.
        if (error.code === 'TRY_BUSY') return res.status(409).json({ conversationId: null, busy: true });
        console.error('tutor try claim', error);
        res.status(500).json({ conversationId: null });
    }
}

module.exports = { askTry, tryStatus, claimTry, cleanQuestion, tryLanguage, tryConfig, blockReason, canUseTry, claimedConversation, saveTryAsConversation, scrubUnclaimedTries, startOfUtcDay, MAX_QUESTION, CLAIM_HOURS, TRY_TTL_DAYS };
