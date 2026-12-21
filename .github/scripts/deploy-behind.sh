#!/usr/bin/env bash
# Called by .github/workflows/deploy-behind.yml. Needs GH_TOKEN, REPO, RUN_URL.
set -euo pipefail

LABEL=deploy-behind
GRACE_MIN=${GRACE_MIN:-30}

head=$(gh api "repos/$REPO/commits/main" --jq .sha)
short=${head:0:7}

open_issue=$(gh api "repos/$REPO/issues?state=open&labels=$LABEL&per_page=1" --jq '.[0].number // empty')

live=$(gh api "repos/$REPO/commits/$head/statuses?per_page=100" \
  --jq '[.[] | select(.context == "deploy/production" and .state == "success")] | length')
if [ "$live" -gt 0 ]; then
  echo "main ($short) is live."
  if [ -n "$open_issue" ]; then
    gh api -X POST "repos/$REPO/issues/$open_issue/comments" \
      -f body="main ($short) is live now. Closing. ($RUN_URL)" > /dev/null
    gh api -X PATCH "repos/$REPO/issues/$open_issue" -f state=closed > /dev/null
  fi
  exit 0
fi

# CI on main's newest commit: only a commit that passed CI is meant to ship.
ci=$(gh api "repos/$REPO/actions/workflows/ci.yml/runs?head_sha=$head&per_page=1" \
  --jq '.workflow_runs[0] | "\(.status) \(.conclusion) \(.updated_at)"')
read -r status conclusion finished <<< "${ci:-none none none}"
if [ "$status" != completed ] || [ "$conclusion" != success ]; then
  echo "CI on $short is $status/$conclusion; nothing should have shipped yet."
  exit 0
fi

age_min=$(( ( $(date -u +%s) - $(date -u -d "$finished" +%s) ) / 60 ))
if [ "$age_min" -lt "$GRACE_MIN" ]; then
  echo "CI on $short finished $age_min min ago; giving the deploy time."
  exit 0
fi

busy=$(gh api "repos/$REPO/actions/workflows/deploy-docker.yml/runs?per_page=20" \
  --jq '[.workflow_runs[] | select(.status != "completed")] | length')
if [ "$busy" -gt 0 ]; then
  echo "A production deploy is still running or queued."
  exit 0
fi

echo "::warning title=Deploy behind::main ($short) passed CI $age_min min ago but is not live."
[ -n "$open_issue" ] && exit 0

body="The newest commit on main, $short, passed CI $age_min minutes ago, but no Deploy (Docker) run has shipped it, so production is behind main.

To fix: Actions → Deploy (Docker) → Run workflow with ref \`main\`. This issue closes itself once main is live.

Found by $RUN_URL"
gh api "repos/$REPO/issues" -f title="Production is behind main ($short)" -f body="$body" \
  -f "labels[]=$LABEL" -f "assignees[]=JamesAC42" > /dev/null
echo "Opened a $LABEL issue."
