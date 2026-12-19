# Hanbok web app (Next.js). Build from the repo root:
#   docker build -f app/Dockerfile -t hanbok-app .
FROM node:24-bookworm-slim AS build
WORKDIR /srv/app
COPY app/package.json ./
RUN npm install --no-audit --no-fund
COPY app/ ./
# Feeds the /api rewrite, which Next serializes at build. The default is the
# Compose service URL. That hostname does not resolve during `docker build`,
# so sitemap.xml must not fetch songs here. Do not inline this into the
# server bundle (next.config `env`); the runtime stage supplies it as a real
# environment variable that Compose or a host process can override.
ARG API_INTERNAL_URL=http://api:5666
ENV API_INTERNAL_URL=$API_INTERNAL_URL NEXT_TELEMETRY_DISABLED=1
# .next/cache/webpack is the compiler's cache (about 420 MB). next start never
# reads it, and shipping it in every image filled the staging server's disk
# (Dec 19 2026), so it stays in the build stage.
RUN npm run build && npm prune --omit=dev && rm -rf .next/cache/webpack

FROM node:24-bookworm-slim
# Runtime default for Compose: http://api:5666 (staging's compose file does
# not set the variable; production sets the same value). A host PM2 process
# is not this image — it sets API_INTERNAL_URL=http://127.0.0.1:5666, or the
# app falls back to that when the variable is unset. Container `environment`
# overrides this ENV, and server code reads process.env on each request.
ARG API_INTERNAL_URL=http://api:5666
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3059 \
    API_INTERNAL_URL=$API_INTERNAL_URL
WORKDIR /srv/app
COPY --from=build /srv/app/package.json /srv/app/next.config.mjs ./
COPY --from=build /srv/app/node_modules ./node_modules
COPY --from=build /srv/app/public ./public
COPY --from=build /srv/app/.next ./.next
USER node
EXPOSE 3059
CMD ["node_modules/.bin/next", "start"]
