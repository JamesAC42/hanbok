// Hourly: deletes the question and answer text of free tutor questions
// (tutor_tries) that nobody claimed within the one-day window. Claimed ones
// lose their text at the claim; whole records, IP included, go 8 days after
// they were asked through a TTL index (server/database.js).
const { getDb } = require('../database');
const { scrubUnclaimedTries } = require('../controllers/conversations/tutorTry');

const RUN_INTERVAL_MS = 60 * 60 * 1000;
const FIRST_RUN_DELAY_MS = 3 * 60 * 1000;

const runOnce = async () => {
    try {
        const cleared = await scrubUnclaimedTries(getDb());
        console.log(`Tutor try cleanup: cleared text of ${cleared} unclaimed free questions`);
    } catch (error) {
        console.error('Tutor try cleanup failed:', error.message || error);
    }
};

const startTutorTryCleanup = () => {
    console.log('Tutor try cleanup: scheduler started');
    setTimeout(runOnce, FIRST_RUN_DELAY_MS).unref?.();
    const timer = setInterval(runOnce, RUN_INTERVAL_MS);
    timer.unref?.();
    return timer;
};

module.exports = { startTutorTryCleanup, runOnce };
