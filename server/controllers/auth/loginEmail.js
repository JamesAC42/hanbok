const bcrypt = require('bcrypt');
const { getDb } = require('../../database');
const { FREE_WEEKLY_SENTENCES } = require('../../utils/sentenceQuota');
const polyfillData = require('../../migrations/user_polyfill');
const getPreviousSunday = require('../../utils/getPreviousSunday');
const { FREE_TIER_WEEKLY_ANALYSIS_LIMIT } = require('./extendedTextRateLimits');
const { expireIfDue, trialEndsAt, trialEndedAt, trialWaitingDays, cardTrialDays } = require('../../utils/autoTrial');
const { giftEndsAt } = require('../../utils/giftPlus');
const { onboardingStatus } = require('../../utils/onboarding');
const { bonusLastDay } = require('../../utils/dailyBonus');

const loginEmail = async (req, res, redisClient) => {
    const { email, password } = req.body;

    // Basic validation
    if (!email || !password) {
        return res.status(400).json({
            success: false,
            message: 'Email and password are required'
        });
    }

    try {
        const db = getDb();
        const usersCollection = db.collection('users');

        // Find user by email
        let user = await usersCollection.findOne({ 
            email: email.toLowerCase() 
        });

        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'Invalid email or password'
            });
        }

        // Check if this is an email/password user (not OAuth)
        if (!user.password && user.signupMethod === 'emailLink' && !user.googleId) {
            return res.status(401).json({
                success: false,
                message: 'This account has no password yet. Use "Forgot password" to set one, or sign in with Google.'
            });
        }
        if (!user.password) {
            return res.status(401).json({
                success: false,
                message: 'This account was created with Google. Please sign in with Google.'
            });
        }

        // Verify password
        const isPasswordValid = await bcrypt.compare(password, user.password);
        if (!isPasswordValid) {
            return res.status(401).json({
                success: false,
                message: 'Invalid email or password'
            });
        }

        // Unverified accounts can sign in too: verification only confirms the
        // address, and a broken mailbox used to lock every email signup out.

        // Apply polyfill data
        try {
            user = await polyfillData(user, db);
            user = await expireIfDue(db, user);
        } catch (polyfillError) {
            console.error('Error during user data polyfill:', polyfillError);
            // Continue with login process even if polyfill fails
        }

        // Set session
        req.session.user = { userId: user.userId };

        console.log("Set session user to", user.userId);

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
                                weekExtendedTextAnalyses: 0,
                                weekStartDate, 
                                lastUpdated: new Date()
                            }
                        }
                    );
                    weekSentencesUsed = 0;
                    weekExtendedTextUsed = 0;
                    rateLimitRecord.weekExtendedTextAnalyses = 0;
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
                verified: user.verified,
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
        console.error('Email login error:', error);
        res.status(500).json({
            success: false,
            message: 'Login failed. Please try again.'
        });
    }
};

module.exports = loginEmail; 