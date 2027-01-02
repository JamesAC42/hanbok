// The box for the next sentence under a finished breakdown (split test, server:
// utils/nextLine). The session carries the account's half in user.nextLine.
import { canBreakDown, isOnboardingLang, langName, ownLineIdeas } from './onboarding.js';

// Only the 'on' half, and not once the box would run into the weekly limit
export const showNextLine = (user) => user?.nextLine === 'on' && canBreakDown(user);

// Where to look for a line: what they picked in the first-run plan, or the usual places
export const nextLineIdea = (lang, reasons = []) => (
    reasons?.length ? ownLineIdeas(lang, reasons) : 'Try a song lyric, a text from a friend, or a line from a show.'
);

export const nextLinePlaceholder = (lang) => (
    isOnboardingLang(lang) ? `In ${langName(lang)} or English` : 'Type or paste a sentence'
);

// "2 free breakdowns left this week", or nothing for accounts without a limit
export const breakdownsLeft = (user) => {
    const left = user?.weekSentencesRemaining;
    if ((user?.tier || 0) > 0 || (user?.remainingSentenceAnalyses || 0) > 0 || !(left > 0)) return '';
    return `${left} free ${left === 1 ? 'breakdown' : 'breakdowns'} left this week`;
};
