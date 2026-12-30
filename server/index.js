require('dotenv').config();
// Feature flags from server/config/flags.<target>.env win over api.env (lib/flags.js).
require('./lib/flags').applyFlags();

// Log a rejected promise nobody handled instead of letting Node stop the whole
// API. Routes call async controllers without awaiting them, so one controller
// that throws inside its own catch (for example replying to a request that was
// already answered) would otherwise kill every request in flight. That
// happened on Dec 28 2026 at 18:47 UTC, when MongoDB answered after a
// 5-minute stall.
process.on('unhandledRejection', (reason) => {
    console.error('[unhandledRejection] kept the API running after:', reason);
});
const express = require('express');
const cors = require('cors');
const app = express();

const session = require('express-session');
const {createClient} = require('redis');
const { redisClientOptions } = require('./lib/redisConfig');
const {RedisStore} = require('connect-redis');

// Import Bull queue and cleanup function
const { analysisQueue } = require('./jobs/queue');
const { startLyricAnalysisConsumer } = require('./jobs/lyricAnalysisConsumer');
const { processLyricAnalysis, shutdown: shutdownLyricProcessor } = require('./jobs/lyricAnalysisProcessor');
const { cleanupRedisConnections } = require('./controllers/lyrics/generateLyricAnalysis');

// Create Redis client with configuration
const redisClient = createClient(redisClientOptions());

// Handle Redis connection events
redisClient.on('error', (err) => console.error('Redis Client Error:', err));
redisClient.on('connect', () => console.log('Redis Client Connected'));
redisClient.on('ready', () => console.log('Redis Client Ready'));

// Initialize Redis store
const redisStore = new RedisStore({ 
    client: redisClient,
    prefix: process.env.REDIS_SESSION_PREFIX || "hanbok:"
});

const { connectToDatabase, getDb, initializeCounters } = require('./database');
const { setRedisClient } = require('./utils/lyricsCache');

const { answerRepeats } = require('./lib/repeatAnswers');
const submitSentence = answerRepeats(require('./controllers/auth/submitSentence'));
const getQuota = require('./controllers/auth/getQuota');
const getAudioURL = require('./controllers/auth/getAudioURL');
const generateAudio = require('./controllers/auth/generateAudio');
const getSentence = require('./controllers/auth/getSentence');
const { hideHistorySentence, hideHistoryExtendedText, clearHistory } = require('./controllers/auth/hideHistory');
const claimSentences = require('./controllers/auth/claimSentences');
const { listFolders, createFolder, renameFolder, deleteFolder, moveSavedItem } = require('./controllers/auth/libraryFolders');
const submitExtendedText = require('./controllers/auth/submitExtendedText');
const getExtendedText = require('./controllers/auth/getExtendedText');
const streamExtendedTextProgress = require('./controllers/auth/streamExtendedTextProgress');
const analyzeExtendedTextSentence = require('./controllers/auth/analyzeExtendedTextSentence');
const saveExtendedText = require('./controllers/auth/saveExtendedText');
const unsaveExtendedText = require('./controllers/auth/unsaveExtendedText');
const checkSavedExtendedText = require('./controllers/auth/checkSavedExtendedText');

const login = require('./controllers/auth/login');
const loginEmail = require('./controllers/auth/loginEmail');
const register = require('./controllers/auth/register');
const verifyEmail = require('./controllers/auth/verifyEmail');
const resendVerification = require('./controllers/auth/resendVerification');
const getSession = require('./controllers/auth/getSession');
const logout = require('./controllers/auth/logout');

const saveSentence = require('./controllers/auth/saveSentence');
const unsaveSentence = require('./controllers/auth/unsaveSentence');
const checkSavedSentence = require('./controllers/auth/checkSavedSentence');
const getSavedItems = require('./controllers/auth/getSavedItems');
const getUserHistory = require('./controllers/auth/getUserHistory');

const addWord = require('./controllers/auth/addWord');
const removeWord = require('./controllers/auth/removeWord');
const getUserWords = require('./controllers/auth/getUserWords');

const checkSavedWords = require('./controllers/auth/checkSavedWords');

const createCheckoutSession = require('./controllers/createCheckoutSession');
const handleWebhook = require('./controllers/handleWebhook');

const getSiteStats = require('./controllers/auth/getSiteStats');

const getWordRelations = require('./controllers/auth/getWordRelations');

const getFeedback = require('./controllers/auth/getFeedback');
const addFeedback = require('./controllers/auth/addFeedback');
const deleteFeedback = require('./controllers/auth/deleteFeedback');

const getFeatureUsage = require('./controllers/auth/getFeatureUsage');
const getDecks = require('./controllers/auth/getDecks');
const getDeckCards = require('./controllers/auth/getDeckCards');
const getDeckSettings = require('./controllers/auth/getDeckSettings');
const updateDeckSettings = require('./controllers/auth/updateDeckSettings');
const initiateStudySession = require('./controllers/auth/initiateStudySession');
const updateCardProgress = require('./controllers/auth/updateCardProgress');
const getStudyStats = require('./controllers/auth/getStudyStats');
const getProgress = require('./controllers/auth/getProgress');
const exportDeck = require('./controllers/auth/exportDeck');
const editDeckCard = require('./controllers/auth/editDeckCard');
const addDeckCard = require('./controllers/auth/addDeckCard');

const getRateLimits = require('./controllers/auth/getRateLimits');
const grammarSave = require('./controllers/grammar/save');
const grammarBrowse = require('./controllers/grammar/browse');
const grammarStudy = require('./controllers/grammar/study');
const { ensureSeed: ensureGrammarSeed } = require('./grammar/catalog');
const { searchWordAudio, regenerateWordAudio } = require('./controllers/admin/wordAudioAdmin');
const { markSentenceDoNotCache } = require('./controllers/admin/sentenceCache');

const getEmailList = require('./controllers/admin/getEmailList');
const getAdmins = require('./controllers/admin/getAdmins');
const { getUsersAdmin } = require('./controllers/admin/getUsersAdmin');
const { updateUser } = require('./controllers/admin/updateUser');
const requireAdmin = require('./lib/requireAdmin');
const adminStats = require('./controllers/admin/stats');
const adminSpeak = require('./controllers/admin/speakStats');
const adminCompose = require('./controllers/admin/composeStats');
const adminTutor = require('./controllers/admin/tutorStats');
const adminAppSurvey = require('./controllers/admin/appSurveyStats');
const { saveAppSurvey } = require('./controllers/appSurvey');
const { saveAppInstallEvent } = require('./controllers/appInstall');
const adminAppInstall = require('./controllers/admin/appInstallStats');
const adminAndroidTesters = require('./controllers/admin/androidTesters');
const adminPlayTesters = require('./controllers/admin/playTesters');
const { trackExtensionUsage, reportInstalled } = require('./lib/extensionUsage');
const { getRevenue } = require('./controllers/admin/revenue');
const { getTraffic } = require('./controllers/admin/traffic');
const { getAiCosts } = require('./controllers/admin/aiCosts');
const { getSnapshot, getEventBreakdown, requireMetricsToken } = require('./controllers/admin/snapshot');
const { setHeardFrom } = require('./controllers/auth/setHeardFrom');
const lifecycleEmails = require('./services/lifecycleEmails');
const streakEmails = require('./services/streakEmails');
const trialEmails = require('./services/trialEmails');
const freeWeekEmail = require('./services/freeWeekEmail');
const founderEmail = require('./services/founderEmail');
const saleEmail = require('./services/saleEmail');
const saleLastDayEmail = require('./services/saleLastDayEmail');
const workbookEmail = require('./services/workbookEmail');
const gumroadSales = require('./services/gumroadSales');
const { startAutoTrialExpiry } = require('./utils/autoTrial');

// Import admin lyrics controllers
const { getAllLyrics, addLyrics, updateLyrics, deleteLyrics, togglePublished } = require('./controllers/lyrics/adminLyrics');
const { generateLyricAnalysis } = require('./controllers/lyrics/generateLyricAnalysis');

const PORT = process.env.PORT || 5666;

app.use(cors({
  origin: process.env.FRONTEND_URL || (process.env.LOCAL === 'true' ? 'http://localhost:3000' : 'https://hanbokstudy.com'),
  credentials: true
}));

app.post('/api/webhook', express.raw({type: 'application/json'}), handleWebhook);
// Gumroad Ping (services/gumroadSales.js): each printable-set sale and refund.
// Raw body so the optional X-Gumroad-Signature can be checked byte for byte.
app.post('/api/gumroad/ping/:key', express.raw({ type: () => true, limit: '64kb' }), (req, res) => gumroadSales.handlePing(req, res));

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true }));
// 5 minutes for most requests, 30 seconds for quick public reads (lib/requestTimeout.js)
app.use(require('./lib/requestTimeout').requestTimeoutMiddleware);
app.use(
  session({
    store: redisStore,
    // Set SESSION_SECRET in .env; the old fallback is public in this repo.
    secret: process.env.SESSION_SECRET || 'domoarigato',
    resave: false,
    name: process.env.SESSION_COOKIE_NAME || 'hanbok-session',
    saveUninitialized: false,
    cookie: {
      secure: process.env.SECURE_SESSION === 'true',
      domain: process.env.COOKIE_DOMAIN || (process.env.LOCAL === 'true' ? 'localhost' : 'hanbokstudy.com'),
      path: '/',
      httpOnly: true,
      maxAge: 7 * 24 * 60 * 60 * 1000,
      sameSite: 'lax'
    },
  })
);
app.set('trust proxy', 1);
if (!process.env.SESSION_SECRET && process.env.LOCAL !== 'true') {
  console.warn('SESSION_SECRET is not set; sessions are signed with the public fallback secret.');
}

// Auth middleware
const isAuthenticated = (req, res, next) => {
    if (!req.session.user) {
        return res.status(401).json({ 
            success: false,
            message: 'Authentication required'
        });
    }
    next();
};

// Throttle sign in and email-sending routes against brute force and spam
const { createAuthRateLimit } = require('./utils/authRateLimit');
const MINUTE = 60;
const HOUR = 60 * MINUTE;
const authLimit = (options) => createAuthRateLimit(() => redisClient, options);
const loginLimit = authLimit({ name: 'login', ip: { max: 30, windowSeconds: 10 * MINUTE } });
const loginEmailLimit = authLimit({
    name: 'login-email',
    ip: { max: 30, windowSeconds: 10 * MINUTE },
    failures: { max: 8, windowSeconds: 15 * MINUTE }
});
const registerLimit = authLimit({
    name: 'register',
    ip: { max: 10, windowSeconds: HOUR },
    email: { max: 3, windowSeconds: HOUR }
});
const resendVerificationLimit = authLimit({
    name: 'resend-verification',
    ip: { max: 10, windowSeconds: HOUR },
    email: { max: 5, windowSeconds: HOUR }
});
const passwordResetLimit = authLimit({
    name: 'request-password-reset',
    ip: { max: 10, windowSeconds: HOUR },
    email: { max: 3, windowSeconds: HOUR }
});
const resetPasswordLimit = authLimit({ name: 'reset-password', ip: { max: 20, windowSeconds: HOUR } });

// Counts Chrome extension use for the admin dashboard (lib/extensionUsage.js)
app.use('/api', trackExtensionUsage);
app.post('/api/extension/installed', reportInstalled);

// Public ad-pixel IDs for the client (MetaPixel.jsx). Set META_PIXEL_ID in
// config/flags.production.env; empty means no Meta pixel anywhere.
app.get('/api/tracking-config', (req, res) => {
    const id = (process.env.META_PIXEL_ID || '').trim();
    res.set('Cache-Control', 'public, max-age=300');
    res.json({ metaPixelId: /^\d{6,20}$/.test(id) ? id : null });
});

// Card asking Android website visitors to join the Google Play closed test
// (components/home/AndroidTestCard.jsx). ANDROID_TEST_CARD=true turns it on;
// set it to false once about 20 testers have joined.
app.get('/api/android-test-config', (req, res) => {
    res.set('Cache-Control', 'public, max-age=300');
    res.json({ on: (process.env.ANDROID_TEST_CARD || '').trim() === 'true' });
});

// Printable workbook sale card on Korean word pages (signed-out visitors).
// WORKBOOK_URL empty = no card. WORKBOOK_SALE_END is the real end of the launch
// price (ISO time); the card counts down to it and switches to the full price after.
app.get('/api/workbook-config', (req, res) => {
    const url = (process.env.WORKBOOK_URL || '').trim();
    const sample = (process.env.WORKBOOK_SAMPLE_URL || '').trim();
    const end = Date.parse((process.env.WORKBOOK_SALE_END || '').trim());
    const ok = (u) => /^https:\/\/[^\s"'<>]+$/.test(u);
    res.set('Cache-Control', 'public, max-age=300');
    res.json({
        url: ok(url) ? url : null,
        sampleUrl: ok(sample) ? sample : null,
        saleEnd: Number.isFinite(end) ? new Date(end).toISOString() : null,
    });
});

app.get('/api/session', async (req, res) => {
    await getSession(req, res);
});

app.post('/api/login', loginLimit, (req, res) => {
    login(req, res, redisClient);
});

app.post('/api/login-email', loginEmailLimit, (req, res) => {
    loginEmail(req, res, redisClient);
});

// Email-only sign-up under a free breakdown (controllers/auth/startEmail.js)
app.post('/api/email-start', registerLimit, (req, res) => {
    require('./controllers/auth/startEmail').startEmail(req, res, redisClient);
});

app.post('/api/register', registerLimit, (req, res) => {
    register(req, res, redisClient);
});

app.get('/api/verify/:code', (req, res) => {
    verifyEmail(req, res, redisClient);
});

app.post('/api/resend-verification', resendVerificationLimit, (req, res) => {
    resendVerification(req, res, redisClient);
});

app.post('/api/logout', (req, res) => {
    logout(req, res);
});

// Delete your own account (Settings and /delete-account; Google Play requires it).
const deleteAccountLimit = authLimit({ name: 'delete-account', ip: { max: 10, windowSeconds: HOUR } });
app.post('/api/account/delete', deleteAccountLimit, isAuthenticated, (req, res) => require('./controllers/deleteAccount').deleteAccount(req, res));

// Staging only (404 on the live site): delete your test account to sign up again.
app.post('/api/staging/delete-me', (req, res) => require('./controllers/stagingTools').deleteMe(req, res));
app.post('/api/staging/end-trial', (req, res) => require('./controllers/stagingTools').endTrial(req, res));
app.post('/api/staging/card-trial', (req, res) => require('./controllers/stagingTools').cardTrial(req, res));
app.post('/api/staging/set-card', (req, res) => require('./controllers/stagingTools').setCard(req, res));
app.post('/api/staging/run-invites', (req, res) => require('./controllers/stagingTools').runInvites(req, res));

// Password reset routes
app.post('/api/request-password-reset', passwordResetLimit, (req, res) => {
    const requestPasswordReset = require('./controllers/auth/requestPasswordReset');
    requestPasswordReset(req, res, redisClient);
});

app.post('/api/reset-password', resetPasswordLimit, (req, res) => {
    const resetPassword = require('./controllers/auth/resetPassword');
    resetPassword(req, res, redisClient);
});


app.post('/api/submit', async (req, res) => {
    submitSentence(req, res);
});

app.get('/api/quota', async (req, res) => {
    getQuota(req, res);
});

app.get('/api/audio-url/:sentenceId', async (req, res) => {
    getAudioURL(req, res);
});

app.post('/api/sentences/:sentenceId/generate-audio', async (req, res) => {
    generateAudio(req, res);
});

app.get('/api/word-audio', async (req, res) => {
    const getWordAudioController = require('./controllers/words/getWordAudio');
    getWordAudioController(req, res);
});

// Learner level, Hanja and word family from the Korean Learners' Dictionary.
app.get('/api/dictionary/word', (req, res) => {
    require('./controllers/words/dictionary').getDictionaryWord(req, res);
});

app.get('/api/sentences/:sentenceId', async (req, res) => {
    getSentence(req, res);
});

// Extended text routes
// One-tap "How did you find Hanbok?" answer from new learners.
app.post('/api/user/heard-from', isAuthenticated, setHeardFrom);
// First-run questions, today's line from the plan, and the morning email switch
app.post('/api/user/onboarding', isAuthenticated, (req, res) => require('./controllers/auth/onboarding').saveOnboarding(req, res));
app.get('/api/onboarding/today', isAuthenticated, (req, res) => require('./controllers/auth/onboarding').getTodayLine(req, res));
app.post('/api/user/morning-email', isAuthenticated, (req, res) => require('./controllers/auth/onboarding').setMorningEmail(req, res));

app.post('/api/extended-text/submit', isAuthenticated, async (req, res) => {
    submitExtendedText(req, res);
});

app.get('/api/extended-text/:textId', isAuthenticated, async (req, res) => {
    getExtendedText(req, res);
});

app.get('/api/extended-text/progress/:jobId', isAuthenticated, async (req, res) => {
    streamExtendedTextProgress(req, res);
});

app.post('/api/extended-text/:textId/sentences/:index/analysis', isAuthenticated, async (req, res) => {
    analyzeExtendedTextSentence(req, res);
});

app.post('/api/extended-text/:textId/save', isAuthenticated, async (req, res) => {
    saveExtendedText(req, res);
});

app.delete('/api/extended-text/:textId/save', isAuthenticated, async (req, res) => {
    unsaveExtendedText(req, res);
});

app.get('/api/extended-text/:textId/saved', isAuthenticated, async (req, res) => {
    checkSavedExtendedText(req, res);
});

app.get('/api/user/sentences', isAuthenticated, async (req, res) => {
    const getUserSentences = require('./controllers/auth/getUserSentences');
    getUserSentences(req, res);
});

// Which words and grammar in an analysis the learner has met before.
app.get('/api/analysis/encounters', isAuthenticated, (req, res) => require('./controllers/auth/encounters').getEncounters(req, res));
app.get('/api/analysis/grammar-depth', (req, res) => require('./controllers/auth/grammarDepth').getGrammarDepth(req, res));
app.get('/api/analysis/chunks', (req, res) => require('./controllers/auth/sentenceChunks').getSentenceChunks(req, res));
app.get('/api/analysis/registers', (req, res) => require('./controllers/auth/sentenceRegisters').getSentenceRegisters(req, res));
app.get('/api/sentences/:sentenceId/karaoke', isAuthenticated, (req, res) => require('./controllers/auth/karaoke').getKaraoke(req, res));

// Search everything analyzed (Basic+) and export it for Anki (Plus).
app.get('/api/library/search', isAuthenticated, (req, res) => require('./controllers/auth/library').searchLibrary(req, res));
app.get('/api/library/anki', isAuthenticated, (req, res) => require('./controllers/auth/library').exportLibraryAnki(req, res));

app.get('/api/user/history', isAuthenticated, async (req, res) => {
    getUserHistory(req, res);
});

// Removing from history hides the item; nothing is deleted.
app.delete('/api/user/history/sentences/:id', isAuthenticated, hideHistorySentence);
app.delete('/api/user/history/extended-texts/:id', isAuthenticated, hideHistoryExtendedText);
app.post('/api/user/history/clear', isAuthenticated, clearHistory);
app.post('/api/user/history/claim', isAuthenticated, claimSentences);

app.post('/api/sentences/:sentenceId/save', isAuthenticated, async (req, res) => {
    saveSentence(req, res);
});

app.delete('/api/sentences/:sentenceId/save', isAuthenticated, async (req, res) => {
    unsaveSentence(req, res);
});

app.get('/api/sentences/:sentenceId/saved', isAuthenticated, async (req, res) => {
    checkSavedSentence(req, res);
});

app.get('/api/saved-sentences', isAuthenticated, async (req, res) => {
    getSavedItems(req, res);
});

app.get('/api/saved-items', isAuthenticated, async (req, res) => {
    getSavedItems(req, res);
});

// Library folders for saved sentences and paragraphs
app.get('/api/folders', isAuthenticated, listFolders);
app.post('/api/folders', isAuthenticated, createFolder);
app.patch('/api/folders/:folderId', isAuthenticated, renameFolder);
app.delete('/api/folders/:folderId', isAuthenticated, deleteFolder);
app.put('/api/saved-items/folder', isAuthenticated, moveSavedItem);

// Word routes
app.post('/api/words', isAuthenticated, async (req, res) => {
    addWord(req, res);
});

app.delete('/api/words/', isAuthenticated, async (req, res) => {
    removeWord(req, res);
});

app.get('/api/words', isAuthenticated, async (req, res) => {
    getUserWords(req, res);
});

app.post('/api/words/check', isAuthenticated, async (req, res) => {
    checkSavedWords(req, res);
});

// Grammar review: saved grammar points, lessons and practice (server/grammar)
app.get('/api/grammar', isAuthenticated, grammarBrowse.listGrammar);
app.get('/api/grammar/summary', isAuthenticated, grammarBrowse.grammarSummary);
app.get('/api/grammar/saved-in', isAuthenticated, grammarSave.savedIn);
app.post('/api/grammar/save', isAuthenticated, grammarSave.saveGrammar);
app.post('/api/grammar/practice', isAuthenticated, grammarStudy.startPractice);
app.post('/api/grammar/answers', isAuthenticated, grammarStudy.recordAnswers);
app.get('/api/grammar/point/:grammarId', isAuthenticated, grammarBrowse.getGrammarPoint);
app.delete('/api/grammar/point/:grammarId', isAuthenticated, grammarSave.removeGrammar);
app.get('/api/grammar/point/:grammarId/lesson', isAuthenticated, grammarStudy.getGrammarLesson);
app.post('/api/grammar/point/:grammarId/lesson/complete', isAuthenticated, grammarStudy.completeGrammarLesson);

// Health check for uptime monitors, load balancers and deploys: 200 only when
// MongoDB and Redis both answer within 2 seconds. A failing check writes one
// line to the API log saying which side failed and why.
app.get('/api/health', async (req, res) => {
    const started = Date.now();
    const check = (name, run) => {
        let timer;
        const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('no answer in 2s')), 2000); });
        return Promise.race([Promise.resolve().then(run), timeout])
            .then(() => null, (err) => `${name}: ${(err && err.message) || err}`)
            .finally(() => clearTimeout(timer));
    };
    const [mongoError, redisError] = await Promise.all([
        check('mongo', () => getDb().command({ ping: 1 })),
        check('redis', () => redisClient.ping()),
    ]);
    const mongo = !mongoError;
    const redis = !redisError;
    if (!mongo || !redis) {
        console.error(`[health] failing after ${Date.now() - started}ms: ${[mongoError, redisError].filter(Boolean).join('; ')} (redis client open=${redisClient.isOpen} ready=${redisClient.isReady})`);
    }
    const { target, version } = require('./lib/flags').appliedFlags();
    res.status(mongo && redis ? 200 : 503).json({ ok: mongo && redis, mongo, redis, flags: target ? `${target}@${version}` : null });
});

// Speak: live voice role-play with Horang (controllers/speak.js)
const speak = require('./controllers/speak');
// Composition practice ("Write it")
const compose = require('./controllers/compose');
app.get('/api/compose', compose.overview);
app.post('/api/compose/set', isAuthenticated, compose.startSet);
app.post('/api/compose/prefetch', isAuthenticated, compose.prefetch);
app.get('/api/compose/active', isAuthenticated, compose.active);
app.get('/api/compose/sets', isAuthenticated, compose.sets);
app.get('/api/compose/sets/:setId', isAuthenticated, compose.setDetail);
app.post('/api/compose/sets/:setId/finish', isAuthenticated, compose.finish);
app.post('/api/compose/grade', isAuthenticated, compose.grade);
app.post('/api/compose/reveal', isAuthenticated, compose.reveal);
app.post('/api/compose/transcribe', isAuthenticated, compose.transcribe);
app.post('/api/compose/audio', isAuthenticated, compose.audio);
app.get('/api/compose/history', isAuthenticated, compose.history);
app.post('/api/compose/event', compose.event);

app.get('/api/speak', speak.overview);
app.post('/api/speak/session', isAuthenticated, speak.startSession);
app.post('/api/speak/session/:id/end', isAuthenticated, speak.endSession);
app.post('/api/speak/translate', isAuthenticated, speak.translate);
app.post('/api/speak/coach', isAuthenticated, speak.coach);
app.post('/api/speak/session/:id/recap', isAuthenticated, speak.recap);
app.post('/api/speak/session/:id/lines', isAuthenticated, speak.lines);
app.post('/api/speak/session/:id/feedback', isAuthenticated, speak.feedback);
app.post('/api/speak/event', speak.event);
app.get('/api/speak/stats', isAuthenticated, speak.stats);
app.get('/api/speak/history', isAuthenticated, speak.history);
app.get('/api/speak/history/:id', isAuthenticated, speak.historyItem);

// Flashcard routes
app.get('/api/decks', isAuthenticated, async (req, res) => {
    getDecks(req, res);
});

app.get('/api/decks/:deckId/cards', isAuthenticated, async (req, res) => {
    getDeckCards(req, res);
});

app.get('/api/decks/:deckId/study', isAuthenticated, async (req, res) => {
    initiateStudySession(req, res);
});

app.post('/api/decks/:deckId/study', isAuthenticated, async (req, res) => {
    updateCardProgress(req, res);
});

app.get('/api/decks/:deckId/settings', isAuthenticated, async (req, res) => {
    getDeckSettings(req, res);
});

app.put('/api/decks/:deckId/settings', isAuthenticated, async (req, res) => {
    updateDeckSettings(req, res);
});

// New route for exporting deck data in Anki format
app.get('/api/decks/:deckId/export', isAuthenticated, async (req, res) => {
    exportDeck(req, res);
});

// New route for editing/deleting deck cards
app.put('/api/decks/:deckId/cards/:cardId', isAuthenticated, async (req, res) => {
    editDeckCard(req, res);
});

// New route for adding cards to a deck
app.post('/api/decks/:deckId/cards', isAuthenticated, async (req, res) => {
    addDeckCard(req, res);
});

// New route for study statistics
app.get('/api/study/stats', isAuthenticated, async (req, res) => {
    getStudyStats(req, res);
});

// Activity over time for the signed-in Home page
app.get('/api/progress', isAuthenticated, async (req, res) => {
    getProgress(req, res);
});

// Stripe endpoints
app.post('/api/create-checkout-session', isAuthenticated, createCheckoutSession);
app.post('/api/subscription/switch-preview', isAuthenticated, (req, res) => require('./controllers/planSwitchRoute').preview(req, res));
app.post('/api/subscription/switch', isAuthenticated, (req, res) => require('./controllers/planSwitchRoute').change(req, res));
// A payer whose last charge failed: Stripe's card page, then pay the open invoice (utils/fixCard).
app.post('/api/subscription/fix-card', isAuthenticated, (req, res) => require('./controllers/fixCardRoute').open(req, res));
app.post('/api/subscription/retry-payment', isAuthenticated, (req, res) => require('./controllers/fixCardRoute').retry(req, res));
app.get('/api/checkout-result', isAuthenticated, (req, res) => require('./controllers/checkoutResultRoute')(req, res));
app.get('/api/pricing/offer', require('./controllers/pricingOffer'));
// Refer a friend (utils/invites): the link, the card under a breakdown, the invite page.
const invites = require('./controllers/invites');
const inviteLookupLimit = authLimit({ name: 'invite-lookup', ip: { max: 60, windowSeconds: 10 * MINUTE } });
app.get('/api/invites/me', isAuthenticated, invites.getMine);
app.get('/api/invites/card', isAuthenticated, invites.getCard);
app.post('/api/invites/event', isAuthenticated, invites.postEvent);
app.get('/api/invites/code/:code', inviteLookupLimit, invites.getInvite);
app.get('/api/daily-sentence', (req, res) => {
    const { text, gist, date } = require('./utils/dailySentence').dailySentence();
    res.set('Cache-Control', 'public, max-age=600');
    res.json({ success: true, text, gist, date, language: 'ko' });
});

// Creator affiliates
const affiliates = require('./controllers/affiliates');
app.get('/api/admin/affiliates', isAuthenticated, requireAdmin, affiliates.listAffiliates);
app.post('/api/admin/affiliates', isAuthenticated, requireAdmin, affiliates.createAffiliate);
app.post('/api/admin/affiliates/:code/payouts', isAuthenticated, requireAdmin, affiliates.recordPayout);
app.get('/api/partners/stats', affiliates.getPartnerStats);

// Add this with other route definitions
app.get('/api/stats', async (req, res) => {
    getSiteStats(req, res);
});

app.get('/api/word-relations', isAuthenticated, async (req, res) => {
    getWordRelations(req, res);
});

// "Would you use a phone app?" card, open to signed-out visitors too
const appSurveyLimit = authLimit({ name: 'app-survey', ip: { max: 30, windowSeconds: HOUR } });
app.post('/api/app-survey', appSurveyLimit, saveAppSurvey);
// Installing Hanbok as an app: card, install dialog and app launches (lib/pwa.js)
const appInstallLimit = authLimit({ name: 'app-install', ip: { max: 60, windowSeconds: HOUR } });
app.post('/api/app-install', appInstallLimit, saveAppInstallEvent);
// Report an AI breakdown (Google Play's AI-generated content rule).
const reportLimit = authLimit({ name: 'content-report', ip: { max: 20, windowSeconds: HOUR } });
app.post('/api/report', reportLimit, (req, res) => require('./controllers/contentReports').saveReport(req, res));
// "What stopped you from keeping Plus?" from the trial-ended popup
const trialFeedback = require('./controllers/trialFeedback');
const trialFeedbackLimit = authLimit({ name: 'trial-feedback', ip: { max: 20, windowSeconds: HOUR } });
app.post('/api/trial-feedback', trialFeedbackLimit, isAuthenticated, trialFeedback.saveTrialFeedback);

// Feedback forum routes
app.get('/api/feedback', async (req, res) => {
    getFeedback(req, res);
});

app.post('/api/feedback', isAuthenticated, async (req, res) => {
    addFeedback(req, res, redisClient);
});

app.delete('/api/feedback/:feedbackId', isAuthenticated, async (req, res) => {
    deleteFeedback(req, res);
});

// Admin routes
app.get('/api/admin/feature-usage', isAuthenticated, async (req, res) => {
    getFeatureUsage(req, res);
});

app.get('/api/admin/rate-limits', isAuthenticated, async (req, res) => {
    getRateLimits(req, res);
});

app.get('/api/admin/email-list', isAuthenticated, async (req, res) => {
    getEmailList(req, res);
});

app.get('/api/admin/admins', isAuthenticated, async (req, res) => {
    getAdmins(req, res);
});

app.get('/api/admin/users', isAuthenticated, async (req, res) => {
    getUsersAdmin(req, res);
});

app.put('/api/admin/users/:userId', isAuthenticated, async (req, res) => {
    updateUser(req, res);
});

// Admin dashboard numbers
app.get('/api/admin/stats/overview', isAuthenticated, requireAdmin, adminStats.getOverview);
app.get('/api/admin/stats/engagement', isAuthenticated, requireAdmin, adminStats.getEngagement);
app.get('/api/admin/stats/feed', isAuthenticated, requireAdmin, adminStats.getFeed);
app.get('/api/admin/stats/revenue', isAuthenticated, requireAdmin, getRevenue);
app.get('/api/admin/stats/traffic', isAuthenticated, requireAdmin, getTraffic);
app.get('/api/admin/stats/ai-costs', isAuthenticated, requireAdmin, getAiCosts);
app.get('/api/admin/stats/extension', isAuthenticated, requireAdmin, adminStats.getExtension);
app.get('/api/admin/stats/users/:userId', isAuthenticated, requireAdmin, adminStats.getUserDetail);
app.get('/api/admin/stats/speak', isAuthenticated, requireAdmin, adminSpeak.getSpeakStats);
app.get('/api/admin/stats/compose', isAuthenticated, requireAdmin, adminCompose.getComposeStats);
app.get('/api/admin/speak/calls/:id', isAuthenticated, requireAdmin, adminSpeak.getSpeakCall);
app.get('/api/admin/stats/tutor', isAuthenticated, requireAdmin, adminTutor.getTutorStats);
app.get('/api/admin/tutor/conversations/:id', isAuthenticated, requireAdmin, adminTutor.getTutorConversation);
app.get('/api/admin/stats/app-survey', isAuthenticated, requireAdmin, adminAppSurvey.getAppSurveyStats);
app.get('/api/admin/stats/app-install', isAuthenticated, requireAdmin, adminAppInstall.getAppInstallStats);
app.get('/api/admin/reports', isAuthenticated, requireAdmin, (req, res) => require('./controllers/contentReports').listReports(req, res));
app.get('/api/admin/stats/trial-feedback', isAuthenticated, requireAdmin, trialFeedback.getTrialFeedbackStats);
// Who to email about the Google Play closed test (lib/androidTesters.js)
app.get('/api/admin/android-testers', isAuthenticated, requireAdmin, adminAndroidTesters.getAndroidTesters);
// Who opened the Play test app and who kept it 14 days (lib/playTesters.js)
app.get('/api/admin/play-testers', isAuthenticated, requireAdmin, adminPlayTesters.getPlayTesters);
// Daily growth snapshot, fetched by the metrics job with METRICS_TOKEN (no login).
app.get('/api/metrics/snapshot', requireMetricsToken, getSnapshot);
app.get('/api/metrics/event', requireMetricsToken, getEventBreakdown);
// Asks for lyric pages by name, no votes needed: { songs: [{ songName, artist, youtubeUrl }] }.
// Run from the outbox "Add songs" workflow. An empty list only reports where songs stand.
app.post('/api/metrics/lyric-queue', requireMetricsToken, require('./controllers/lyrics/lyricQueue').addToQueue);

// Lifecycle (upgrade) emails: who would get them now, without sending anything
app.get('/api/admin/lifecycle-emails/preview', isAuthenticated, requireAdmin, async (req, res) => {
    try {
        res.json({ success: true, ...(await lifecycleEmails.previewLifecycleEmails()) });
    } catch (error) {
        console.error('Lifecycle email preview failed:', error);
        res.status(500).json({ success: false, error: 'Preview failed' });
    }
});
// One email rendered as a page, to read it the way it will look: /api/admin/lifecycle-emails/preview/freeWeek
app.get('/api/admin/lifecycle-emails/preview/:type', isAuthenticated, requireAdmin, async (req, res) => {
    try {
        const { emails } = await lifecycleEmails.previewLifecycleEmails();
        const email = emails[req.params.type];
        if (!email) return res.status(404).type('text').send(`No email called ${req.params.type}. Try one of: ${Object.keys(emails).join(', ')}`);
        res.type('html').send(email.html);
    } catch (error) {
        console.error('Lifecycle email preview failed:', error);
        res.status(500).type('text').send('Preview failed');
    }
});
// Every new-learner email (day-after, day 3, limit, review, morning, plus streak
// as a control) sent once to the signed-in admin's own address, to see which
// inbox tab each lands in. Marks nothing as sent.
app.get('/api/admin/lifecycle-emails/send-test', isAuthenticated, requireAdmin, async (req, res) => {
    try {
        const me = await getDb().collection('users').findOne({ userId: req.session.user.userId }, { projection: { email: 1, userId: 1, name: 1 } });
        const result = await lifecycleEmails.sendNewUserEmailTest({ to: me.email, userId: me.userId, name: me.name || 'James' });
        res.type('text').send(`Sent ${result.sent} test emails to ${me.email}:\n${result.subjects.join('\n')}\n\nCheck which tab each one landed in (Primary, Promotions, Updates or Spam).`);
    } catch (error) {
        console.error('Lifecycle email test failed:', error);
        res.status(500).type('text').send(`Test send failed: ${error.message}`);
    }
});
// One-time founder email (services/founderEmail.js): progress, and a test send of
// every version to the signed-in admin's own address (marks nothing as sent).
app.get('/api/admin/founder-email/status', isAuthenticated, requireAdmin, async (req, res) => {
    try {
        res.json({ success: true, ...(await founderEmail.founderStatus()) });
    } catch (error) {
        console.error('Founder email status failed:', error);
        res.status(500).json({ success: false, error: 'Status failed' });
    }
});
app.get('/api/admin/founder-email/send-test', isAuthenticated, requireAdmin, async (req, res) => {
    try {
        const me = await getDb().collection('users').findOne({ userId: req.session.user.userId }, { projection: { email: 1, userId: 1 } });
        const result = await founderEmail.sendFounderTest({ to: me.email, userId: me.userId });
        res.type('text').send(`Sent ${result.sent} test emails to ${me.email}.`);
    } catch (error) {
        console.error('Founder email test failed:', error);
        res.status(500).type('text').send(`Test send failed: ${error.message}`);
    }
});
// Lifetime Plus sale email (services/saleEmail.js): progress for the running
// sale, and a test send of both versions to the signed-in admin's own address.
app.get('/api/admin/sale-email/status', isAuthenticated, requireAdmin, async (req, res) => {
    try {
        res.json({ success: true, ...(await saleEmail.saleEmailStatus()), lastDay: await saleLastDayEmail.lastDayStatus().catch((error) => ({ error: error.message })) });
    } catch (error) {
        console.error('Sale email status failed:', error);
        res.status(500).json({ success: false, error: 'Status failed' });
    }
});
app.get('/api/admin/sale-email/send-test', isAuthenticated, requireAdmin, async (req, res) => {
    try {
        const me = await getDb().collection('users').findOne({ userId: req.session.user.userId }, { projection: { email: 1, userId: 1 } });
        const result = await saleEmail.sendSaleTest({ to: me.email, userId: me.userId });
        res.type('text').send(`Sent ${result.sent} test emails to ${me.email}${result.sample ? ' (sample numbers: no sale is running yet)' : ''}.`);
    } catch (error) {
        console.error('Sale email test failed:', error);
        res.status(500).type('text').send(`Test send failed: ${error.message}`);
    }
});
// Workbook launch email (services/workbookEmail.js): who is waiting, and a test
// send to the signed-in admin's own address.
app.get('/api/admin/workbook-email/status', isAuthenticated, requireAdmin, async (req, res) => {
    try {
        res.json({ success: true, ...(await workbookEmail.workbookEmailStatus()) });
    } catch (error) {
        console.error('Workbook email status failed:', error);
        res.status(500).json({ success: false, error: 'Status failed' });
    }
});
app.get('/api/admin/workbook-email/send-test', isAuthenticated, requireAdmin, async (req, res) => {
    try {
        const me = await getDb().collection('users').findOne({ userId: req.session.user.userId }, { projection: { email: 1, userId: 1 } });
        const result = await workbookEmail.sendWorkbookTest({ to: me.email, userId: me.userId });
        res.type('text').send(`Sent a test workbook email to ${me.email}${result.sample ? ' (sample link: WORKBOOK_URL is not set yet)' : ''}.`);
    } catch (error) {
        console.error('Workbook email test failed:', error);
        res.status(500).type('text').send(`Test send failed: ${error.message}`);
    }
});
// The full Gumroad Ping URL (it carries a secret key), for the admin to paste
// into Gumroad > Settings > Advanced > Ping, and whether pings are arriving.
app.get('/api/admin/gumroad/ping-url', isAuthenticated, requireAdmin, async (req, res) => {
    try {
        const url = gumroadSales.pingUrl();
        if (!url) return res.status(500).type('text').send('No server secret set, so there is no ping URL.');
        const printables = await gumroadSales.buildPrintables(getDb());
        res.set('Cache-Control', 'no-store').type('html').send(gumroadSales.setupPage({ url, signatureOn: !!process.env.GUMROAD_PING_SECRET, printables }));
    } catch (error) {
        console.error('Gumroad ping URL failed:', error);
        res.status(500).type('text').send('Failed');
    }
});
// Unsubscribe link in lifecycle emails (GET) and one-click List-Unsubscribe (POST)
app.get('/api/email/unsubscribe', lifecycleEmails.handleUnsubscribe);
app.post('/api/email/unsubscribe', lifecycleEmails.handleUnsubscribe);
// "Stop morning emails" link in the morning email (only turns that one off)
app.get('/api/email/morning-off', (req, res) => require('./services/morningEmails').handleMorningOff(req, res));
// "Stop review reminders" link in the review reminder (only turns that one off)
app.get('/api/email/review-off', (req, res) => require('./services/reviewEmails').handleReviewOff(req, res));

app.get('/api/admin/word-audio', isAuthenticated, async (req, res) => {
    searchWordAudio(req, res);
});

app.post('/api/admin/word-audio/regenerate', isAuthenticated, async (req, res) => {
    regenerateWordAudio(req, res);
});

app.patch('/api/admin/sentences/:sentenceId/do-not-cache', isAuthenticated, async (req, res) => {
    markSentenceDoNotCache(req, res);
});

// Admin lyrics routes
app.get('/api/lyrics/admin', isAuthenticated, getAllLyrics);
app.post('/api/lyrics/admin', isAuthenticated, addLyrics);
app.put('/api/lyrics/admin/:lyricId', isAuthenticated, updateLyrics);
app.delete('/api/lyrics/admin/:lyricId', isAuthenticated, deleteLyrics);
app.put('/api/lyrics/admin/:lyricId/published', isAuthenticated, togglePublished);

// Runs one auto-publish pass now (admin): the same work the hourly scheduler does.
app.post('/api/lyrics/admin/autopublish/run', isAuthenticated, async (req, res) => {
    const { isAdmin } = require('./controllers/lyrics/adminLyrics');
    if (!await isAdmin(req)) return res.status(403).json({ success: false, message: 'Admin access required' });
    const result = await require('./services/lyricAutoPublish').runOnce();
    res.json({ success: true, result });
});

// Line timings (admin): time one song from LRCLIB now, or set its offset in seconds
// ({ offset: 2.5 } makes every line 2.5 s later, for a video with a longer intro).
app.post('/api/lyrics/admin/sync/:lyricId', isAuthenticated, async (req, res) => {
    const { isAdmin } = require('./controllers/lyrics/adminLyrics');
    if (!await isAdmin(req)) return res.status(403).json({ success: false, message: 'Admin access required' });
    const result = await require('./services/lyricSync').adminSync(req.params.lyricId, { offset: req.body?.offset });
    if (!result.ok) return res.status(result.status).json({ success: false, message: result.message });
    res.json({ success: true, ...result });
});

// Review queue (admin): publish or reject a song the pipeline made.
app.post('/api/lyrics/admin/review/:id', isAuthenticated, async (req, res) => {
    const { isAdmin } = require('./controllers/lyrics/adminLyrics');
    if (!await isAdmin(req)) return res.status(403).json({ success: false, message: 'Admin access required' });
    const { ObjectId } = require('mongodb');
    if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ success: false, message: 'Bad song id' });
    const result = await require('./services/lyricAutoPublish').reviewLyric(getDb(), new ObjectId(req.params.id), req.body?.action, `admin:${req.session.user.userId}`);
    if (!result.ok) return res.status(result.status).json({ success: false, message: result.message });
    res.json({ success: true, ...result });
});

// Add the route for generating lyric analysis (SSE endpoint)
app.get('/api/lyrics/admin/generate-analysis/:lyricId', isAuthenticated, async (req, res) => {
    generateLyricAnalysis(req, res);
});

// Public lyrics routes
app.get('/api/lyrics', async (req, res) => {
    const { getPublishedLyrics } = require('./controllers/lyrics/publicLyrics');
    getPublishedLyrics(req, res);
});

app.get('/api/lyrics/filters', async (req, res) => {
    const { getFilterOptions } = require('./controllers/lyrics/publicLyrics');
    getFilterOptions(req, res);
});

// Song lines that use a Korean phrase, for the public /phrases pages.
app.get('/api/lyrics/lines', async (req, res) => {
    const { getPhraseLines } = require('./controllers/lyrics/phraseLines');
    getPhraseLines(req, res);
});

app.get('/api/lyrics/recent', async (req, res) => {
    const { getRecentLyrics } = require('./controllers/lyrics/publicLyrics');
    getRecentLyrics(req, res);
});

// Published song ids for the Next sitemap. This literal path has to stay
// above every /api/lyrics/:lyricId route, or Express treats "sitemap" as an id.
app.get('/api/lyrics/sitemap', async (req, res) => {
    const { getSitemapLyrics } = require('./controllers/lyrics/publicLyrics');
    getSitemapLyrics(req, res);
});

// The sitemap and robots.txt are served by the Next app (app/src/app/sitemap.js, robots.js).

// Lyric suggestions routes
app.get('/api/lyrics/suggestions', async (req, res) => {
    const { getSuggestions } = require('./controllers/lyrics/lyricSuggestions');
    getSuggestions(req, res);
});

app.post('/api/lyrics/suggestions', isAuthenticated, async (req, res) => {
    const { addSuggestion } = require('./controllers/lyrics/lyricSuggestions');
    addSuggestion(req, res);
});

app.post('/api/lyrics/suggestions/:suggestionId/upvote', isAuthenticated, async (req, res) => {
    const { upvoteSuggestion } = require('./controllers/lyrics/lyricSuggestions');
    upvoteSuggestion(req, res);
});

app.put('/api/admin/lyrics/suggestions/:suggestionId/status', isAuthenticated, async (req, res) => {
    const { updateSuggestionStatus } = require('./controllers/lyrics/lyricSuggestions');
    updateSuggestionStatus(req, res);
});

app.delete('/api/admin/lyrics/suggestions/:suggestionId', isAuthenticated, async (req, res) => {
    const { deleteSuggestion } = require('./controllers/lyrics/lyricSuggestions');
    deleteSuggestion(req, res);
});

// Favorite lyrics routes
app.get('/api/lyrics/favorites', isAuthenticated, async (req, res) => {
    const { getFavorites } = require('./controllers/lyrics/favoriteLyrics');
    getFavorites(req, res);
});

app.post('/api/lyrics/favorites/:lyricId', isAuthenticated, async (req, res) => {
    const { addFavorite } = require('./controllers/lyrics/favoriteLyrics');
    addFavorite(req, res);
});

app.delete('/api/lyrics/favorites/:lyricId', isAuthenticated, async (req, res) => {
    const { removeFavorite } = require('./controllers/lyrics/favoriteLyrics');
    removeFavorite(req, res);
});

app.get('/api/lyrics/:lyricId/favorited', async (req, res) => {
    const { checkFavorite } = require('./controllers/lyrics/favoriteLyrics');
    checkFavorite(req, res);
});

// Single lyric and analysis routes (must come after specific routes).
// The GET is a cacheable read. Views are recorded by the POST, so
// generateMetadata and the page HTML do not wait on a lyric_views write.
app.post('/api/lyrics/:lyricId/view', async (req, res) => {
    const { recordLyricView } = require('./controllers/lyrics/publicLyrics');
    recordLyricView(req, res);
});

app.get('/api/lyrics/:lyricId', async (req, res) => {
    const { getPublishedLyric } = require('./controllers/lyrics/publicLyrics');
    getPublishedLyric(req, res);
});

app.get('/api/lyrics/:lyricId/analysis', async (req, res) => {
    const { getAnalysis } = require('./controllers/lyrics/lyricsAnalysis');
    getAnalysis(req, res);
});

app.get('/api/lyrics/:lyricId/fullAnalysis', async (req, res) => {
    const { getFullAnalysis } = require('./controllers/lyrics/lyricsAnalysis');
    getFullAnalysis(req, res);
});

// Add API route for deleting an analysis
app.delete('/api/lyrics/:lyricId/analysis', isAuthenticated, async (req, res) => {
    const { deleteAnalysis } = require('./controllers/lyrics/lyricsAnalysis');
    deleteAnalysis(req, res);
});

// Lyric comment routes
app.get('/api/lyrics/:lyricId/comments', async (req, res) => {
    const { getComments } = require('./controllers/lyrics/lyricComments');
    getComments(req, res);
});

app.get('/api/lyrics/:lyricId/comments/count', async (req, res) => {
    const { getCommentCount } = require('./controllers/lyrics/lyricComments');
    getCommentCount(req, res);
});

app.post('/api/lyrics/:lyricId/comments', isAuthenticated, async (req, res) => {
    const { addComment } = require('./controllers/lyrics/lyricComments');
    addComment(req, res);
});

app.post('/api/lyrics/comments/:commentId/vote', isAuthenticated, async (req, res) => {
    const { voteComment } = require('./controllers/lyrics/lyricComments');
    voteComment(req, res);
});

app.delete('/api/lyrics/comments/:commentId', isAuthenticated, async (req, res) => {
    const { deleteComment } = require('./controllers/lyrics/lyricComments');
    deleteComment(req, res);
});

// Conversation routes
app.post('/api/conversations', isAuthenticated, async (req, res) => {
    const { createConversation } = require('./controllers/conversations/conversations');
    createConversation(req, res);
});

app.get('/api/conversations', isAuthenticated, async (req, res) => {
    const { getConversations } = require('./controllers/conversations/conversations');
    getConversations(req, res);
});

// Get conversation rate limits (must be before parameterized routes)
app.get('/api/conversations/limits', async (req, res) => {
    const { getConversationLimits } = require('./controllers/conversations/conversations');
    getConversationLimits(req, res);
});

app.get('/api/conversations/:conversationId', isAuthenticated, async (req, res) => {
    const { getConversation } = require('./controllers/conversations/conversations');
    getConversation(req, res);
});

// New endpoint to get conversation count for a sentence
app.get('/api/sentences/:sentenceId/conversations/count', isAuthenticated, async (req, res) => {
    const { getConversationCount } = require('./controllers/conversations/conversations');
    getConversationCount(req, res);
});

app.post('/api/conversations/:conversationId/messages', isAuthenticated, async (req, res) => {
    const { addMessage } = require('./controllers/conversations/conversations');
    addMessage(req, res);
});

app.post('/api/conversations/:conversationId/messages/stream', isAuthenticated, async (req, res) => {
    const { addMessageStream } = require('./controllers/conversations/conversations');
    addMessageStream(req, res);
});

// Tutor feedback: 👍/👎 on replies, the occasional rating, and the event log (admin Tutor tab)
// One free question to Horang from the signed-out /tutor page (tutorTry.js).
const tutorTry = require('./controllers/conversations/tutorTry');
app.get('/api/tutor/try', tutorTry.tryStatus);
app.post('/api/tutor/try', tutorTry.askTry);
app.post('/api/tutor/try/claim', isAuthenticated, tutorTry.claimTry);

const tutorFeedback = require('./controllers/conversations/tutorFeedback');
app.post('/api/conversations/:conversationId/messages/:messageId/feedback', isAuthenticated, tutorFeedback.messageFeedback);
app.post('/api/conversations/:conversationId/feedback', isAuthenticated, tutorFeedback.conversationFeedback);
app.post('/api/tutor/event', isAuthenticated, tutorFeedback.event);

app.put('/api/conversations/:conversationId/title', isAuthenticated, async (req, res) => {
    const { updateConversationTitle } = require('./controllers/conversations/conversations');
    updateConversationTitle(req, res);
});

app.delete('/api/conversations/:conversationId', isAuthenticated, async (req, res) => {
    const { deleteConversation } = require('./controllers/conversations/conversations');
    deleteConversation(req, res);
});

// Debug endpoints: admins only. Some return every Tutor chat, others change data.
// Debug endpoint to initialize counters manually (remove in production)
app.post('/api/debug/init-counters', isAuthenticated, requireAdmin, async (req, res) => {
    try {
        await initializeCounters();
        res.json({ success: true, message: 'Counters initialized successfully' });
    } catch (error) {
        console.error('Error initializing counters:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Debug endpoint to migrate conversation index (remove in production)
app.post('/api/debug/migrate-conversation-index', isAuthenticated, requireAdmin, async (req, res) => {
    try {
        const { migrateConversationIndex } = require('./utils/migrateConversationIndex');
        const result = await migrateConversationIndex();
        
        if (result.success) {
            res.json(result);
        } else {
            res.status(500).json(result);
        }
    } catch (error) {
        console.error('Error migrating conversation index:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Debug endpoint to fix counters (remove in production)
app.post('/api/debug/fix-counters', isAuthenticated, requireAdmin, async (req, res) => {
    try {
        const { fixCounters } = require('./utils/fixCounters');
        const result = await fixCounters();
        
        if (result.success) {
            res.json(result);
        } else {
            res.status(500).json(result);
        }
    } catch (error) {
        console.error('Error fixing counters:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Debug endpoint to check database state (remove in production)
app.get('/api/debug/database-state', isAuthenticated, requireAdmin, async (req, res) => {
    try {
        const db = getDb();
        
        // Get counters
        const counters = await db.collection('counters').find({}).toArray();
        
        // Get conversations
        const conversations = await db.collection('conversations').find({}).toArray();
        
        // Get messages
        const messages = await db.collection('conversation_messages').find({}).toArray();
        
        res.json({
            success: true,
            data: {
                counters,
                conversations,
                messages,
                stats: {
                    totalConversations: conversations.length,
                    activeConversations: conversations.filter(c => !c.isDeleted).length,
                    deletedConversations: conversations.filter(c => c.isDeleted).length,
                    totalMessages: messages.length
                }
            }
        });
    } catch (error) {
        console.error('Error checking database state:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Debug endpoint to check conversations only (remove in production)
app.get('/api/debug/conversations', isAuthenticated, requireAdmin, async (req, res) => {
    try {
        const db = getDb();
        const conversations = await db.collection('conversations').find({}).toArray();
        res.json({ success: true, conversations });
    } catch (error) {
        console.error('Error checking conversations:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Debug endpoint to check messages only (remove in production)
app.get('/api/debug/messages', isAuthenticated, requireAdmin, async (req, res) => {
    try {
        const db = getDb();
        const messages = await db.collection('conversation_messages').find({}).toArray();
        res.json({ success: true, messages });
    } catch (error) {
        console.error('Error checking messages:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Debug endpoint to force fix counters (remove in production)
app.post('/api/debug/force-fix-counters', isAuthenticated, requireAdmin, async (req, res) => {
    try {
        const { forceFixCounters } = require('./utils/forceFixCounters');
        const result = await forceFixCounters();
        
        if (result.success) {
            res.json(result);
        } else {
            res.status(500).json(result);
        }
    } catch (error) {
        console.error('Error force fixing counters:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Debug endpoint to cleanup conflicting data (remove in production)
app.post('/api/debug/cleanup-conflicts', isAuthenticated, requireAdmin, async (req, res) => {
    try {
        const { cleanupConflictingData } = require('./utils/cleanupConflictingData');
        const result = await cleanupConflictingData();
        
        if (result.success) {
            res.json(result);
        } else {
            res.status(500).json(result);
        }
    } catch (error) {
        console.error('Error cleaning up conflicts:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Debug endpoint to delete specific conversation (remove in production)
app.post('/api/debug/delete-conversation/:id', isAuthenticated, requireAdmin, async (req, res) => {
    try {
        const { deleteSpecificConversation } = require('./utils/deleteSpecificConversation');
        const conversationId = parseInt(req.params.id);
        const result = await deleteSpecificConversation(conversationId);
        
        if (result.success) {
            res.json(result);
        } else {
            res.status(500).json(result);
        }
    } catch (error) {
        console.error('Error deleting specific conversation:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Connect to Redis before starting the server
async function startServer() {
  try {
    await redisClient.connect();
    // Initialize lyricsCache with the Redis client
    setRedisClient(redisClient);
    
    await connectToDatabase();
    ensureGrammarSeed(getDb());

    // Where audio is stored (Cloudflare R2 in production). No secrets logged.
    const storage = require('./lib/storage').describeStorage();
    console.log(`Audio storage: ${storage.host} bucket=${storage.bucket} region=${storage.region} links=${storage.publicUrl ? 'public' : 'signed'}${storage.configured ? '' : ' (NOT CONFIGURED: set STORAGE_* in api.env)'}`);
    
    // Log any active jobs
    const activeJobs = await analysisQueue.getActive();
    console.log(`Found ${activeJobs.length} active analysis jobs on startup`);
    
    // Initialize job event listeners
    analysisQueue.on('completed', (job) => {
      console.log(`Job ${job.id} completed for lyric analysis`);
    });
    
    analysisQueue.on('failed', (job, error) => {
      console.error(`Job ${job.id} failed with error:`, error);
    });

    startLyricAnalysisConsumer(analysisQueue, processLyricAnalysis);

    // Hourly lifecycle emails; does nothing unless LIFECYCLE_EMAILS_ENABLED=true
    lifecycleEmails.startLifecycleEmailScheduler();
    // Evening streak reminders; does nothing unless STREAK_EMAILS_ENABLED=true
    streakEmails.startStreakEmailScheduler();
    // 8am line-of-the-day email for learners who asked for it; does nothing unless MORNING_EMAILS_ENABLED=true
    require('./services/morningEmails').startMorningEmailScheduler();
    // 6pm "words you're about to forget" email for learners with saved words due; does nothing unless REVIEW_EMAILS_ENABLED=true
    require('./services/reviewEmails').startReviewEmailScheduler();
    // Trial ending / trial ended emails; does nothing unless TRIAL_EMAILS_ENABLED=true
    trialEmails.startTrialEmailScheduler();
    // One-time 'free week of Plus' email; does nothing unless FREE_WEEK_EMAIL_ENABLED=true
    freeWeekEmail.startFreeWeekEmailScheduler();
    // One-time founder email to every account; does nothing unless FOUNDER_EMAIL_ENABLED=true
    founderEmail.startFounderEmailScheduler();
    saleEmail.startSaleEmailScheduler();
    saleLastDayEmail.startLastDayEmailScheduler();
    // One workbook launch email; does nothing unless WORKBOOK_EMAIL_ENABLED=true
    workbookEmail.startWorkbookEmailScheduler();
    // Publishes top-voted song suggestions; does nothing unless LYRIC_AUTOPUBLISH_ENABLED=true
    require('./services/lyricAutoPublish').startLyricAutoPublishScheduler();
    // Ends no-card Plus trials that have run out (AUTO_TRIAL_ENABLED grants them)
    startAutoTrialExpiry(getDb);
    // Hourly: free months for people whose friend has paid for Plus
    require('./services/inviteRewards').startInviteRewards(getDb);
    // Hourly: deletes the text of free tutor questions nobody claimed in a day
    require('./services/tutorTryCleanup').startTutorTryCleanup();
    
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
    
    // Set up graceful shutdown
    setupGracefulShutdown();
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

// Cleanup function for graceful shutdown
function setupGracefulShutdown() {
  const shutdown = async () => {
    console.log('Server is shutting down...');
    
    try {
      // Close Bull queue
      console.log('Closing Bull queue...');
      await analysisQueue.close();
      await shutdownLyricProcessor();
      
      // Clean up Redis connections in generateLyricAnalysis
      console.log('Cleaning up Redis connections...');
      await cleanupRedisConnections();
      
      // Close main Redis client
      console.log('Closing main Redis client...');
      await redisClient.quit();
      
      console.log('Cleanup complete, exiting process');
      process.exit(0);
    } catch (err) {
      console.error('Error during cleanup:', err);
      process.exit(1);
    }
  };
  
  // Handle termination signals
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer().catch(console.error);
