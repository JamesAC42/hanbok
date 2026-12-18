// "Jamie.Lee+kr" -> "Jamie Lee": a name to greet them by until they set one.
const nameFromEmail = (email) => {
    const words = email.split('@')[0].split('+')[0].split(/[._-]+/).filter(Boolean);
    const name = words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ').slice(0, 50).trim();
    return name.length >= 2 ? name : 'Learner';
};

module.exports = nameFromEmail;
