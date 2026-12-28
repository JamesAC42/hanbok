// The friend whose invite link (/invite/<code>) this visitor opened, kept until
// they sign up. Sent with sign-up as attribution.friend (lib/analytics), and
// the server decides whether it counts (server/utils/invites).
const KEY = 'hanbokInvite';
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
// Same rule as server/lib/inviteCodes.js.
const CODE = /^[a-hjkmnp-z2-9]{8}$/;

export const cleanInviteCode = (raw) => {
    const code = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
    return CODE.test(code) ? code : null;
};

export const saveInviteCode = (raw, now = Date.now()) => {
    const code = cleanInviteCode(raw);
    if (!code) return;
    try { localStorage.setItem(KEY, JSON.stringify({ code, at: now })); } catch { /* private mode */ }
};

export const readInviteCode = (now = Date.now()) => {
    try {
        const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
        return saved && now - saved.at < MAX_AGE_MS ? cleanInviteCode(saved.code) : null;
    } catch {
        return null;
    }
};

export const clearInviteCode = () => {
    try { localStorage.removeItem(KEY); } catch { /* private mode */ }
};
