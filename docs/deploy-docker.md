# Deploying with Docker (new server, October 2026)

Hanbok runs as two containers on its own droplet: `api` (Express, port 5666)
and `app` (Next.js, port 3059). GitHub Actions builds both images, pushes them to
GHCR, and the server only pulls and runs them. Nothing is built or
`npm install`ed on the server. MongoDB and Redis are DigitalOcean managed
databases. The plan behind this is in the project files (`ops/new-server-plan.md`).

Files in `deploy/`:

| File | What it is |
|---|---|
| `setup-server.sh` | One-time setup of a fresh Ubuntu 24.04 droplet |
| `docker-compose.yml` | The two services, hardened: non-root, read-only filesystem, no capabilities, memory limits, log rotation |
| `compose-entry.sh` | What the GitHub Actions key may run: `deploy <sha>`, `rollback` or `tidy` |
| `disk-guard.sh` | Hourly Docker cleanup, run by root on both servers (see "Disk space") |
| `cloudflare-real-ip.sh` | Writes nginx's list of Cloudflare addresses so the API sees visitors' own IPs (see "Behind Cloudflare") |
| `install-scripts.sh` | Installs or updates a server's copies of the three scripts above |
| `nginx-hanbok.conf` | nginx site: `/api/` to the API, everything else to the app |

## Set up a new server

1. Create the droplet (Ubuntu 24.04, 4 GB) with your SSH key, plus a managed
   MongoDB and a managed Valkey in the same region. Add the droplet as a
   trusted source on both databases.
2. Make a deploy key on your PC: `ssh-keygen -t ed25519 -N "" -C github-actions-hanbok-deploy -f hanbok_deploy_key`
3. On the droplet, as root: download and read `deploy/setup-server.sh`, then
   `bash setup-server.sh <you> "$(cat hanbok_deploy_key.pub)"`.
4. Log in as `<you>` in a new terminal before closing the root session.
5. Restore the data:
   - Mongo: `mongorestore --uri "<managed uri>" --nsFrom '<old db>.*' --nsTo 'hanbok.*' --archive=hanbok.archive.gz --gzip`
   - Copy the old `audio/` folder into `/srv/hanbok/audio/`.
   - Put the managed Mongo CA certificate in `/srv/hanbok/certs/mongo-ca.crt`.
6. Fill `/srv/hanbok/api.env` (below), with **new** values for every secret.
7. nginx: copy `deploy/nginx-hanbok.conf` to `/etc/nginx/sites-available/hanbokstudy.com`,
   link it into `sites-enabled`, `sudo nginx -t && sudo systemctl reload nginx`,
   then `sudo certbot --nginx -d hanbokstudy.com -d www.hanbokstudy.com` once DNS points here.
8. GitHub → Settings → Secrets and variables → Actions:
   - Variables: `DEPLOY_MODE` = `docker`, `DEPLOY_HOST` = the droplet IP, `DEPLOY_USER` = `deploy`
   - Secrets: `DEPLOY_SSH_KEY` = contents of `hanbok_deploy_key`;
     `DEPLOY_KNOWN_HOSTS` = output of `ssh-keyscan -t ed25519 <droplet ip>` (check the
     fingerprint against `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub` on the droplet)
9. Actions → Deploy (Docker) → Run workflow. The first run publishes the
   images. In GitHub → Packages, set `hanbok-api` and `hanbok-app` to **public**
   (the repo is public) so the server can pull them without a token, then run it again.

From then on every merge to main deploys. Rollback: Actions → Deploy (Docker)
→ rollback, or on the server `sudo -u deploy /home/deploy/hanbok-deploy-entry.sh rollback`.

## Feature flags (no SSH)

Non-secret feature flags live in `server/config/flags.production.env` and
`server/config/flags.staging.env`, which are baked into the API image. To change
one, edit the file and merge: CD builds the image and recreates the containers.
A key in the flag file wins over the same key in `api.env`; keys it doesn't list
keep their `api.env` value. Secrets stay in `api.env`. The API logs
`Flags: flags.production.env v<hash>: ...` at startup and `/api/health` reports
`flags: "production@<hash>"`. See `server/lib/flags.js`.

## api.env

```
NODE_ENV=production
FRONTEND_URL=https://hanbokstudy.com
COOKIE_DOMAIN=hanbokstudy.com
SECURE_SESSION=true
SESSION_SECRET=            # openssl rand -hex 32

MONGODB_URI=mongodb+srv://doadmin:<pw>@<host>/admin?tls=true&authSource=admin&tlsCAFile=/srv/certs/mongo-ca.crt
MONGODB_DB=hanbok
REDIS_URL=rediss://default:<pw>@<host>:25061

GEMINI_API_KEY=
OPENAI_API_KEY=
ELEVENLABS_API_KEY=
KRDICT_API_KEY=
STREAM_ANALYSIS=
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
STRIPE_ANALYTICS_KEY=
# Audio files (Cloudflare R2, S3-compatible). Check with:
#   docker compose exec api node scripts/checkStorage.js
STORAGE_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com
STORAGE_BUCKET=hanbok
STORAGE_REGION=auto
STORAGE_ACCESS_KEY_ID=
STORAGE_SECRET_ACCESS_KEY=
# Optional: public bucket URL (r2.dev or custom domain); unset = 7-day signed links
STORAGE_PUBLIC_URL=
EMAIL_ENABLED=true
EMAIL_HOST=
EMAIL_PORT=
EMAIL_SECURE=
EMAIL_USER=
EMAIL_PASS=
GOOGLE_CLIENT_ID=
METRICS_TOKEN=
UMAMI_URL=
UMAMI_USERNAME=
UMAMI_PASSWORD=
UMAMI_WEBSITE_ID=
```

Then copy over the feature settings from the old `.env` as they were
(`AUTO_TRIAL_ENABLED`, `ANON_WEEKLY_SENTENCES`, `YEARLY_DEAL_COUPON_ID`,
`STREAK_EMAILS_ENABLED`, `LIFECYCLE_EMAILS_ENABLED`, `STRIPE_STUDENT_COUPON_ID`,
the `SPEAK_*` and `GEMINI_*_MODEL` settings and so on). After editing it:
`cd /srv/hanbok && sudo -u deploy HANBOK_TAG=$(cat .tag) docker compose up -d`.

## Checking on it

```
cd /srv/hanbok
docker compose ps                 # both should say healthy / Up
docker compose logs -f --tail=100 api
curl -s localhost:5666/api/health # {"ok":true,"mongo":true,"redis":true}
tail deploy.log
```

## Disk space

Every deploy (production or staging) pulls two images, about 600 MB
compressed and more once unpacked. The disk filled and broke deploys on Dec 15
and again on Dec 19 2026. The second time, the Dec 15 fix was in this repo but
not on the server, which runs its own copies of the scripts. Four things now
keep it clear:

1. **Each deploy cleans up.** `compose-entry.sh` deletes Hanbok builds except
   the ones production and staging run or would roll back to (`.tag`,
   `.tag-prev` in each folder), before pulling and after a deploy, plus Docker
   build cache. If less than 5 GB is free before a pull, it deletes every image
   no container uses (a rollback then pulls its images from GHCR again). The
   deploy log ends with a `disk N% used, X GB free` line. Production and
   staging deploys wait for each other (a lock file, `/srv/hanbok/.deploy.lock`),
   so one deploy's cleanup can't delete images the other has just pulled.
   `sites/sites-entry.sh` does the same for each site on the sites server.
2. **An hourly cleanup runs as root on both servers** (`disk-guard.sh`,
   installed as `/usr/local/sbin/hanbok-disk-guard`, from
   `/etc/cron.d/hanbok-disk-guard`). It doesn't depend on the deploy scripts.
   Above 80% it also deletes every unused image and trims the system journal.
   Its log: `journalctl -t hanbok-disk-guard`.
3. **Logs are capped.** Docker keeps at most 5 x 20 MB of logs per container
   (`/etc/docker/daemon.json` and the compose files), and the system journal
   at most 500 MB.
4. **A check opens an issue.** Actions → Server disk check runs every 6 hours
   and after every deploy. It asks the server (deploy key, `tidy`) to clean up
   and report, then opens a GitHub issue labelled `server-disk`, assigned to
   James, if the disk is 80% full or more, or if the server's copies of
   `compose-entry.sh` or `disk-guard.sh` differ from main. It closes the issue
   once both are fine.

### After changing compose-entry.sh, sites-entry.sh, disk-guard.sh or cloudflare-real-ip.sh

The deploy key is pinned to the server's own copy of the deploy script, so a
merged change does nothing until that copy is updated. On each server, a few
minutes after the merge (GitHub serves the new files after a short delay):

```
curl -fsSL https://raw.githubusercontent.com/JamesAC42/hanbok/main/deploy/install-scripts.sh | sudo bash
```

It works out which server it's on, installs the deploy script and the hourly
cleanup, caps the journal, writes the Cloudflare address list, runs the
cleanup once and prints `df -h /`.

### By hand

```
df -h /
sudo docker system df
sudo /usr/local/sbin/hanbok-disk-guard          # the hourly cleanup, now
sudo docker image prune -af                     # every image no container uses
sudo du -xh -d 2 /var/lib /srv | sort -h | tail -15   # what else is big
```

## Behind Cloudflare

When hanbokstudy.com is proxied by Cloudflare (orange cloud), every request
reaches nginx from a Cloudflare address. The API keys login limits, sign-up
limits and the signed-out free allowance on the visitor's IP, so nginx has to
swap in the real one from Cloudflare's `CF-Connecting-IP` header, or strangers
on the same Cloudflare server would share one limit.

`cloudflare-real-ip.sh` (installed by `install-scripts.sh` as
`/usr/local/sbin/hanbok-cloudflare-ips`, weekly from
`/etc/cron.d/hanbok-cloudflare-ips`) downloads Cloudflare's published ranges
and writes `/etc/nginx/conf.d/cloudflare-real-ip.conf`: one
`set_real_ip_from` per range and `real_ip_header CF-Connecting-IP`. It sits at
http level, so it covers prod, staging and every other site on the server. The
header is believed only from Cloudflare addresses, so it is safe to install
before the switch. If the download fails or `nginx -t` rejects the file, the
old file stays. Log: `journalctl -t hanbok-cloudflare-ips`.

Check it after the switch: `sudo tail -3 /var/log/nginx/access.log` shows
visitors' own addresses, not 172.64.x.x / 104.x.x.x / 162.158.x.x ones.

The step-by-step switch (DNS records, SSL mode, cache rule, certificate
renewal, undo) is in the Cloudflare guide linked from the PR that added this.

## Adding a second server later

Both images are stateless: sessions, rate limits and queues live in Redis, data
in Mongo, and audio is the one folder to copy. Create a second droplet the same
way, put both behind a DigitalOcean Load Balancer with health check
`/api/health`, and point the deploy workflow at both.

## The sites server (blog, kirakissu, umami)

A second, smaller droplet (2 GB) set up with the same script and role `sites`:
`bash setup-server.sh <you> "$(cat sites_deploy_key.pub)" sites`. It keeps
those sites away from Hanbok, so a hole in one of them can't reach Hanbok's
data or keys. Files are in `deploy/sites/`; everything lives in `/srv/sites`.

1. `/srv/sites/postgres.env`: `POSTGRES_PASSWORD=<new>`. Start it:
   `cd /srv/sites && sudo -u deploy docker compose up -d postgres`.
2. Create a database and user per site, then restore the dumps from the old box:
   ```
   docker compose exec -T postgres psql -U postgres -c "create user blog password '<new>'; create database blog owner blog;"
   docker compose exec -T postgres pg_restore -U postgres -d blog --no-owner --role=blog < blog.dump
   ```
   Same for `kirakissu` and `umami`.
3. Copy each site's old `content/` folder into `/srv/sites/<site>/content/`
   (blog posts and the about page are files there, not in the database), then
   `sudo chown -R 1000:1000 /srv/sites/*/content`.
4. Fill `blog.env` and `kirakissu.env`: `DATABASE_URL=postgresql://blog:<pw>@postgres:5432/blog`,
   `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH`, `JWT_SECRET` (new), `TURNSTILE_SECRET_KEY`,
   the `STORAGE_*` values, `ALPHAVANTAGE_API_KEY`. `umami.env`: `DATABASE_URL=postgresql://umami:<pw>@postgres:5432/umami`
   and `APP_SECRET=<new>`.
5. In the blog and kirakissu repos (Settings → Secrets and variables → Actions):
   variables `DEPLOY_MODE=docker`, `SITES_HOST=<droplet ip>`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`;
   secrets `SITES_SSH_KEY`, `SITES_KNOWN_HOSTS`. Run Actions → Deploy (Docker),
   make the `blog` and `kirakissu` packages public, and run it again.
6. nginx: one server block per domain proxying to 127.0.0.1:3000 (blog),
   3001 (kirakissu) and 3002 (umami), like `deploy/nginx-hanbok.conf` without
   the `/api/` block, then certbot.

Scraple runs here too (`scraple-api`, `scraple`, and `redis` for its data).

## Staging

staging.hanbokstudy.com runs on the Hanbok server as a separate compose project
in `/srv/hanbok-staging` (`deploy/staging/docker-compose.yml`), on 127.0.0.1:5667
(API) and 3060 (app). Actions → Deploy to staging builds the images for a PR
number, branch or SHA and runs `staging-deploy <sha>` through the same deploy
key; `compose-entry.sh` only touches `/srv/hanbok-staging` for `staging-*`.

Its `api.env` starts as a copy of production's with: `FRONTEND_URL`,
`CLIENT_URL` and `COOKIE_DOMAIN` set to the staging domain, `MONGODB_DB=hanbok_staging`,
a Stripe test key (`sk_test_…`), its own `SESSION_SECRET`, `REDIS_SESSION_PREFIX`,
`SESSION_COOKIE_NAME` and `BULL_QUEUE_PREFIX`, and the lifecycle and streak emails off.
