#!/usr/bin/env bash
# Forced command for the sites server's deploy key (authorized_keys pins the
# key to a copy of this file). The key can only switch one known site to
# another commit's image, or back.
#
#   deploy <service> <40-char sha>
#   rollback <service>
#
# The server runs a copy of this file: after changing it, run
# deploy/install-scripts.sh on the sites server.
set -euo pipefail
cd "${SITES_DIR:-/srv/sites}"

read -r action service sha extra <<< "${SSH_ORIGINAL_COMMAND:-${*:-}}"
services="$service"
case "$service" in
  blog) port=3000 ;;
  kirakissu) port=3001 ;;
  scraple) port=3061; services="scraple-api scraple" ;;
  *) echo "unknown site: $service" >&2; exit 2 ;;
esac
var="$(echo "$service" | tr a-z A-Z)_TAG"
log() { echo "[$(date -u +%FT%TZ)] $service: $*" | tee -a deploy.log; }
current="$(cat ".tag-$service" 2>/dev/null || true)"
prev_tag="$(cat ".tag-prev-$service" 2>/dev/null || true)"

# One deploy at a time; the hourly cleanup (deploy/disk-guard.sh) waits on
# the same lock, so it can't delete an image that was just pulled.
[ -e .deploy.lock ] || touch .deploy.lock
exec 9<.deploy.lock
flock -w 420 9 || { log "another deploy has held the server for 7 minutes; giving up"; exit 1; }

# Deletes this site's builds except the tags given (running, rollback, new).
# Nothing deleted them before Dec 2026, so every build stayed on the disk.
trim_site() {
  local keep=" $* " ref
  docker image ls --format '{{.Repository}}:{{.Tag}}' "ghcr.io/jamesac42/$service" \
    | { grep -E ':[0-9a-f]{40}$' || true; } \
    | while read -r ref; do
        if [[ "$keep" != *" ${ref##*:} "* ]]; then docker image rm "$ref" >/dev/null 2>&1 || true; fi
      done
  docker image prune -f >/dev/null 2>&1 || true
  docker builder prune -af --filter "until=24h" >/dev/null 2>&1 || true
}

up() { env "$var=$1" docker compose up -d --no-deps $services; }
healthy() {
  for _ in $(seq 1 45); do curl -fsS -o /dev/null "http://127.0.0.1:$port/" && return 0; sleep 2; done
  return 1
}

case "$action" in
  deploy)
    [[ "$sha" =~ ^[0-9a-f]{40}$ && -z "${extra:-}" ]] || { echo "usage: deploy <service> <40-char sha>" >&2; exit 2; }
    log "deploying ${sha:0:7} (was ${current:0:7})"
    trim_site "$current" "$prev_tag"
    env "$var=$sha" docker compose pull -q $services
    up "$sha"
    if healthy; then
      [ -n "$current" ] && [ "$current" != "$sha" ] && echo "$current" > ".tag-prev-$service"
      echo "$sha" > ".tag-$service"
      log "live on ${sha:0:7}"
      trim_site "$sha" "$current"
      log "$(df -Pk /var/lib | awk 'NR==2 {printf "disk %s used, %.1f GB free", $5, $4/1048576}')"
    else
      log "health check failed on ${sha:0:7}"
      [ -n "$current" ] && up "$current" && log "back on ${current:0:7}"
      exit 1
    fi
    ;;
  rollback)
    prev="$(cat ".tag-prev-$service" 2>/dev/null || true)"
    [ -n "$prev" ] || { echo "nothing to roll back to" >&2; exit 1; }
    up "$prev"; healthy || { log "rollback target unhealthy"; exit 1; }
    echo "$current" > ".tag-prev-$service"; echo "$prev" > ".tag-$service"
    log "rolled back to ${prev:0:7}"
    ;;
  *) echo "usage: deploy <service> <sha> | rollback <service>" >&2; exit 2 ;;
esac
