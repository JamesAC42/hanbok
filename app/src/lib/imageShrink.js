// Shrinks a photo so it fits the analyzer's upload limit. Phone camera
// photos are often 3-8 MB; text in them stays readable at 2000px.

const MAX_SIDE = 2000;

function loadImage(src) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
    });
}

export function readAsDataUrl(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });
}

// Byte size of a base64 data URL's payload.
export function dataUrlBytes(dataUrl) {
    const comma = dataUrl.indexOf(',');
    return Math.floor((dataUrl.length - comma - 1) * 3 / 4);
}

// Draws any image source (img, video, canvas) scaled to fit MAX_SIDE and
// returns a JPEG data URL under maxBytes, or null if it can't get there.
export function drawToJpeg(source, width, height, maxBytes) {
    const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
    let w = Math.round(width * scale);
    let h = Math.round(height * scale);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    for (let attempt = 0; attempt < 4; attempt++) {
        canvas.width = w;
        canvas.height = h;
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(source, 0, 0, w, h);
        const url = canvas.toDataURL('image/jpeg', 0.86);
        if (dataUrlBytes(url) <= maxBytes) return url;
        w = Math.round(w * 0.75);
        h = Math.round(h * 0.75);
    }
    return null;
}

// Returns a data URL for the file, shrunk to fit maxBytes when needed.
// Small images pass through untouched. Returns null if it can't be read.
export async function fileToSizedDataUrl(file, maxBytes) {
    const original = await readAsDataUrl(file);
    // Some Android camera apps hand back a file with no type; redraw those
    // so the server always gets a real image/jpeg data URL.
    if (file.size <= maxBytes && file.type.startsWith('image/')) return original;
    try {
        const img = await loadImage(original);
        return drawToJpeg(img, img.naturalWidth, img.naturalHeight, maxBytes);
    } catch {
        return null;
    }
}
