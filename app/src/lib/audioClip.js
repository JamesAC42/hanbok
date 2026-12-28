// Pointing an <audio> element at a clip. Setting src, even to the link it
// already has, restarts loading and stops playback. The breakdown player used
// to set it again whenever its loading flags changed, so a clip whose link had
// just been refreshed went silent about 2 seconds after Listen was tapped.

// The file a link points at. Signed links to one file differ only in the query.
export const clipFile = (link) => String(link || '').split(/[?#]/)[0];

// Returns true when the element got a new clip. The same file is left alone
// unless it failed to load (an expired link), which a fresh link repairs.
export const setClip = (audio, link) => {
    if (!audio || !link) return false;
    if (clipFile(audio.src) === clipFile(link) && !audio.error) return false;
    audio.src = link;
    return true;
};
