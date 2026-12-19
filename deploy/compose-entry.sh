#!/usr/bin/env bash
# Forced command for the GitHub Actions deploy key on a Docker server (see
# docs/deploy-docker.md). authorized_keys pins the key to a copy of this file,
# so the key can only switch the running images to another commit's images or
# roll back.
#
#   deploy <40-char sha>   pull that commit's images, start them, health-check,
#                          and put the previous images back if the check fails
#   rollback               switch back to the images that ran before
#   staging-deploy <sha> | staging-rollback
#                          the same, for staging in /srv/hanbok-staging
#   tidy                   delete old builds and report the disk and the
#                          versions of this script and the hourly cleanup
#                          (for .github/workflows/server-disk.yml)
#
# The server runs a copy of this file, so a change here only reaches it once
# deploy/install-scripts.sh is run there (server-disk.yml opens an issue
# saying so when the copy is out of date).
set -euo pipefail

read -r action sha extra <<< "${SSH_ORIGINAL_COMMAND:-${*:-}}"

if [[ "$action" == staging-* ]]; then
  action="${action#staging-}"
  DIR=/srv/hanbok-staging
  API_HEALTH=http://127.0.0.1:5667/api/health
  APP_HEALTH=http://127.0.0.1:3060/
  [ -f "$DIR/api.env" ] || { echo "staging isn't set up: $DIR/api.env is missing" >&2; exit 1; }
else
  DIR="${HANBOK_COMPOSE_DIR:-/srv/hanbok}"
  API_HEALTH="${API_HEALTH:-http://127.0.0.1:5666/api/health}"
  APP_HEALTH="${APP_HEALTH:-http://127.0.0.1:3059/}"
fi
HEALTH_TIMEOUT="${HEALTH_TIMEOUT:-60}"
PROD_DIR="${HANBOK_COMPOSE_DIR:-/srv/hanbok}"
GUARD=/usr/local/sbin/hanbok-disk-guard
# Below this much free space before a pull, every image no container uses goes.
MIN_FREE_GB="${MIN_FREE_GB:-5}"
cd "$DIR"

log() { echo "[$(date -u +%FT%TZ)] $*" | tee -a deploy.log; }

# One deploy at a time on this server. Production and staging share its
# images, and a deploy's cleanup deletes builds that no .tag file names yet,
# which would include images the other deploy has just pulled. The hourly
# cleanup (deploy/disk-guard.sh) waits on the same lock.
LOCK="$PROD_DIR/.deploy.lock"
[ -e "$LOCK" ] || touch "$LOCK"
exec 9<"$LOCK"
flock -w 420 9 || { log "another deploy has held the server for 7 minutes; giving up"; exit 1; }

# Space on the disk that holds Docker's images (/var/lib/containerd).
free_kb() { df -Pk /var/lib | awk 'NR==2 {print $4}'; }
disk() { df -Pk /var/lib | awk 'NR==2 {printf "disk %s used, %.1f GB free", $5, $4/1048576}'; }

healthy() {
  local deadline=$((SECONDS + HEALTH_TIMEOUT))
  while [ $SECONDS -lt $deadline ]; do
    if curl -fsS -o /dev/null "$API_HEALTH" && curl -fsS -o /dev/null "$APP_HEALTH"; then return 0; fi
    sleep 2
  done
  return 1
}

run_tag() { HANBOK_TAG="$1" docker compose up -d --remove-orphans; }

# Deletes Hanbok images except the tags given here and the ones prod or staging
# on this server runs or would roll back to (.tag, .tag-prev). Builds used to
# stay 7 days; at about 10 deploys a day they filled the disk (Dec 15 2026).
trim_images() {
  local keep=" $* " f image
  for f in "$PROD_DIR/.tag" "$PROD_DIR/.tag-prev" /srv/hanbok-staging/.tag /srv/hanbok-staging/.tag-prev; do
    if [ -r "$f" ]; then keep+="$(cat "$f") "; fi
  done
  docker image ls --format '{{.Repository}}:{{.Tag}}' \
    | { grep -E '^ghcr\.io/jamesac42/hanbok-(api|app):[0-9a-f]{40}$' || true; } \
    | while read -r image; do
        if [[ "$keep" != *" ${image##*:} "* ]]; then docker image rm "$image" >/dev/null 2>&1 || true; fi
      done
  docker image prune -f >/dev/null 2>&1 || true
  docker builder prune -af --filter "until=24h" >/dev/null 2>&1 || true
}

# A GitHub Actions warning on the deploy run when the disk is filling up.
warn_if_full() {
  local pct
  pct="$(df -Pk /var/lib | awk 'NR==2 {sub("%", "", $5); print $5}')"
  if [ -n "${SSH_ORIGINAL_COMMAND:-}" ] && [ "$pct" -ge 80 ]; then
    echo "::warning title=Server disk::Hanbok server $(disk)"
  fi
}

current="$(cat .tag 2>/dev/null || true)"

case "$action" in
  deploy)
    [[ "$sha" =~ ^[0-9a-f]{40}$ && -z "${extra:-}" ]] || { echo "usage: deploy <40-char sha>" >&2; exit 2; }
    log "deploying ${sha:0:7} (was ${current:0:7})"
    # room for the new images; the running and rollback ones stay
    trim_images "$current" "$(cat .tag-prev 2>/dev/null || true)"
    if [ "$(free_kb)" -lt $((MIN_FREE_GB * 1048576)) ]; then
      # Rollback builds go too; a rollback pulls them again from GHCR.
      log "low on space ($(disk)); removing every image no container uses"
      docker image prune -af >/dev/null 2>&1 || true
      docker builder prune -af >/dev/null 2>&1 || true
    fi
    if ! HANBOK_TAG="$sha" docker compose pull -q; then
      log "could not pull ${sha:0:7} ($(disk)); still on ${current:0:7}"
      warn_if_full
      exit 1
    fi
    run_tag "$sha"
    if healthy; then
      [ -n "$current" ] && [ "$current" != "$sha" ] && echo "$current" > .tag-prev
      echo "$sha" > .tag
      log "live on ${sha:0:7}"
      trim_images "$sha" "$current"
      docker image prune -af --filter "until=168h" >/dev/null || true
      log "$(disk)"
      warn_if_full
    else
      log "health check failed on ${sha:0:7}"
      if [ -n "$current" ]; then run_tag "$current"; log "back on ${current:0:7}"; fi
      exit 1
    fi
    ;;
  rollback)
    prev="$(cat .tag-prev 2>/dev/null || true)"
    [ -n "$prev" ] || { echo "nothing to roll back to" >&2; exit 1; }
    log "rolling back ${current:0:7} -> ${prev:0:7}"
    run_tag "$prev"
    healthy || { log "rollback target is unhealthy too"; exit 1; }
    echo "$current" > .tag-prev
    echo "$prev" > .tag
    log "live on ${prev:0:7}"
    ;;
  tidy)
    [ -z "${sha:-}" ] || { echo "usage: tidy" >&2; exit 2; }
    trim_images
    df -Pk /var/lib | awk 'NR==2 {sub("%", "", $5); printf "disk_used_pct=%s\ndisk_free_gb=%.1f\ndisk_size_gb=%.1f\n", $5, $4/1048576, $2/1048576}'
    echo "entry_sha256=$(sha256sum "${BASH_SOURCE[0]}" | cut -d' ' -f1)"
    if [ -r "$GUARD" ]; then echo "guard_sha256=$(sha256sum "$GUARD" | cut -d' ' -f1)"; else echo "guard_sha256=missing"; fi
    ;;
  *)
    echo "usage: [staging-]deploy <sha> | [staging-]rollback | tidy" >&2
    exit 2
    ;;
esac
