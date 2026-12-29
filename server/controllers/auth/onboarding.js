const { getDb } = require('../../database');
const { isValidTimeZone } = require('../../lib/progressSeries');
const { validateAnswers, onboardingStatus, linesFor, validSource, ownLineFields } = require('../../utils/onboarding');

// POST /api/user/onboarding
// { action: 'done', lang, reasons, level, goal, morningEmail, source?, timeZone } or { action: 'skip', source? }
// Answers can be saved again later (same plan day count and source), a skip only once.
// source = where the questions were opened (utils/onboarding SOURCES).
const saveOnboarding = async (req, res) => {
    const userId = req.session.user.userId;
    const body = req.body || {};
    const now = new Date();
    try {
        const users = getDb().collection('users');
        const before = await users.findOne({ userId }, { projection: { onboarding: 1 } });
        const set = {};
        if (isValidTimeZone(body.timeZone)) set.timeZone = body.timeZone;

        if (body.action === 'skip') {
            const source = validSource(body.source);
            if (!before?.onboarding?.state) set.onboarding = { state: 'skipped', at: now, ...(source ? { source } : {}) };
        } else {
            const { answers, error } = validateAnswers(body);
            if (error) return res.status(400).json({ success: false, error });
            const again = before?.onboarding?.state === 'done';
            const at = again && before.onboarding.at ? before.onboarding.at : now;
            set.onboarding = { state: 'done', at, ...answers };
            // Editing a plan later keeps where it was first made
            if (again) {
                if (before.onboarding.source) set.onboarding.source = before.onboarding.source;
                else delete set.onboarding.source;
                if (before.onboarding.ownLine) set.onboarding.ownLine = before.onboarding.ownLine;
            } else {
                Object.assign(set.onboarding, ownLineFields());
            }
        }

        if (Object.keys(set).length > 0) await users.updateOne({ userId }, { $set: set });
        const user = await users.findOne({ userId }, { projection: { onboarding: 1, dateCreated: 1, timeZone: 1 } });
        res.json({ success: true, onboarding: onboardingStatus(user, now), today: linesFor(user, now) });
    } catch (error) {
        console.error('Saving onboarding failed:', error);
        res.status(500).json({ success: false, error: 'Could not save' });
    }
};

// GET /api/onboarding/today: the learner's lines for today (null until they set a plan).
const getTodayLine = async (req, res) => {
    try {
        const user = await getDb().collection('users').findOne(
            { userId: req.session.user.userId },
            { projection: { onboarding: 1, dateCreated: 1, timeZone: 1 } }
        );
        const now = new Date();
        res.set('Cache-Control', 'private, no-store');
        res.json({ success: true, today: linesFor(user, now), onboarding: onboardingStatus(user, now) });
    } catch (error) {
        console.error('Loading today\'s line failed:', error);
        res.status(500).json({ success: false, error: 'Could not load' });
    }
};

// POST /api/user/morning-email { on: true|false }
const setMorningEmail = async (req, res) => {
    const on = req.body?.on === true;
    try {
        const result = await getDb().collection('users').updateOne(
            { userId: req.session.user.userId, 'onboarding.state': 'done' },
            { $set: { 'onboarding.morningEmail': on } }
        );
        if (result.matchedCount === 0) return res.status(409).json({ success: false, error: 'Set up your plan first' });
        res.json({ success: true, morningEmail: on });
    } catch (error) {
        console.error('Saving morning email choice failed:', error);
        res.status(500).json({ success: false, error: 'Could not save' });
    }
};

module.exports = { saveOnboarding, getTodayLine, setMorningEmail };
