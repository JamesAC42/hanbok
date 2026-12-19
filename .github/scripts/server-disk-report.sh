#!/usr/bin/env bash
# Reads the Hanbok server's answer to `tidy` (deploy/compose-entry.sh) and keeps
# one GitHub issue, labelled server-disk, in step with it: opened (assigned to
# James) when the disk is FULL_PCT percent used or more, or when the server's
# copies of deploy/compose-entry.sh or deploy/disk-guard.sh differ from this
# commit's; updated with a comment when that changes; closed once all is well.
# Run by .github/workflows/server-disk.yml.
#
#   server-disk-report.sh <file with the server's answer> <ssh exit code>
#
# Env: GH_TOKEN, REPO (owner/name), RUN_URL; optional FULL_PCT (80), ASSIGNEE.
set -euo pipefail
answer="$1"
ssh_exit="$2"
FULL_PCT="${FULL_PCT:-80}"
ASSIGNEE="${ASSIGNEE:-JamesAC42}"
LABEL=server-disk
INSTALL='curl -fsSL https://raw.githubusercontent.com/JamesAC42/hanbok/main/deploy/install-scripts.sh | sudo bash'

value() { sed -n "s/^$1=//p" "$answer" | tail -n 1; }

pct="" free="" size="" entry="" guard=""
if [ "$ssh_exit" != 0 ]; then
  if grep -q '^usage:' "$answer"; then
    entry=outdated # the server's copy is older than the tidy command
  else
    echo "Couldn't ask the server (ssh exit $ssh_exit):"
    cat "$answer"
    exit 1
  fi
else
  pct="$(value disk_used_pct)"
  free="$(value disk_free_gb)"
  size="$(value disk_size_gb)"
  entry="$(value entry_sha256)"
  guard="$(value guard_sha256)"
  [[ "$pct" =~ ^[0-9]+$ ]] || { echo "The server's answer has no disk_used_pct:"; cat "$answer"; exit 1; }
fi

if [ -n "$pct" ]; then
  summary="Disk: ${pct}% used, ${free} GB free of ${size} GB."
else
  summary="Disk: unknown (the server's deploy script is too old to report it)."
fi

problems=()
keys=()
if [ -n "$pct" ] && [ "$pct" -ge "$FULL_PCT" ]; then
  problems+=("- The disk is **${pct}% full**, even after deleting old builds.")
  keys+=(disk)
fi
if [ "$entry" != "$(sha256sum deploy/compose-entry.sh | cut -d' ' -f1)" ]; then
  problems+=("- The server runs an older copy of \`deploy/compose-entry.sh\` (the deploy script), so deploys miss its latest fixes.")
  keys+=(entry)
fi
if [ "$guard" = missing ]; then
  problems+=("- The hourly cleanup (\`deploy/disk-guard.sh\`) isn't installed on the server.")
  keys+=(guard)
elif [ -n "$guard" ] && [ "$guard" != "$(sha256sum deploy/disk-guard.sh | cut -d' ' -f1)" ]; then
  problems+=("- The server runs an older copy of the hourly cleanup (\`deploy/disk-guard.sh\`).")
  keys+=(guard)
fi

echo "$summary"
api() { gh api -H 'Accept: application/vnd.github+json' "$@"; }
issue="$(api "repos/$REPO/issues?state=open&labels=$LABEL&per_page=10" --jq '.[0].number // empty')"

if [ ${#problems[@]} -eq 0 ]; then
  echo "All clear."
  if [ -n "$issue" ]; then
    api -X POST "repos/$REPO/issues/$issue/comments" -f body="All clear. $summary The server runs this repo's deploy script and hourly cleanup. [Check run]($RUN_URL)" >/dev/null
    api -X PATCH "repos/$REPO/issues/$issue" -f state=closed -f state_reason=completed >/dev/null
    echo "Closed #$issue."
  fi
  exit 0
fi

for p in "${problems[@]}"; do echo "::warning title=Server disk::${p#- }"; done

marker="<!-- server-disk: ${keys[*]} -->"
if [[ " ${keys[*]} " == *" disk "* ]]; then
  title="Hanbok server disk is ${pct}% full"
else
  title="Update the scripts on the Hanbok server"
fi
fix=""
if [[ " ${keys[*]} " == *" entry "* || " ${keys[*]} " == *" guard "* ]]; then
  fix+=$(printf '%s\n\n```\n%s\n```\n\n%s' \
    "**Fix:** on the Hanbok server (not the sites one), run:" \
    "$INSTALL" \
    "It installs this repo's deploy script and hourly cleanup, then cleans up once. Right after a merge, give GitHub a few minutes to serve the new files first.")
fi
if [[ " ${keys[*]} " == *" disk "* ]]; then
  [ -z "$fix" ] || fix+=$'\n\n'
  fix+=$(printf '%s\n\n```\n%s\n```' \
    "$([[ " ${keys[*]} " == *" guard "* ]] && echo "If it's still full after that, see what is filling it:" || echo "The hourly cleanup has already deleted every image no container uses. To see what is filling the disk, run on the server:")" \
    $'sudo docker system df\nsudo du -xh -d 2 /var/lib /srv | sort -h | tail -15')
fi
body="$(printf '%s\n\n%s\n\n%s\n\n%s\n\n%s' \
  "The [server disk check]($RUN_URL) found:" \
  "$(printf '%s\n' "${problems[@]}")" \
  "$summary" \
  "$fix" \
  "This issue closes itself once the disk is under ${FULL_PCT}% and the server's scripts match the ones in \`deploy/\`.
$marker")"

if [ -z "$issue" ]; then
  api -X POST "repos/$REPO/labels" -f name="$LABEL" -f color=d93f0b \
    -f description="Hanbok server disk filling up or its scripts out of date" >/dev/null 2>&1 || true
  issue="$(api -X POST "repos/$REPO/issues" -f title="$title" -f body="$body" \
    -f "labels[]=$LABEL" -f "labels[]=production" -f "assignees[]=$ASSIGNEE" --jq .number)"
  echo "Opened #$issue: $title"
  exit 0
fi

if grep -qF -- "$marker" <<< "$(api "repos/$REPO/issues/$issue" --jq .body)"; then
  echo "#$issue already says this."
  exit 0
fi
api -X PATCH "repos/$REPO/issues/$issue" -f title="$title" -f body="$body" >/dev/null
api -X POST "repos/$REPO/issues/$issue/comments" \
  -f body="$(printf 'Changed since the last check:\n\n%s\n\n%s [Check run](%s)' "$(printf '%s\n' "${problems[@]}")" "$summary" "$RUN_URL")" >/dev/null
echo "Updated #$issue: $title"
