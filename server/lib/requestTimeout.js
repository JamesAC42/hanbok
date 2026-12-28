// How long a request may wait for its response before the API gives up.
//
// Most routes keep 5 minutes, because many legitimately take a while:
// streamed breakdowns, tutor replies, lyric analysis, photo reading, audio,
// exports and the admin dashboards. The timer only fires after that long
// with nothing sent, so a stream that keeps writing is never cut off.
//
// The routes below are quick public reads that pages and crawlers load, and
// they normally answer in well under a second from MongoDB or Redis. If the
// database stalls, they give up after 30 seconds with a 503 and Retry-After,
// so visitors get a fast "try again" and crawlers back off, instead of each
// one holding a connection for 5 minutes. On Dec 28 2026 a crawler burst
// during a MongoDB stall left 155 requests hanging for the full 5 minutes.
const LONG_MS = 5 * 60 * 1000;
const QUICK_MS = 30 * 1000;
const RETRY_AFTER_SECONDS = 30;

const QUICK_GET_PATHS = [
    /^\/api\/stats$/,                                                   // site counts on content pages
    /^\/api\/lyrics$/,                                                  // song list
    /^\/api\/lyrics\/(filters|recent|sitemap)$/,
    /^\/api\/lyrics\/(?!admin$|suggestions$|favorites$|lines$)[^/]+$/,   // one published song page
    /^\/api\/lyrics\/[^/]+\/comments(\/count)?$/,
    /^\/api\/sentences\/[^/]+$/,                                        // public /sentence/<id> pages
];

function isQuickRead(req) {
    const isRead = req.method === 'GET' || req.method === 'HEAD';
    return isRead && QUICK_GET_PATHS.some((re) => re.test(req.path));
}

// Express middleware. Sends nothing if the route has already started its
// response (replying again would throw).
function createRequestTimeout({ quickMs = QUICK_MS, longMs = LONG_MS } = {}) {
    return (req, res, next) => {
        const quick = isQuickRead(req);
        const ms = quick ? quickMs : longMs;
        res.setTimeout(ms, () => {
            console.log(`Request has timed out after ${ms / 1000}s: ${req.method} ${req.path}`);
            if (res.headersSent) return;
            if (quick) {
                res.set('Retry-After', String(RETRY_AFTER_SECONDS));
                res.status(503).json({ success: false, error: 'The server is busy. Please try again in a moment.' });
            } else {
                res.status(408).send('Request has timed out.');
            }
        });
        next();
    };
}

const requestTimeoutMiddleware = createRequestTimeout();

module.exports = { isQuickRead, createRequestTimeout, requestTimeoutMiddleware, QUICK_MS, LONG_MS, RETRY_AFTER_SECONDS };
