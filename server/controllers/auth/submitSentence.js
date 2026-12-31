const generateResponse = require('../../llm/generateResponse');
const { newPublicId } = require('../../lib/sentenceKeys');
const { ANALYSIS_TIMEOUT_MS } = require('../../llm/gemini');
const basicPrompt = require('../../llm/prompt');
const chinesePrompt = require('../../llm/prompt_chinese');
const { isChinese } = require('../../llm/chineseScript');
const japanesePrompt = require('../../llm/prompt_japanese');
const russianPrompt = require('../../llm/prompt_russian');
const indonesianPrompt = require('../../llm/prompt_indonesian');
const vietnamesePrompt = require('../../llm/prompt_vietnamese');
const hindiPrompt = require('../../llm/prompt_hindi');
const { translateText } = require('../../llm/translate');
const { typedInLatin } = require('../../utils/typedScript');
const { getDb } = require('../../database');
const { isLongSentenceAudioRestricted } = require('../../utils/audioAccess');
const { needsNewVoices } = require('../../elevenlabs/voices');
const SupportedLanguages = require('../../supported_languages');
const getPreviousSunday = require('../../utils/getPreviousSunday');
const { weeklySentenceQuota, quotaExceededMessage, anonWeeklySentences, carriedWeekSentences } = require('../../utils/sentenceQuota');
const { isDailySentence } = require('../../utils/dailySentence');
const { isStarterLine } = require('../../utils/onboarding');
const { bonusOpenToday, useDailyBonus } = require('../../utils/dailyBonus');
const { startTrialAtFirstBreakdown } = require('../../utils/autoTrial');

const { extractTextFromImage } = require('../../llm/analyzeImage');
const { createAnalysisStream } = require('../../lib/analysisStream');

// Server-Timing header so the browser's network tab shows where a slow
// analysis spent its time (db, cache, llm, save).
const startTiming = () => {
    const parts = [];
    let last = Date.now();
    return {
        mark(name) {
            const now = Date.now();
            parts.push(`${name};dur=${now - last}`);
            last = now;
        },
        header: () => parts.join(', ')
    };
};

const isBase64Image = (str) => {
    if (!str || typeof str !== 'string') return false;
    
    const imgRegex = /^data:image\/(jpeg|jpg|png|gif|webp);base64,/;
    return imgRegex.test(str);
};

// Check if user has exceeded their rate limit quota
const checkRateLimits = async (req, db, { fromPage = false } = {}) => {
    const userId = req.session.user ? req.session.user.userId : null;
    const ipAddress = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
    const weekStartDate = getPreviousSunday();
    
    let user = null;
    // Skip rate limiting for paid users
    if (userId !== null) {
        user = await db.collection('users').findOne({ userId });
        
        // Skip rate limiting for paid users (tier > 0)
        if (user && user.tier > 0) {
            return { 
                hasQuota: true,
                message: null
            };
        }
        
        // Check if free tier user has purchased additional sentence analyses
        if (user) {
            // If remainingSentenceAnalyses is undefined, set it to 0
            if (user.remainingSentenceAnalyses === undefined) {
                await db.collection('users').updateOne(
                    { userId },
                    { $set: { remainingSentenceAnalyses: 0 } }
                );
                user.remainingSentenceAnalyses = 0;
            }
            
            // If user has purchased analyses remaining, use one of those instead of rate limiting
            if (user.remainingSentenceAnalyses > 0) {
                // Decrement the remaining analyses count
                await db.collection('users').updateOne(
                    { userId },
                    { $inc: { remainingSentenceAnalyses: -1 } }
                );
                
                return {
                    hasQuota: true,
                    message: null,
                    usedPurchasedAnalysis: true
                };
            }
        }
    }
    
    // Determine identifier for rate limiting
    const identifier = userId !== null ? userId.toString() : ipAddress;
    const identifierType = userId !== null ? 'userId' : 'ipAddress';
    
    // Get or create rate limit record
    let rateLimitRecord = await db.collection('rate_limits').findOne({ 
        identifier,
        identifierType 
    });
    
    // For logged-in users with no record, check their IP record in case it has usage data
    if (userId !== null && !rateLimitRecord) {
        // New user account with no rate limit record yet
        // Check if we have an IP-based record for this user
        const ipRecord = await db.collection('rate_limits').findOne({ 
            identifier: ipAddress,
            identifierType: 'ipAddress'
        });
        
        if (ipRecord) {
            // Create a new user-based rate limit record using the IP data
            rateLimitRecord = {
                identifier,
                identifierType,
                totalSentences: ipRecord.totalSentences,
                weekSentences: carriedWeekSentences(ipRecord.weekSentences),
                weekStartDate: ipRecord.weekStartDate,
                lastUpdated: new Date()
            };
            
            await db.collection('rate_limits').insertOne(rateLimitRecord);
        }
    }
    
    if (!rateLimitRecord) {
        // Create new record if we don't have one yet
        rateLimitRecord = {
            identifier,
            identifierType,
            totalSentences: 0,
            weekSentences: 0,
            weekStartDate,
            lastUpdated: new Date()
        };
        await db.collection('rate_limits').insertOne(rateLimitRecord);
    } else if (rateLimitRecord.weekStartDate < weekStartDate) {
        // Reset weekly counter if we're in a new week
        await db.collection('rate_limits').updateOne(
            { identifier, identifierType },
            { 
                $set: { 
                    weekSentences: 0, 
                    weekStartDate, 
                    lastUpdated: new Date()
                }
            }
        );
        rateLimitRecord.weekSentences = 0;
        rateLimitRecord.weekStartDate = weekStartDate;
    }
    
    // Check if user has exceeded the weekly quota
    const weeklyLeft = rateLimitRecord.weekSentences < weeklySentenceQuota(identifierType, { fromPage });
    // Free accounts in the daily bonus half get one more on each new day of
    // their first week (utils/dailyBonus); it is marked used once it goes through
    const dailyBonus = !weeklyLeft && identifierType === 'userId' && bonusOpenToday(user);
    const hasQuota = weeklyLeft || dailyBonus;
    
    // Signed-out visitors are asked to make a free account; free accounts to upgrade
    const message = hasQuota ? null : quotaExceededMessage(identifierType);

    // A page try that only went through because of ANON_PAGE_EXTRA
    const pastLimit = hasQuota && identifierType === 'ipAddress'
        && rateLimitRecord.weekSentences >= anonWeeklySentences();
    
    return {
        hasQuota,
        message,
        pastLimit,
        rateLimitRecord,
        ...(dailyBonus ? { usedDailyBonus: true } : {})
    };
};

// Update rate limits after successful sentence generation and check for new notifications
const incrementRateLimitsAndCheckNotifications = async (identifier, identifierType, db, usedPurchasedAnalysis = false, usedDailyBonus = false) => {
    // If the user used a purchased analysis, don't increment rate limits
    if (usedPurchasedAnalysis) {
        return null;
    }

    // Today's extra breakdown (utils/dailyBonus) doesn't count toward the week
    if (usedDailyBonus) {
        await db.collection('rate_limits').updateOne(
            { identifier, identifierType },
            { $inc: { totalSentences: 1 }, $set: { lastUpdated: new Date() } }
        );
        return null;
    }
    
    // First increment the counters
    await db.collection('rate_limits').updateOne(
        { identifier, identifierType },
        { 
            $inc: { 
                totalSentences: 1,
                weekSentences: 1
            },
            $set: { lastUpdated: new Date() }
        }
    );
    
    // Then get the updated record to check thresholds
    const updatedRecord = await db.collection('rate_limits').findOne({ identifier, identifierType });
    if (!updatedRecord) return null;
    
    // Signed-out visitors hit the sign-up wall instead of upgrade notifications
    if (identifierType === 'ipAddress') return null;

    // Check if we've hit any notification thresholds
    const WEEKLY_QUOTA = weeklySentenceQuota(identifierType);
    const remaining = WEEKLY_QUOTA - updatedRecord.weekSentences;
    let notification = null;
    
    // Simply check the current values against our thresholds
    // Halfway notice; skipped when the whole free allowance is only 5
    if (WEEKLY_QUOTA >= 10 && updatedRecord.weekSentences === 5) {
        notification = {
            type: 'firstFiveUsed',
            message: 'You have used 5 out of your 10 free weekly sentence analyses. Consider upgrading to Premium for unlimited analyses.',
            remaining: remaining,
            weekSentencesUsed: updatedRecord.weekSentences,
            weekSentencesTotal: WEEKLY_QUOTA,
            weekSentencesRemaining: remaining
        };
    } else if (remaining === 15) {
        notification = {
            type: 'fifteenRemaining',
            message: 'You have 15 sentence analyses remaining for this week. Upgrade to Premium for unlimited analyses.',
            remaining: remaining,
            weekSentencesUsed: updatedRecord.weekSentences,
            weekSentencesTotal: WEEKLY_QUOTA,
            weekSentencesRemaining: remaining
        };
    } else if (remaining === 5) {
        notification = {
            type: 'fiveRemaining',
            message: 'You only have 5 sentence analyses remaining for this week. Upgrade to Premium or purchase additional analyses.',
            remaining: remaining,
            weekSentencesUsed: updatedRecord.weekSentences,
            weekSentencesTotal: WEEKLY_QUOTA,
            weekSentencesRemaining: remaining
        };
    }
    
    return notification;
};

const submitSentence = async (req, res) => {

    let { text, originalLanguage = 'ko', translationLanguage = 'en', translate = false, translationContext = '' } = req.body;
    // A photo added on the Translate tab is read as a photo, not sent to the
    // translator as text: one cost 500,000 tokens that way, and failed.
    if (isBase64Image(text)) translate = false;

    const userId = req.session.user ? req.session.user.userId : null;
    const db = getDb();
    const timing = startTiming();

    // Validate languages are supported
    if (!SupportedLanguages[originalLanguage] || !SupportedLanguages[translationLanguage]) {
        return res.json({
            message: {
                isValid: false,
                error: {
                    type: "validation",
                    message: "Unsupported language combination"
                }
            }
        });
    }

    // Handle translation mode
    if (translate === true && !text) {
        return res.json({   
            message: {
                isValid: false,
                error: {
                    type: "validation",
                    message: "Text is required for translation"
                }
            }
        });
    }

    if (translate === true) {
        // Checked before the translator is paid to read it
        if (typeof text !== 'string' || text.length > 200) {
            return res.json({
                message: {
                    isValid: false,
                    error: {
                        type: "validation",
                        message: "Text must be between 1 and 200 characters"
                    }
                }
            });
        }

        // Validate translation context
        if (typeof translationContext !== 'string') {
            return res.json({
                message: {
                    isValid: false,
                    error: {
                        type: "validation",
                        message: "Translation context must be a string"
                    }
                }
            });
        }

        if (translationContext.length > 100) {
            return res.json({
                message: {
                    isValid: false,
                    error: {
                        type: "validation",
                        message: "Translation context must be 100 characters or less"
                    }
                }
            });
        }

        try {
            // Translate text from translationLanguage to originalLanguage
            const translationResult = await translateText(
                text, 
                translationLanguage, // Original language is actually the translation language
                originalLanguage,    // Target language is the original language we want to analyze
                translationContext
            );

            if (!translationResult.isValid) {
                return res.json({
                    message: {
                        isValid: false,
                        error: {
                            type: "translation_error",
                            // processing_error carries the model's raw error text
                            message: (translationResult.error?.type !== 'processing_error' && translationResult.error?.message)
                                || "Failed to translate the text"
                        }
                    }
                });
            }

            // Use the translated text for further processing
            text = translationResult.translation;
        } catch (error) {
            console.error('Error translating text:', error);
            return res.json({
                message: {
                    isValid: false,
                    error: {
                        type: "translation_error",
                        message: "Failed to translate the text"
                    }
                }
            });
        }
    }

    if (translate === true) timing.mark('translate');

    let isImageSubmission = false;
    let saidInstead = false;
    let user = null;
    
    if(userId !== null) {
        user = await db.collection('users').findOne({ userId: userId });
    }
    
    // Initialize rate limit check with defaults for paid users
    let rateLimitCheck = {
        hasQuota: true,
        notification: null
    };
    
    // The sentence of the day is free for everyone, and so are the lines in a
    // new learner's own plan (utils/onboarding)
    const freeDailySentence = !translate && (
        (originalLanguage === 'ko' && isDailySentence(text)) ||
        isStarterLine(user, text, originalLanguage)
    );

    // Check rate limits for free users and non-logged in users
    if((!user || user.tier === 0) && !freeDailySentence) {
        // Signed-out tries started from one of our pages get a few more (utils/sentenceQuota)
        const fromPage = req.body?.fromPage === true && userId === null && translate !== true;
        rateLimitCheck = await checkRateLimits(req, db, { fromPage });
        if (!rateLimitCheck.hasQuota) {
            return res.json({
                message: {
                    isValid: false,
                    error: rateLimitCheck.message
                }
            });
        }
    }

    const MAX_BASE64_SIZE = 2.7 * 1024 * 1024; // ~2MB after base64 encoding

    // Check if the input is an image in base64 format
    if (!translate && isBase64Image(text)) {

        if(!user) {
            return res.json({
                message: {
                    isValid: false,
                    error: { type: "other", message: "Please log in to submit a sentence." }
                }
            });
        }
        
        // Initialize remainingImageExtracts if it doesn't exist
        if (user.remainingImageExtracts === undefined) {
            await db.collection('users').updateOne(
                { userId: userId },
                { $set: { remainingImageExtracts: 20 } }
            );
            user.remainingImageExtracts = 20;
        }

        if((user.tier === 0 || user.tier === 1) && user.remainingImageExtracts <= 0) {
            return res.json({
                message: {
                    isValid: false,
                    error: { type: "other", message: "You have no remaining image extracts. Please upgrade to Plus to continue." }
                }
            });
        }
        isImageSubmission = true;
        
        // Check size of base64 string
        if (text.length > MAX_BASE64_SIZE) {
            return res.json({
                message: {
                    isValid: false,
                    error: {
                        type: "file_too_large",
                        message: "Image file is too large. Maximum size is 2MB."
                    }
                }
            });
        }
        
        try {
            // Extract text from image using LLM or OCR service
            const extractionResult = await extractTextFromImage(text, originalLanguage);
            
            if (!extractionResult.success) {
                return res.json({
                    message: {
                        isValid: false,
                        error: {
                            type: "image_processing",
                            message: "Failed to extract text from image"
                        }
                    }
                });
            }
            
            // Replace the base64 image with the extracted text
            text = extractionResult.text;
            
            // Track image extraction usage
            if (userId) {
                await db.collection('feature_usage').updateOne(
                    { userId: userId, feature: 'image_extraction' },
                    { 
                        $inc: { count: 1 },
                        $set: { lastUsed: new Date() },
                        $setOnInsert: { firstUsed: new Date() }
                    },
                    { upsert: true }
                );
            }
            
        } catch (error) {
            console.error('Error extracting text from image:', error);
            return res.json({
                message: {
                    isValid: false,
                    error: {
                        type: "image_processing",
                        message: "Error processing image"
                    }
                }
            });
        }

        if(user.tier === 0 || user.tier === 1) {
            // Decrement the user's remainingImageExtracts after successful extraction
            await db.collection('users').updateOne(
                { userId: userId },
                { $inc: { remainingImageExtracts: -1 } }
            );
        }

    } else {

        if (!text || typeof text !== 'string' || text.length > 200) {
            return res.json({
                message: {
                    isValid: false,
                    error: {
                        type: "validation",
                        message: "Text must be between 1 and 200 characters"
                    }
                }
            });
        }

        // English, or the language spelled by sound ("saranghae"), typed into the
        // analyzer: put it in the language being learned and break that down.
        // Only for browsers that ask for it, so the extension keeps its own reply.
        if (!translate && req.body?.autoSayIt === true && typedInLatin(text, originalLanguage)) {
            const said = await translateText(text, translationLanguage, originalLanguage, '');
            if (!said?.isValid || !said.translation) {
                return res.json({
                    message: {
                        isValid: false,
                        error: said?.error?.type === 'processing_error'
                            ? { type: 'other', message: 'Failed to analyze the sentence. Please try again.' }
                            : { type: 'cannot_say' }
                    }
                });
            }
            text = said.translation;
            saidInstead = true;
            timing.mark('translate');
        }
    }

    
    // Stream the analysis while it is written when the browser asks for it
    // and STREAM_ANALYSIS=true. Errors before the first line stay plain JSON.
    const stream = req.body?.stream === true && process.env.STREAM_ANALYSIS === 'true'
        ? createAnalysisStream(res)
        : null;
    const send = (body, status = 200) => (stream ? stream.send(body, status) : res.status(status).json(body));

    try {
        
        timing.mark(isImageSubmission ? 'ocr' : 'limits');
        // Reuse an earlier analysis of the same text, preferring one that already
        // has audio. One indexed query (sentence_cache_lookup in database.js).
        const cachedCopies = await db.collection('sentences').find({
            text: text,
            originalLanguage: originalLanguage,
            translationLanguage: translationLanguage,
            doNotCache: { $ne: true }
        }).limit(20).toArray();
        timing.mark('cache');
        const existingSentence = cachedCopies.find((s) => s.voice1Key || s.voice2Key)
            || cachedCopies[0]
            || null;

        let analysis;
        let parsedResponse;
        let voice1Key = null;
        let voice2Key = null;
        let voice1SlowKey = null;
        let voice2SlowKey = null;
        let audioVoice = null;
        let audioLostAt = null;

        if (existingSentence) {
            // Reuse existing analysis and voice keys (if they exist)
            analysis = existingSentence.analysis;
            voice1Key = existingSentence.voice1Key || null;
            voice2Key = existingSentence.voice2Key || null;
            voice1SlowKey = existingSentence.voice1SlowKey || null;
            voice2SlowKey = existingSentence.voice2SlowKey || null;
            audioVoice = existingSentence.audioVoice || null;
            // Audio from before this language got its own voices isn't reused;
            // Listen makes it again, free (audioLostAt), with the right voices.
            if ((voice1Key || voice2Key || voice1SlowKey || voice2SlowKey) && needsNewVoices(originalLanguage, audioVoice)) {
                voice1Key = voice2Key = voice1SlowKey = voice2SlowKey = null;
                audioVoice = null;
                audioLostAt = new Date();
            }
            parsedResponse = {
                isValid: true,
                analysis: analysis
            };
        } else {

            let prompt = basicPrompt.ANALYSIS_PROMPT;
            if(isChinese(originalLanguage)) {
                prompt = chinesePrompt.ANALYSIS_PROMPT;
            } else if(originalLanguage === 'ja') {
                prompt = japanesePrompt.ANALYSIS_PROMPT;
            } else if(originalLanguage === 'ru') {
                prompt = russianPrompt.ANALYSIS_PROMPT;
            } else if(originalLanguage === 'id') {
                prompt = indonesianPrompt.ANALYSIS_PROMPT;
            } else if(originalLanguage === 'vi') {
                prompt = vietnamesePrompt.ANALYSIS_PROMPT;
            } else if(originalLanguage === 'hi') {
                prompt = hindiPrompt.ANALYSIS_PROMPT;
            }

            // Generate new analysis
            // The browser gives up after 100 s, so don't retry past that.
            parsedResponse = await generateResponse(
                prompt(originalLanguage, translationLanguage, text) + text, 
                'geminiAnalysis',
                {
                    deadlineMs: 90000,
                    attemptMs: ANALYSIS_TIMEOUT_MS,
                    ...(stream ? { onText: stream.onText } : {}),
                }
            );

            if(!parsedResponse.isValid) {
                return send({ message: parsedResponse });
            }

            if(!parsedResponse.analysis) {
                return send({ message: {
                    isValid: false,
                    error: { type: "other", message: "Failed to analyze the sentence. Please try again." }
                } });
            }
            
            analysis = parsedResponse.analysis;
            timing.mark('llm');
        }

        if (isLongSentenceAudioRestricted(text, user)) {
            voice1Key = null;
            voice2Key = null;
            voice1SlowKey = null;
            voice2SlowKey = null;
        }

        // Get next sentence ID
        const counterDoc = await db.collection('counters').findOneAndUpdate(
            { _id: 'sentenceId' },
            { $inc: { seq: 1 } },
            { upsert: true, returnDocument: 'after' }
        );

        // Create sentence document
        const sentenceDoc = {
            sentenceId: counterDoc.seq,
            publicId: newPublicId(),
            userId: userId ? userId : null,
            text: text,
            analysis: analysis,
            voice1Key,
            voice2Key,
            voice1SlowKey,
            voice2SlowKey,
            ...(audioVoice ? { audioVoice } : {}),
            ...(audioLostAt ? { audioLostAt } : {}),
            originalLanguage,
            translationLanguage,
            dateCreated: new Date(),
            fromImage: isImageSubmission,
            doNotCache: false
        };

        // Store in database
        await db.collection('sentences').insertOne(sentenceDoc);
        timing.mark('save');

        // Track sentence submission if user is logged in
        if (userId) {
            await db.collection('feature_usage').updateOne(
                { userId: userId, feature: 'sentence_submission' },
                { 
                    $inc: { count: 1 },
                    $set: { lastUsed: new Date() },
                    $setOnInsert: { firstUsed: new Date() }
                },
                { upsert: true }
            );
        }

        // TRIAL_STARTS_AT_FIRST_BREAKDOWN: the Plus trial starts now, with this
        // first breakdown, instead of at sign-up. This one doesn't count toward
        // the free quota.
        let plusTrialStarted = null;
        if (user && user.tier === 0) {
            plusTrialStarted = await startTrialAtFirstBreakdown(db, user).catch((error) => {
                console.error('Starting trial at first breakdown failed:', error.message);
                return null;
            });
            if (plusTrialStarted) user = { ...user, tier: 2, autoTrial: plusTrialStarted };
        }

        // Initialize notification variable
        let notification = null;
        
        // Increment rate limit counter for non-premium users only
        if ((!user || user.tier === 0) && !freeDailySentence) {
            const identifier = userId !== null ? userId.toString() : (req.headers['x-forwarded-for'] || req.socket.remoteAddress);
            const identifierType = userId !== null ? 'userId' : 'ipAddress';
            // Today's extra breakdown is used now that it went through (utils/dailyBonus)
            if (rateLimitCheck.usedDailyBonus) await useDailyBonus(db, userId);
            // Increment counters and check for new notifications
            notification = await incrementRateLimitsAndCheckNotifications(identifier, identifierType, db, rateLimitCheck.usedPurchasedAnalysis, rateLimitCheck.usedDailyBonus);
        }

        // Include rate limit notification if applicable
        const rateLimit = notification ? {
            notification: notification
        } : {};

        // Include if this request used a purchased analysis
        const analysisUsage = rateLimitCheck.usedPurchasedAnalysis ? {
            usedPurchasedAnalysis: true
        } : {};

        // For non-premium users, get the current rate limit information to return
        let weeklyQuotaInfo = {};
        if (!user || user.tier === 0) {
            const identifier = userId !== null ? userId.toString() : (req.headers['x-forwarded-for'] || req.socket.remoteAddress);
            const identifierType = userId !== null ? 'userId' : 'ipAddress';
            const currentRecord = await db.collection('rate_limits').findOne({ identifier, identifierType });
            
            if (currentRecord) {
                const WEEKLY_QUOTA = weeklySentenceQuota(identifierType);
                const remaining = Math.max(0, WEEKLY_QUOTA - currentRecord.weekSentences);
                
                weeklyQuotaInfo = {
                    weeklyQuota: {
                        weekSentencesUsed: currentRecord.weekSentences,
                        weekSentencesTotal: WEEKLY_QUOTA,
                        weekSentencesRemaining: remaining
                    }
                };
            }
        }

        // Include translation information if translation was used
        const translationInfo = (translate || saidInstead) && text !== req.body.text ? {
            wasTranslated: true,
            originalText: req.body.text, // The text before translation
        } : {};

        timing.mark('quota');
        console.log(`Analysis ${sentenceDoc.sentenceId}: ${timing.header()}${existingSentence ? ' (cached)' : ''}`);
        if (!stream?.started) res.set('Server-Timing', timing.header());
        send({ 
            message: parsedResponse,
            originalLanguage: originalLanguage,
            translationLanguage: translationLanguage,
            sentenceId: sentenceDoc.sentenceId,
            publicId: sentenceDoc.publicId,
            // Lets the result page play cached audio without fetching the sentence again.
            voice1Key, voice2Key, voice1SlowKey, voice2SlowKey,
            extractedFromImage: isImageSubmission,
            ...rateLimit,
            ...analysisUsage,
            ...weeklyQuotaInfo,
            ...translationInfo,
            // Signed-out and past the usual tries: the result page asks for an account
            ...(rateLimitCheck.pastLimit ? { pageTryPastLimit: true } : {}),
            ...(plusTrialStarted ? { plusTrialStarted: { endsAt: plusTrialStarted.endsAt } } : {})
        });
    } catch (error) {
        console.error('Error:', error);
        send({ 
            message: {
                isValid: false,
                error: {
                    type: "other",
                    message: "Failed to analyze the sentence. Please try again."
                }
            }
        }, 500);
    }
}

module.exports = submitSentence;
// For tests
module.exports.checkRateLimits = checkRateLimits;
