const { getDb } = require('../../database');
const { FREE_WEEKLY_SENTENCES } = require('../../utils/sentenceQuota');
const polyfillData = require('../../migrations/user_polyfill');
const getPreviousSunday = require('../../utils/getPreviousSunday');
const { FREE_TIER_WEEKLY_ANALYSIS_LIMIT } = require('./extendedTextRateLimits');
const { expireIfDue, trialEndsAt, trialEndedAt, startReturningTrialIfEligible, trialWaitingDays, cardTrialDays } = require('../../utils/autoTrial');
const { giftEndsAt } = require('../../utils/giftPlus');
const { onboardingStatus } = require('../../utils/onboarding');
const { recordDevice } = require('../../utils/devices');
const { bonusLastDay } = require('../../utils/dailyBonus');

const getSession = async (req, res) => {
    
    if (!req.session.user) {
        return res.status(401).json({ 
            success: false,
            message: 'No active session'
        });
    }

    try {
        const db = getDb();
        let user = await db.collection('users').findOne(
            { userId: req.session.user.userId }
        );

        if (!user) {
            req.session.destroy();
            return res.status(401).json({ 
                success: false,
                message: 'Invalid session'
            });
        }

        // Phone or computer, for the admin Android tester list. Not awaited.
        recordDevice(db, user, req);

        user = await polyfillData(user, db);
        user = await expireIfDue(db, user);
        user = await startReturningTrialIfEligible(db, user);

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
                        { identifier: userId },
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

        let userData = {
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
            verified: user.verified !== undefined ? user.verified : true, // Default to true for existing users
            remainingAudioGenerations: user.remainingAudioGenerations ? user.remainingAudioGenerations : 0,
            maxSavedSentences: user.maxSavedSentences ? user.maxSavedSentences : 0,
            maxSavedWords: user.maxSavedWords ? user.maxSavedWords : 0,
            feedbackAudioCreditRedeemed: user.feedbackAudioCreditRedeemed || false,
            heardFrom: user.attribution?.heardFrom || null,
            // First-run questions and plan (utils/onboarding)
            onboarding: onboardingStatus(user),
            plusTrialEndsAt: trialEndsAt(user),
            plusTrialEndedAt: trialEndedAt(user),
            plusTrialSource: trialEndsAt(user) ? (user.autoTrial.source || 'signup') : null,
            // Days of Plus the first breakdown will start (TRIAL_STARTS_AT_FIRST_BREAKDOWN); 0 when none
            plusTrialWaitingDays: trialWaitingDays(user),
            // Days of Plus a card trial at checkout would give (no-card trial off); 0 when none
            plusCardTrialDays: cardTrialDays(user),
            // Free Plus from inviting a friend: when it ends (utils/giftPlus)
            plusGiftEndsAt: giftEndsAt(user),
            // Signed up through a friend's invite link (utils/invites)
            invited: !!user.referredBy,
            remainingImageExtracts: user.remainingImageExtracts ? user.remainingImageExtracts : 0,
            remainingSentenceAnalyses: user.remainingSentenceAnalyses ? user.remainingSentenceAnalyses : 0,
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
        };

        res.json({
            success: true,
            user: userData
        });

    } catch (error) {
        console.error('Session retrieval error:', error);
        res.status(500).json({ 
            success: false,
            message: 'Failed to retrieve session'
        });
    }
};

module.exports = getSession;
