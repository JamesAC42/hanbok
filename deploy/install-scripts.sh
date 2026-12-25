#!/usr/bin/env bash
# Installs or updates a Docker server's copies of the scripts in deploy/. Run
# it as root on the server after any change to them is merged (give GitHub a
# few minutes to serve the new files):
#
#   curl -fsSL https://raw.githubusercontent.com/JamesAC42/hanbok/main/deploy/install-scripts.sh | sudo bash
#
# It tells the two servers apart by what's in /srv: /srv/hanbok (Hanbok and
# its staging) or /srv/sites (blog, kirakissu, umami, scraple). Then it puts in
# place:
#   - the deploy key's forced command, /home/deploy/hanbok-deploy-entry.sh
#     (compose-entry.sh or sites/sites-entry.sh), owned by root so the key
#     can't change it
#   - the hourly Docker cleanup, /usr/local/sbin/hanbok-disk-guard
#     (disk-guard.sh), run from /etc/cron.d/hanbok-disk-guard
#   - a 500 MB cap on the system journal
#   - Cloudflare's address ranges for nginx's real-visitor-IP setting,
#     /usr/local/sbin/hanbok-cloudflare-ips (cloudflare-real-ip.sh), run now
#     and weekly from /etc/cron.d/hanbok-cloudflare-ips
# and runs the cleanup once. setup-server.sh runs it on a new server.
set -euo pipefail

# Everything is in a function so bash reads the whole file before running any
# of it (it arrives through a pipe).
main() {
  local repo_raw="${REPO_RAW:-https://raw.githubusercontent.com/JamesAC42/hanbok/main}" entry
  [ "$(id -u)" = 0 ] || { echo "run as root (sudo)" >&2; exit 1; }
  id deploy >/dev/null 2>&1 || { echo "there's no deploy user; run deploy/setup-server.sh first" >&2; exit 1; }

  if [ -d /srv/hanbok ]; then
    entry=deploy/compose-entry.sh
  elif [ -d /srv/sites ]; then
    entry=deploy/sites/sites-entry.sh
  else
    echo "neither /srv/hanbok nor /srv/sites is here; run deploy/setup-server.sh first" >&2
    exit 1
  fi

  tmp="$(mktemp -d)"
  trap 'rm -rf "$tmp"' EXIT
  curl -fsSL "$repo_raw/$entry" -o "$tmp/entry"
  curl -fsSL "$repo_raw/deploy/disk-guard.sh" -o "$tmp/guard"
  curl -fsSL "$repo_raw/deploy/cloudflare-real-ip.sh" -o "$tmp/cfips"
  bash -n "$tmp/entry"
  bash -n "$tmp/guard"
  bash -n "$tmp/cfips"
  # install replaces the file rather than writing into it, so a deploy that
  # is running the old copy right now finishes normally.
  install -o root -g root -m 755 "$tmp/entry" /home/deploy/hanbok-deploy-entry.sh
  install -o root -g root -m 755 "$tmp/guard" /usr/local/sbin/hanbok-disk-guard
  install -o root -g root -m 755 "$tmp/cfips" /usr/local/sbin/hanbok-cloudflare-ips

  cat > /etc/cron.d/hanbok-disk-guard <<'CRON'
# Hourly Docker cleanup (deploy/disk-guard.sh in the hanbok repo).
# Output: journalctl -t hanbok-disk-guard
17 * * * * root /usr/local/sbin/hanbok-disk-guard 2>&1 | logger -t hanbok-disk-guard
CRON
  chmod 644 /etc/cron.d/hanbok-disk-guard

  cat > /etc/cron.d/hanbok-cloudflare-ips <<'CRON'
# Weekly refresh of Cloudflare's address ranges for nginx (deploy/cloudflare-real-ip.sh).
# Output: journalctl -t hanbok-cloudflare-ips
41 4 * * 1 root /usr/local/sbin/hanbok-cloudflare-ips 2>&1 | logger -t hanbok-cloudflare-ips
CRON
  chmod 644 /etc/cron.d/hanbok-cloudflare-ips

  install -d /etc/systemd/journald.conf.d
  printf '[Journal]\nSystemMaxUse=500M\n' > /etc/systemd/journald.conf.d/hanbok-size.conf
  systemctl restart systemd-journald

  # A failed range download must not stop the rest of the install.
  /usr/local/sbin/hanbok-cloudflare-ips || echo "Cloudflare ranges not written this time; the weekly run will retry." >&2

  echo "Installed $entry as /home/deploy/hanbok-deploy-entry.sh and the hourly cleanup. Running the cleanup now:"
  /usr/local/sbin/hanbok-disk-guard
  df -h /
}

main "$@"
