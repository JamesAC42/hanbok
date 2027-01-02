const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../../database');
const { sendVerificationEmail } = require('../../utils/emailService');
const polyfillData = require('../../migrations/user_polyfill');
const { sanitizeAttribution } = require('../../utils/attribution');
const { autoTrialFields } = require('../../utils/autoTrial');
const { findInviter, newAccountFields, recordInvite } = require('../../utils/invites');
const { carriedWeekSentences } = require('../../utils/sentenceQuota');
const nameFromEmail = require('../../utils/nameFromEmail');
const { visitorIdentifier } = require('../../utils/clientIp');

const EMAIL = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

// Email-only sign-up from the card under a free breakdown (PhraseKeep, v=email1):
// no password and no second form. A new address gets an account and is signed
// in at once, like /api/register + /api/login-email do, and gets the usual
// "confirm your email" message. A password can be set later with "Forgot
// password" (signupMethod emailLink), or they sign in with Google.
// An address that already has an account is never signed in from here.
const startEmail = async (req, res, redisClient) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!EMAIL.test(email) || email.length > 254) {
        return res.status(400).json({ success: false, message: 'Please enter a valid email address' });
    }

    try {
        const db = getDb();
        const users = db.collection('users');

        if (await users.findOne({ email })) {
            return res.status(409).json({ success: false, exists: true, message: 'You already have an account. Sign in to keep these words.' });
        }

        const counter = await db.collection('counters').findOneAndUpdate(
            { _id: 'userId' },
            { $inc: { seq: 1 } },
            { upsert: true, returnDocument: 'after' }
        );
        const name = nameFromEmail(email);
        const attribution = sanitizeAttribution(req.body?.attribution);
        const inviter = await findInviter(db, attribution);

        let user = {
            userId: counter.seq,
            name,
            email,
            password: null,
            googleId: null,
            verified: false,
            signupMethod: 'emailLink',
            dateCreated: new Date(),
            tier: 0,
            remainingAudioGenerations: 10,
            maxSavedSentences: 30,
            maxSavedWords: 60,
            feedbackAudioCreditRedeemed: false,
            remainingImageExtracts: 20,
            remainingSentenceAnalyses: 0,
            ...autoTrialFields(),
            ...newAccountFields(inviter)
        };
        if (attribution) user.attribution = attribution;

        try {
            await users.insertOne(user);
        } catch (error) {
            // Two taps at once: the unique email index keeps one account.
            if (error?.code === 11000) {
                return res.status(409).json({ success: false, exists: true, message: 'You already have an account. Sign in to keep these words.' });
            }
            throw error;
        }
        await recordInvite(db, user);

        // This week's signed-out tries carry over, capped like login.js does.
        const ipAddress = visitorIdentifier(req);
        const ipRecord = await db.collection('rate_limits').findOne({ identifier: ipAddress, identifierType: 'ipAddress' });
        if (ipRecord) {
            await db.collection('rate_limits').insertOne({
                identifier: user.userId.toString(),
                identifierType: 'userId',
                totalSentences: ipRecord.totalSentences,
                weekSentences: carriedWeekSentences(ipRecord.weekSentences),
                weekStartDate: ipRecord.weekStartDate,
                lastUpdated: new Date()
            });
        }

        const code = uuidv4();
        await redisClient.setEx(`verification:${code}`, 86400, email);
        const baseUrl = process.env.LOCAL === 'true' ? 'http://localhost:3000' : 'https://hanbokstudy.com';
        sendVerificationEmail(email, `${baseUrl}/verify?code=${code}`, name)
            .then((result) => { if (!result?.success) console.error('Email start: verification email failed:', result?.error); })
            .catch((error) => console.error('Email start: verification email failed:', error.message));

        try { user = await polyfillData(user, db); } catch (error) { console.error('Email start polyfill:', error.message); }

        req.session.user = { userId: user.userId };
        console.log(`Email start: new account ${user.userId}`);
        return res.status(201).json({ success: true, user: { userId: user.userId, name: user.name, email: user.email } });
    } catch (error) {
        console.error('Email start error:', error);
        return res.status(500).json({ success: false, message: 'Could not create your account. Please try again.' });
    }
};

module.exports = { startEmail };
