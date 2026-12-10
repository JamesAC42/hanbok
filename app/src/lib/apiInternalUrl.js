// Where the Next server reaches Express.
//
// Docker Compose sets API_INTERNAL_URL=http://api:5666 on the app container
// (the image default is the same). A host PM2 process uses
// http://127.0.0.1:5666, or this fallback when the variable is unset.
//
// Read on each call. next.config.mjs must not list API_INTERNAL_URL under
// `env`: that option replaces process.env.API_INTERNAL_URL with the build-time
// string, so a runtime override never applies. The /api rewrite in that file
// is still serialized at build time; server fetches do not go through it.
export function apiInternalUrl() {
    return process.env.API_INTERNAL_URL || 'http://127.0.0.1:5666';
}
