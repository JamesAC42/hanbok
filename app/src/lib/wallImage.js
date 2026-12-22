// A photo or screenshot a signed-out visitor wants broken down. Two stops:
// - "pending": picked on a landing page (LiveDemo photo button); the analyzer
//   loads it and runs it as soon as it opens.
// - "wall": the sign-up wall stopped it; the analyzer runs it once they have
//   an account (Google right in the wall, or email via /login and back).
// Kept in sessionStorage for one hour, this tab only. Images are shrunk to fit
// under the browser's storage limit first.
import { fileToSizedDataUrl } from './imageShrink';

const KEYS = { pending: 'hanbok_pending_image', wall: 'hanbok_wall_image' };
const MAX_AGE_MS = 60 * 60 * 1000;
// sessionStorage holds about 5 million characters per site; leave room for the rest.
const STORE_BYTES = 1.2 * 1024 * 1024;

const dataUrlToBlob = async (dataUrl) => (await fetch(dataUrl)).blob();

// Shrinks the image to fit and stores it. Returns true when it was kept.
const save = async (which, image) => {
    try {
        const file = typeof image === 'string' ? await dataUrlToBlob(image) : image;
        const dataUrl = await fileToSizedDataUrl(file, STORE_BYTES);
        if (!dataUrl) return false;
        sessionStorage.setItem(KEYS[which], JSON.stringify({ dataUrl, at: Date.now() }));
        return true;
    } catch {
        return false;
    }
};

const take = (which) => {
    try {
        const saved = JSON.parse(sessionStorage.getItem(KEYS[which]) || 'null');
        sessionStorage.removeItem(KEYS[which]);
        if (!saved?.dataUrl || Date.now() - Number(saved.at || 0) > MAX_AGE_MS) return null;
        return saved.dataUrl;
    } catch { return null; }
};

export const savePendingImage = (image) => save('pending', image);
export const takePendingImage = () => take('pending');
export const saveWallImage = (image) => save('wall', image);
export const takeWallImage = () => take('wall');
