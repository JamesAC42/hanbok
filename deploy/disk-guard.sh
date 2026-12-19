#!/usr/bin/env bash
# Hourly Docker cleanup on both servers (Hanbok and sites). Runs as root from
# /etc/cron.d/hanbok-disk-guard; deploy/install-scripts.sh installs it as
# /usr/local/sbin/hanbok-disk-guard. It doesn't depend on the deploy scripts,
# so the disk stays clear even when the server's copy of one of those is out of
# date (that is how the disk filled again on Dec 19 2026).
#
# Every run deletes:
#   - our own builds (ghcr.io/jamesac42/<name>:<commit sha>) except the ones
#     that run or would be rolled back to (the .tag files in /srv/hanbok,
#     /srv/hanbok-staging and /srv/sites)
#   - untagged images, and Docker build cache older than a day
# If the disk is still FULL_PCT (80) percent used or more, it also deletes
# every image no container uses (a rollback pulls its images again from GHCR),
# shrinks the system journal and empties apt's download cache.
#
# Its output goes to the journal: journalctl -t hanbok-disk-guard
set -euo pipefail
export PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
FULL_PCT="${FULL_PCT:-80}"

[ "$(id -u)" = 0 ] || { echo "run as root" >&2; exit 1; }

used_pct() { df -Pk /var/lib | awk 'NR==2 {sub("%", "", $5); print $5}'; }
disk() { df -Pk /var/lib | awk 'NR==2 {printf "disk %s used, %.1f GB free", $5, $4/1048576}'; }

# Wait for a deploy that is running: it may have pulled images that no .tag
# file names yet. Same lock files as compose-entry.sh and sites-entry.sh.
for dir in /srv/hanbok /srv/sites; do
  [ -d "$dir" ] || continue
  [ -e "$dir/.deploy.lock" ] || touch "$dir/.deploy.lock"
  exec {fd}<"$dir/.deploy.lock"
  flock -w 900 "$fd" || { echo "a deploy has held $dir for 15 minutes; trying again next hour"; exit 0; }
done

keep=" "
for f in /srv/hanbok/.tag /srv/hanbok/.tag-prev /srv/hanbok-staging/.tag /srv/hanbok-staging/.tag-prev /srv/sites/.tag-*; do
  if [ -r "$f" ]; then keep+="$(cat "$f") "; fi
done

removed=0
while read -r image; do
  [[ "$keep" == *" ${image##*:} "* ]] && continue
  # Fails, and is skipped, if a container still uses it.
  if docker image rm "$image" >/dev/null 2>&1; then removed=$((removed + 1)); fi
done < <(docker image ls --format '{{.Repository}}:{{.Tag}}' | { grep -E '^ghcr\.io/jamesac42/[a-z0-9._-]+:[0-9a-f]{40}$' || true; })
docker image prune -f >/dev/null 2>&1 || true
docker builder prune -af --filter "until=24h" >/dev/null 2>&1 || true

if [ "$(used_pct)" -ge "$FULL_PCT" ]; then
  echo "still $(disk) after removing $removed old builds; removing every image no container uses"
  docker image prune -af >/dev/null 2>&1 || true
  docker builder prune -af >/dev/null 2>&1 || true
  journalctl --vacuum-size=200M >/dev/null 2>&1 || true
  apt-get clean >/dev/null 2>&1 || true
  if [ "$(used_pct)" -ge "$FULL_PCT" ]; then
    echo "WARNING: still $(disk). Find what's using it: sudo docker system df; sudo du -xh -d 2 /var/lib /srv | sort -h | tail -15"
    exit 0
  fi
fi
echo "removed $removed old builds; $(disk)"
