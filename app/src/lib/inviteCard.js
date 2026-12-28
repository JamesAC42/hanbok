'use client';
// The small "invite a friend" card under a breakdown (components/analysis/InviteCard).
// It asks for nothing until the learner has saved a word from the breakdown they
// are on, and then the server says whether they may see it: who, how often and
// how far apart is decided there (server/utils/invites, cardSkipReason).
// The card is drawn twice on the page (sidebar and inline, one of them hidden
// by CSS), so its state lives here, once.
import { useSyncExternalStore } from 'react';
import { interstitialShownThisSession } from '@/lib/interstitials';
import { isPlayStoreApp } from '@/lib/pwa';
import { track } from '@/lib/analytics';

const HIDDEN = { sentence: null, link: null, days: 0, always: false, done: false };
let state = HIDDEN;
let asking = false;
let refused = false; // the server said no: don't ask again until the page reloads
let seenFor = null;
const listeners = new Set();

const set = (next) => {
    state = next;
    listeners.forEach((listener) => listener());
};

const subscribe = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};

export const useInviteCard = () => useSyncExternalStore(subscribe, () => state, () => HIDDEN);

export const sendInviteEvent = (type) => {
    fetch('/api/invites/event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ type }),
        keepalive: true,
    }).catch(() => {});
};

// A word from this breakdown was just saved.
export const askForInviteCard = async (sentence) => {
    if (!sentence || asking || refused || state.sentence === sentence) return;
    // One ask per visit: a popup has already had its turn.
    if (isPlayStoreApp() || interstitialShownThisSession()) return;
    asking = true;
    try {
        const res = await fetch('/api/invites/card', { credentials: 'include' });
        const data = res.ok ? await res.json() : null;
        if (data?.show && data.link) set({ sentence, link: data.link, days: data.days, always: !!data.always, done: false });
        else refused = true;
    } catch {
        refused = true;
    } finally {
        asking = false;
    }
};

// On screen: one view however many copies of the card there are.
export const noteInviteCardSeen = (where) => {
    if (!state.sentence || seenFor === state.sentence) return;
    seenFor = state.sentence;
    sendInviteEvent('seen');
    track('invite_card_view', { where });
};

export const noteInviteCardShared = (where, how) => {
    set({ ...state, done: true });
    sendInviteEvent('shared');
    track('invite_share', { from: 'card', where, how });
};

export const dismissInviteCard = (where) => {
    refused = !state.always;
    set({ ...HIDDEN, sentence: state.sentence });
    sendInviteEvent('dismissed');
    track('invite_card_dismiss', { where });
};
