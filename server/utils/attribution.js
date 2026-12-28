// Sanitizes the first-touch attribution the client sends at signup so only
// known, short string fields are stored on the user document.
const ALLOWED_KEYS = [
    'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term',
    'referrer', 'landingPath', 'firstSeen'
];
const MAX_LENGTH = 200;
// Self-reported "How did you hear about us?" answer. Kept to a fixed list so it can be counted.
const HEARD_FROM_OPTIONS = [
    'tiktok', 'instagram', 'youtube', 'reddit', 'search', 'friend', 'discord', 'other'
];

const { normalizeCode } = require('../lib/affiliates');
const { cleanInviteCode } = require('../lib/inviteCodes');

const sanitizeAttribution = (raw) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const clean = {};
    for (const key of ALLOWED_KEYS) {
        const value = raw[key];
        if (typeof value === 'string' && value.trim()) {
            clean[key] = value.trim().slice(0, MAX_LENGTH);
        }
    }
    // Creator affiliate code from a ?ref= link.
    const ref = normalizeCode(raw.ref);
    if (ref) clean.ref = ref;
    if (HEARD_FROM_OPTIONS.includes(raw.heardFrom)) {
        clean.heardFrom = raw.heardFrom;
    }
    // Invite code from a friend's /invite/<code> link. It also answers "How did
    // you hear about us?", so they aren't asked.
    const friend = cleanInviteCode(raw.friend);
    if (friend) {
        clean.friend = friend;
        clean.heardFrom = clean.heardFrom || 'friend';
    }
    return Object.keys(clean).length ? clean : null;
};

module.exports = { sanitizeAttribution, HEARD_FROM_OPTIONS };
