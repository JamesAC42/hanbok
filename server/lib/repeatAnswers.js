// A phone that loses its connection in the middle of a breakdown asks again
// with the same `attempt` id (app/src/lib/submitAnalysis.js). The first request
// keeps running here after the connection is gone, so the second one is given
// its answer instead of a new breakdown, which would use up another free one.
const KEEP_MS = 10 * 60 * 1000;
const WAIT_MS = 95 * 1000;
const MAX = 500;
const ATTEMPT = /^[A-Za-z0-9-]{16,64}$/;

// One API process, so memory is enough. A restart forgets them, and also stops
// the breakdowns that were running, so asking again then starts a new one.
const answers = new Map();

const forgetOld = (now) => {
    for (const [key, entry] of answers) {
        if (answers.size < MAX && now - entry.at < KEEP_MS) break;
        answers.delete(key);
    }
};

// Wraps an Express handler. Everything it sends with res.json, or tells
// res.locals.answered about (a stream's last line), is what a repeat gets.
const answerRepeats = (handler, { waitMs = WAIT_MS, now = Date.now } = {}) => async (req, res) => {
    const attempt = req.body?.attempt;
    if (typeof attempt !== 'string' || !ATTEMPT.test(attempt)) return handler(req, res);
    const key = `${req.session?.user?.userId ?? 'visitor'}|${attempt}`;

    const first = answers.get(key);
    if (first) {
        let timer;
        const late = new Promise((resolve) => { timer = setTimeout(() => resolve(null), waitMs); });
        const answer = await Promise.race([first.answer, late]);
        clearTimeout(timer);
        if (answer) return res.status(answer.status).json(answer.body);
        return res.status(504).json({ message: { isValid: false, error: { type: 'other', message: 'Failed to analyze the sentence. Please try again.' } } });
    }

    forgetOld(now());
    let settle;
    answers.set(key, { at: now(), answer: new Promise((resolve) => { settle = resolve; }) });
    const json = res.json.bind(res);
    res.json = (body) => { settle({ status: res.statusCode || 200, body }); return json(body); };
    res.locals = res.locals || {};
    res.locals.answered = (status, body) => settle({ status, body });
    try {
        return await handler(req, res);
    } finally {
        settle(null);
    }
};

module.exports = { answerRepeats };
