// Hands an invite link over: the phone's own share sheet where there is one,
// otherwise the clipboard. Returns 'shared', 'copied', or null when nothing
// happened (they closed the share sheet, or the browser refused).
const isTouch = () => typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;

export const canShareInvite = () => typeof navigator !== 'undefined' && !!navigator.share && isTouch();

export const copyInvite = async (link) => {
    try {
        await navigator.clipboard.writeText(link);
        return 'copied';
    } catch {
        return null;
    }
};

export const shareInvite = async (link, days) => {
    if (!canShareInvite()) return copyInvite(link);
    try {
        await navigator.share({ text: `This gets you ${days} days of Hanbok Plus free:`, url: link });
        return 'shared';
    } catch (error) {
        return error?.name === 'AbortError' ? null : copyInvite(link);
    }
};
