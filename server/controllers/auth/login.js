require('dotenv').config();
const { OAuth2Client } = require('google-auth-library');
const { getDb } = require('../../database');
const { FREE_WEEKLY_SENTENCES, carriedWeekSentences } = require('../../utils/sentenceQuota');
const polyfillData = require('../../migrations/user_polyfill');
const getPreviousSunday = require('../../utils/getPreviousSunday');
const { FREE_TIER_WEEKLY_ANALYSIS_LIMIT } = require('./extendedTextRateLimits');
const { sanitizeAttribution } = require('../../utils/attribution');
const { autoTrialFields, expireIfDue, trialEndsAt, trialEndedAt, trialWaitingDays, cardTrialDays } = require('../../utils/autoTrial');
const { giftEndsAt } = require('../../utils/giftPlus');
const { onboardingStatus } = require('../../utils/onboarding');
const { findInviter, newAccountFields, recordInvite } = require('../../utils/invites');
const { bonusLastDay } = require('../../utils/dailyBonus');
const { visitorIdentifier } = require('../../utils/clientIp');

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const login = async (req, res, redisClient) => {
    const { token, attribution } = req.body;
    if (!token) {
        return res.status(500).send({ success: false, message: "Invalid token" });
    }

    try {
        const ticket = await client.verifyIdToken({
            idToken: token,
            audience: process.env.GOOGLE_CLIENT_ID
        });

        const payload = ticket.getPayload();
        
        const googleId = payload['sub'] ? String(payload['sub']) : null;
        const email = payload['email'].toLowerCase();
        const name = payload['name'];

        const db = getDb();
        const usersCollection = db.collection('users');

        let isNewUser = false;

        // Find existing user by googleId (primary) or email (fallback)
        let user = await usersCollection.findOne({
            $expr: { $eq: [{ $toString: "$googleId" }, googleId] }
        });

        if (!user) {
            user = await usersCollection.findOne({ email });

            if (user) {
                // Attach googleId to existing account (e.g., first-time Google login)
                const existingGoogleId = user.googleId ? String(user.googleId) : null;
                if (existingGoogleId && existingGoogleId !== googleId) {
                    return res.status(409).json({
                        success: false,
                        message: 'This email is already linked to a different Google account.'
                    });
                }

                const updates = {};
                if (!existingGoogleId) updates.googleId = googleId;
                if (user.name !== name) updates.name = name;
                // Google proves this person owns the address. If the account was an
                // unverified email signup, someone else may have made it with their
                // address, so drop that password: only Google signs in from now on.
                const takeOver = !existingGoogleId && user.verified === false;
                if (takeOver) updates.verified = true;

                if (Object.keys(updates).length > 0) {
                    const updatedUser = await usersCollection.findOneAndUpdate(
                        { _id: user._id },
                        takeOver ? { $set: updates, $unset: { password: '' } } : { $set: updates },
                        { returnDocument: 'after' }
                    );
                    user = updatedUser.value || user;
                }
            }
        } else {
            // Existing Google user logging in with an updated email/name
            const updates = {};

            if (user.email !== email) {
                // Ensure the new email isn't already taken by another account
                const emailOwner = await usersCollection.findOne({ email, _id: { $ne: user._id } });
                if (!emailOwner) {
                    updates.email = email;
                } else {
                    console.warn(`Google login email conflict for googleId ${googleId}; keeping current email ${user.email}`);
                }
            }

            if (String(user.googleId) !== googleId) {
                updates.googleId = googleId;
            }

            if (user.name !== name) {
                updates.name = name;
            }

            if (Object.keys(updates).length > 0) {
                const updatedUser = await usersCollection.findOneAndUpdate(
                    { _id: user._id },
                    { $set: updates },
                    { returnDocument: 'after' }
                );
                user = updatedUser.value || user;
            }
        }

        if (!user) {
            // Get the next user ID
            const counterDoc = await db.collection('counters').findOneAndUpdate(
                { _id: 'userId' },
                { $inc: { seq: 1 } },
                { upsert: true, returnDocument: 'after' }
            );

            const cleanAttribution = sanitizeAttribution(attribution);
            const inviter = await findInviter(db, cleanAttribution);

            // Create new user
            user = {
                userId: counterDoc.seq,
                name,
                email,
                googleId,
                dateCreated: new Date(),
                tier: 0,
                remainingAudioGenerations: 10,
                maxSavedSentences:30,
                maxSavedWords:60,
                feedbackAudioCreditRedeemed: false,
                remainingImageExtracts: 20,
                remainingSentenceAnalyses: 0,
                ...autoTrialFields(),
                ...newAccountFields(inviter)
            };

            if (cleanAttribution) {
                user.attribution = cleanAttribution;
            }

            await usersCollection.insertOne(user);
            await recordInvite(db, user);
            isNewUser = true;
            
            // Check if we have rate limit data for this IP and migrate it to the new user account
            const ipAddress = visitorIdentifier(req);
            const existingIpRateLimit = await db.collection('rate_limits').findOne({ 
                identifier: ipAddress,
                identifierType: 'ipAddress'
            });

            console.log("existingIpRateLimit", existingIpRateLimit);
            
            if (existingIpRateLimit) {
                // Create a new rate limit record for the user based on their IP usage
                const userRateLimit = {
                    identifier: user.userId.toString(),
                    identifierType: 'userId',
                    totalSentences: existingIpRateLimit.totalSentences,
                    weekSentences: carriedWeekSentences(existingIpRateLimit.weekSentences),
                    weekStartDate: existingIpRateLimit.weekStartDate,
                    lastUpdated: new Date()
                };
                
                await db.collection('rate_limits').insertOne(userRateLimit);
            }
        }

        try {
            user = await polyfillData(user, db);
            user = await expireIfDue(db, user);
        } catch (polyfillError) {
            console.error('Error during user data polyfill:', polyfillError);
            // Continue with the login process even if polyfill fails
            // This ensures users can still log in even if there's a schema validation issue
        }

        req.session.user = { userId: user.userId };

        console.log("set session user to ", user.userId);

        // For free users, get their rate limit information
        let weekSentencesUsed = 0;
        let weekSentencesTotal = FREE_WEEKLY_SENTENCES; // Free weekly quota (utils/sentenceQuota)
        let weekSentencesRemaining = weekSentencesTotal;
        let weekExtendedTextUsed = 0;
        let weekExtendedTextTotal = user.tier === 0 ? FREE_TIER_WEEKLY_ANALYSIS_LIMIT : null;
        let weekExtendedTextRemaining = weekExtendedTextTotal;
        
        if (user.tier === 0) {
            const userId = user.userId.toString();
            const weekStartDate = getPreviousSunday();
            
            // Get user's rate limit record
            let rateLimitRecord = await db.collection('rate_limits').findOne({ 
                identifier: userId,
                identifierType: 'userId'
            });
            
            if (rateLimitRecord) {
                // Check if we need to reset the weekly counter for a new week
                if (rateLimitRecord.weekStartDate < weekStartDate) {
                    // Reset weekly counter if we're in a new week
                    await db.collection('rate_limits').updateOne(
                        { identifier: userId, identifierType: 'userId' },
                        { 
                            $set: { 
                                weekSentences: 0, 
                                weekStartDate, 
                                lastUpdated: new Date()
                            }
                        }
                    );
                    weekSentencesUsed = 0;
                } else {
                    weekSentencesUsed = rateLimitRecord.weekSentences;
                    if (rateLimitRecord.weekExtendedTextAnalyses === undefined) {
                        weekExtendedTextUsed = 0;
                    } else {
                        weekExtendedTextUsed = rateLimitRecord.weekExtendedTextAnalyses;
                    }
                }
            } else {
                // Ensure we have a baseline record for future tracking
                await db.collection('rate_limits').insertOne({
                    identifier: userId,
                    identifierType: 'userId',
                    totalSentences: 0,
                    weekSentences: 0,
                    weekStartDate,
                    weekExtendedTextAnalyses: 0,
                    totalExtendedTextAnalyses: 0,
                    lastUpdated: new Date()
                });
                weekSentencesUsed = 0;
                weekExtendedTextUsed = 0;
            }
            
            weekSentencesRemaining = Math.max(0, weekSentencesTotal - weekSentencesUsed);
            weekExtendedTextRemaining = Math.max((weekExtendedTextTotal || 0) - weekExtendedTextUsed, 0);
        } else {
            weekExtendedTextTotal = null;
            weekExtendedTextRemaining = null;
        }

        res.status(200).json({
            success: true,
            isNewUser,
            user: {
                userId: user.userId,
                name: user.name,
                email: user.email,
                dateCreated: user.dateCreated,
                tier: user.tier,
                lifetime: !!user.lifetime?.purchasedAt,
                // A lifetime buyer's old plan that hasn't ended yet: keep the billing link so they can check it.
                lifetimeOldPlanOpen: !!user.lifetime?.purchasedAt && !!user.subscription?.stripeSubscriptionId && user.subscription?.status !== 'cancelled',
                // The last charge failed and Stripe is retrying: Plus is paused until it goes through (utils/fixCard).
                paymentFailed: !user.lifetime?.purchasedAt && user.subscription?.status === 'past_due',
                remainingAudioGenerations: user.remainingAudioGenerations,
                maxSavedSentences: user.maxSavedSentences,
                maxSavedWords: user.maxSavedWords,
                feedbackAudioCreditRedeemed: user.feedbackAudioCreditRedeemed || false,
                heardFrom: user.attribution?.heardFrom || null,
                // First-run questions and plan (utils/onboarding)
                onboarding: onboardingStatus(user),
                plusTrialEndsAt: trialEndsAt(user),
                plusTrialEndedAt: trialEndedAt(user),
                // Same as /api/session, so offers work right after signing in
                plusTrialWaitingDays: trialWaitingDays(user),
                plusCardTrialDays: cardTrialDays(user),
                // Free Plus from inviting a friend: when it ends (utils/giftPlus)
                plusGiftEndsAt: giftEndsAt(user),
                // Signed up through a friend's invite link (utils/invites)
                invited: !!user.referredBy,
                remainingImageExtracts: user.remainingImageExtracts,
                remainingSentenceAnalyses: user.remainingSentenceAnalyses || 0,
                hasUsedFreeTrial: user.hasUsedFreeTrial || false,
                signupSheet: user.signupSheet || null,
                dailyBonus: user.dailyBonus || null,
                dailyBonusLastDay: bonusLastDay(user),
                nextLine: user.nextLine || null,
                weekSentencesUsed,
                weekSentencesTotal,
                weekSentencesRemaining,
                weekExtendedTextUsed,
                weekExtendedTextTotal,
                weekExtendedTextRemaining
            }
        });

    } catch (error) {
        console.error('Error verifying Google token:', error);
        res.status(401).json({ message: 'Authentication failed' });
    }
}

module.exports = login;
