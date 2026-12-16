import { useEffect, useState } from 'react';

// A signed-out try from one of our pages that went past the usual free tries
// (the server said pageTryPastLimit). The result page then says this one was
// on us and asks for an account under the breakdown, not in a popup first.
const KEY = 'hanbokPastLimit';

export const markPastLimit = (sentenceId) => {
    if (!sentenceId) return;
    try { sessionStorage.setItem(KEY, String(sentenceId)); } catch {}
};

export const isPastLimit = (sentenceId) => {
    try { return !!sentenceId && sessionStorage.getItem(KEY) === String(sentenceId); } catch { return false; }
};

export const usePastLimit = (sentenceId, enabled = true) => {
    const [past, setPast] = useState(false);
    useEffect(() => { setPast(enabled && isPastLimit(sentenceId)); }, [sentenceId, enabled]);
    return past;
};
