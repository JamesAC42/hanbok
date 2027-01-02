#!/usr/bin/env bash
# Firewall for the Hanbok server once it is behind Cloudflare. Run as root:
#
#   U=https://raw.githubusercontent.com/JamesAC42/hanbok/main/deploy/cloudflare.sh
#   curl -fsSL "$U" | sudo bash -s -- status
#
#   status    show what is set up (changes nothing)
#   lock      firewall: ports 80 and 443 answer Cloudflare only. Refuses while
#             any site on this server still points straight at it.
#   unlock    firewall: ports 80 and 443 open to everyone again. Run this
#             before turning Cloudflare's proxy off.
#
# SSH (port 22) is never touched.
set -euo pipefail

# https://www.cloudflare.com/ips-v4, checked 2027-01-02. Same list as
# server/utils/clientIp.js (server/test/clientIp.test.js checks). No IPv6
# ranges: this server only has an IPv4 address in DNS, so that is how
# Cloudflare reaches it.
RANGES="173.245.48.0/20 103.21.244.0/22 103.22.200.0/22 103.31.4.0/22 141.101.64.0/18 108.162.192.0/18 190.93.240.0/20 188.114.96.0/20 197.234.240.0/22 198.41.128.0/17 162.158.0.0/15 104.16.0.0/13 104.24.0.0/14 172.64.0.0/13 131.0.72.0/22"
SITES="hanbokstudy.com www.hanbokstudy.com staging.hanbokstudy.com"

[ "$(id -u)" = 0 ] || { echo "run with sudo" >&2; exit 1; }

# Asks Cloudflare's public DNS, not this server's cache. Prints one IPv4 per line.
lookup() {
  curl -fsS --max-time 10 -H 'accept: application/dns-json' \
    "https://cloudflare-dns.com/dns-query?name=$1&type=A" |
    grep -oE '"data": ?"[0-9.]+"' | grep -oE '[0-9]+(\.[0-9]+){3}' || true
}

in_cloudflare() {
  python3 -c 'import ipaddress,sys; ip=ipaddress.ip_address(sys.argv[1]); sys.exit(not any(ip in ipaddress.ip_network(r) for r in sys.argv[2].split()))' "$1" "$RANGES"
}

# 0 when every address of a site is Cloudflare's.
proxied() {
  local ips ip
  ips="$(lookup "$1")"
  [ -n "$ips" ] || return 1
  for ip in $ips; do in_cloudflare "$ip" || return 1; done
}

# Rules that let anyone reach the web ports (Cloudflare's rules name a source).
open_rules() {
  ufw show added | grep -E "Nginx|(^|[ ,])(80|443)([ ,/]|$)" | grep -v ' from ' || true
}

status() {
  local s
  echo "DNS:"
  for s in $SITES; do
    if proxied "$s"; then
      echo "  $s goes through Cloudflare"
    else
      echo "  $s points straight at $(lookup "$s" | paste -sd' ' | grep . || echo 'nothing (no answer)')"
    fi
  done
  echo "Ports 80 and 443:"
  if [ -n "$(open_rules)" ]; then
    echo "  open to everyone"
  elif ufw show added | grep -q cloudflare; then
    echo "  open to Cloudflare only"
  else
    echo "  no firewall rule lets web traffic in"
  fi
  echo "Certificates renew with:"
  grep -H '^authenticator' /etc/letsencrypt/renewal/*.conf 2>/dev/null |
    sed -E 's#.*/renewal/(.*)\.conf:authenticator = #  \1: #' || echo "  no certificates found"
}

lock() {
  local s r
  for s in $SITES; do
    if ! proxied "$s"; then
      echo "$s does not go through Cloudflare yet, so locking would take it offline. Nothing was changed." >&2
      exit 1
    fi
  done
  # Let Cloudflare in first, then close the door for everyone else.
  for r in $RANGES; do ufw allow proto tcp from "$r" to any port 80,443 comment cloudflare >/dev/null; done
  ufw delete allow 'Nginx Full' >/dev/null 2>&1 || true
  ufw delete allow 80/tcp >/dev/null 2>&1 || true
  ufw delete allow 443/tcp >/dev/null 2>&1 || true
  if [ -n "$(open_rules)" ]; then
    echo "Cloudflare is allowed in, but these older rules still let everyone in:" >&2
    open_rules >&2
    exit 1
  fi
  echo "Done. To undo it, run this script with: unlock"
}

unlock() {
  local r
  ufw allow 'Nginx Full' >/dev/null
  for r in $RANGES; do ufw delete allow proto tcp from "$r" to any port 80,443 >/dev/null 2>&1 || true; done
  echo "Done."
}

case "${1:-status}" in
  status) status ;;
  lock) lock; status ;;
  unlock) unlock; status ;;
  *) echo "usage: cloudflare.sh status|lock|unlock" >&2; exit 2 ;;
esac
