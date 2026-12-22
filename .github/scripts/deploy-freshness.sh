#!/usr/bin/env bash
# Prints stale=true when commit $1 is already included in what production runs,
# else stale=false. "What production runs" = the newest commit on main marked
# deploy/production by deploy-docker.yml. If no mark is found, or the compare
# fails, it prints stale=false so a deploy is never blocked by this check.
# Needs GH_TOKEN and REPO.
set -uo pipefail
sha="$1"

live=""
for c in $(gh api "repos/$REPO/commits?sha=main&per_page=30" --jq '.[].sha' 2>/dev/null); do
  n=$(gh api "repos/$REPO/commits/$c/statuses?per_page=100" \
    --jq '[.[] | select(.context == "deploy/production" and .state == "success")] | length' 2>/dev/null || echo 0)
  if [ "${n:-0}" -gt 0 ]; then live="$c"; break; fi
done

if [ -z "$live" ]; then
  echo "No live mark in the last 30 commits on main; deploying ${sha:0:7}." >&2
  echo "stale=false"; exit 0
fi

# compare base...head: "behind" or "identical" means $sha is already in $live.
rel=$(gh api "repos/$REPO/compare/$live...$sha" --jq .status 2>/dev/null || echo unknown)
echo "Production runs ${live:0:7}; ${sha:0:7} is $rel relative to it." >&2
case "$rel" in
  behind|identical) echo "::notice title=Deploy skipped::${sha:0:7} is already included in live ${live:0:7}" >&2; echo "stale=true" ;;
  *) echo "stale=false" ;;
esac
