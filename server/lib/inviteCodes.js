// The code in a personal invite link, hanbokstudy.com/invite/<code> (utils/invites).
const crypto = require('crypto');

// No 0/o, 1/i/l: people read these out loud and type them.
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
const CODE = /^[a-hjkmnp-z2-9]{8}$/;

const newInviteCode = () => Array.from({ length: 8 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join('');

// A code as someone typed or pasted it, or null when it can't be one.
const cleanInviteCode = (raw) => {
    if (typeof raw !== 'string') return null;
    const code = raw.trim().toLowerCase();
    return CODE.test(code) ? code : null;
};

module.exports = { newInviteCode, cleanInviteCode };
