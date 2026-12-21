// What people do around Compose, for the admin Compose tab. Answers and sets
// live in compose_attempts and compose_sets; this log holds everything else:
// page views, the research card, setup choices, buttons during a set, what
// they open afterwards, and the limit and upgrade asks.

// type -> where it happens. Anything else sent to /api/compose/event is dropped.
const EVENT_TYPES = {
    // Finding Compose
    promo_view: 'page', // meta.where: home_promo, home_try, home_try_top, home_daily. Counted when half the card is on screen.
    promo_click: 'page', // meta.where: sidebar, analysis, home_promo, home_card, announcement
    announcement_view: 'page', // the one-time popup
    announcement_dismiss: 'page',
    try_focus: 'page', // first tap into the answer box on the Home card
    try_hint: 'page', // "show me the words" on the Home card
    try_hide: 'page', // "Not now" on the card at the top of Home
    page_view: 'page', // meta.first: first visit on this device, meta.from
    signup_click: 'page',
    // The research card
    why_open: 'why',
    why_hide: 'why',
    why_try: 'why', // meta.pick: right | wrong
    why_start: 'why',
    // Setting up a set
    source_pick: 'setup', // meta.source
    level_pick: 'setup', // meta.level
    start_click: 'setup', // meta.source, meta.level, meta.where: panel | summary
    resume_click: 'setup',
    end_early_click: 'setup',
    // During a set
    first_sentence: 'practice', // meta.ms from Start to the first sentence, meta.ready
    hint_open: 'practice',
    mic_start: 'practice',
    mic_denied: 'practice',
    mic_text: 'practice', // what they said came back as text, meta.n: characters
    mic_failed: 'practice', // meta.reason: empty (no words heard) | error
    next_click: 'practice', // Continue on a result. meta.n: the sentence they were on, meta.where: result | revealed
    try_again: 'practice',
    try_after_reveal: 'practice',
    close_set: 'practice', // meta.n: sentences done when they pressed X
    typing_tip_click: 'practice',
    typing_tip_hide: 'practice',
    // After a set
    summary_view: 'after', // meta.n answered
    sentence_open: 'after',
    breakdown_click: 'after', // meta.where: result | summary
    again_click: 'after',
    review_view: 'after',
    history_show_all: 'after',
    // Money
    limit_view: 'money',
    upgrade_click: 'money', // meta.where
    // Logged by the server
    limit_hit: 'server',
    set_failed: 'server', // meta.reason
    grade_failed: 'server',
    reveal: 'server',
    dictation: 'server',
    dictation_failed: 'server',
    audio_play: 'server', // meta.which
};

const META_KEYS = ['where', 'from', 'level', 'source', 'pick', 'reason', 'which', 'language', 'first', 'ready', 'ms', 'n', 'device'];

const cleanMeta = (meta) => {
    if (!meta || typeof meta !== 'object') return undefined;
    const out = {};
    for (const key of META_KEYS) {
        const v = meta[key];
        if (typeof v === 'string' && v) out[key] = v.slice(0, 40);
        else if (typeof v === 'number' && Number.isFinite(v)) out[key] = v;
        else if (typeof v === 'boolean') out[key] = v;
    }
    return Object.keys(out).length ? out : undefined;
};

const cleanEvent = ({ type, setId, meta, userId, tier, visitorId }) => {
    if (!Object.prototype.hasOwnProperty.call(EVENT_TYPES, type)) return null;
    const doc = { type, at: new Date(), userId: Number.isInteger(userId) ? userId : null };
    if (typeof setId === 'string' && /^[\w-]{6,40}$/.test(setId)) doc.setId = setId;
    if (Number.isInteger(tier)) doc.tier = tier;
    if (!doc.userId && typeof visitorId === 'string' && /^[\w-]{6,64}$/.test(visitorId)) doc.visitorId = visitorId;
    const m = cleanMeta(meta);
    if (m) doc.meta = m;
    return doc;
};

const logComposeEvent = async (db, event) => {
    const doc = cleanEvent(event);
    if (!doc) return false;
    try {
        await db.collection('compose_events').insertOne(doc);
        return true;
    } catch (e) {
        console.error('compose event', e.message);
        return false;
    }
};

module.exports = { EVENT_TYPES, cleanEvent, logComposeEvent };
