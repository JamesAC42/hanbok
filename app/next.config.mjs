// Rewrites are serialized into the build, so this destination does not follow
// a later process.env change. Server fetches do not use the rewrite: they call
// apiInternalUrl() at request time (Compose http://api:5666, host PM2
// http://127.0.0.1:5666). Do not add `env: { API_INTERNAL_URL }` — that inlines
// the build-time string and a runtime override never applies.
const apiUrl = process.env.API_INTERNAL_URL || 'http://127.0.0.1:5666';

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Deploys build into a side directory (NEXT_DIST_DIR) while the live site
  // keeps serving from .next, then swap it in. See scripts/deploy.sh.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  // Lessons and Grammar (coming-soon stubs) became the Learn guides; keep
  // old links and rankings.
  // Pages stream: a breakdown page sends its content first and its <title>
  // (generateMetadata, which asks the API for the sentence) after. nginx holds
  // a proxied response until it is complete unless told not to, so moving from
  // the analyze form to /sentence/<id> waited on that API call before anything
  // changed. This header turns that buffering off for pages; static files are
  // unaffected. See deploy/nginx-hanbok.conf.
  async headers() {
    return [
      {
        source: '/((?!_next/static|_next/image).*)',
        headers: [{ key: 'X-Accel-Buffering', value: 'no' }],
      },
      // Font pieces carry a content hash in their names
      // (scripts/fonts/build-web-fonts.py), so they never change in place.
      {
        source: '/fonts/web/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
    ];
  },
  async redirects() {
    return [
      { source: '/lessons', destination: '/learn', statusCode: 301 },
      { source: '/lessons/:path*', destination: '/learn', statusCode: 301 },
      // Truncated slug from an earlier title. The article is the k-drama word list.
      { source: '/learn/25-korean-words-you-hear-in-every-k', destination: '/learn/korean-words-from-kdramas', statusCode: 301 },
    ];
  },
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${apiUrl}/api/:path*`,
      },
    ];
  },
  webpack(config) {
    config.module.rules.push({
      test: /\.(woff|woff2|eot|ttf|otf)$/i,
      type: 'asset/resource',
    });
    return config;
  },
};

export default nextConfig;
