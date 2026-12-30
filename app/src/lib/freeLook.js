// One free look a day at a Plus layer, kept on the same sentence if they come
// back to it. Signed-in free accounts get it on the first breakdown they open;
// someone signing up from a locked layer gets it on the sentence they left.
const LOOK_KEY = 'hanbok_free_look';
const today = () => new Date().toISOString().slice(0, 10);
const read = () => JSON.parse(localStorage.getItem(LOOK_KEY) || 'null');
const write = (look) => localStorage.setItem(LOOK_KEY, JSON.stringify(look));

export const claimFreeLook = (key) => {
    try {
        const day = today();
        const saved = read();
        // A held sentence opens even if they finish signing up the next day.
        const own = saved?.key === key && (saved.held || saved.day === day);
        if (saved?.day === day && !own) return false;
        write({ day, key });
        return true;
    } catch { return false; }
};

// Keep the look for this sentence while they make an account.
export const holdFreeLook = (key) => {
    if (!key) return;
    try { write({ day: today(), key, held: true }); } catch {}
};

export const isFreeLookHeld = (key) => {
    try {
        const saved = read();
        return !!key && saved?.held === true && saved.key === key;
    } catch { return false; }
};
