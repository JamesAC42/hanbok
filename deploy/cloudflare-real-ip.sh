#!/usr/bin/env bash
# Writes /etc/nginx/conf.d/cloudflare-real-ip.conf from Cloudflare's published
# address ranges, so that once the site is behind Cloudflare nginx logs and
# forwards the visitor's own IP (CF-Connecting-IP) instead of a Cloudflare
# edge IP. The API's rate limits, sign-up limits and the signed-out free
# allowance are all keyed on that IP; without this, every visitor routed
# through the same Cloudflare server would share one limit.
#
# Safe to run before the switch: the header is only believed when the request
# comes from a Cloudflare address, so direct visitors are unaffected and
# nobody can fake their IP by sending the header themselves.
#
# install-scripts.sh installs this as /usr/local/sbin/hanbok-cloudflare-ips
# and runs it weekly. If the download fails or nginx rejects the result, the
# file already in place stays and nginx is not reloaded.
set -euo pipefail

main() {
  local out=/etc/nginx/conf.d/cloudflare-real-ip.conf v4 v6
  [ "$(id -u)" = 0 ] || { echo "run as root (sudo)" >&2; exit 1; }

  tmp="$(mktemp -d)"
  trap 'rm -rf "$tmp"' EXIT
  curl -fsS --max-time 20 https://www.cloudflare.com/ips-v4 -o "$tmp/v4"
  curl -fsS --max-time 20 https://www.cloudflare.com/ips-v6 -o "$tmp/v6"

  # Keep only lines that look like CIDR ranges, so an error page can never
  # end up in the nginx config.
  v4="$(grep -E '^[0-9]{1,3}(\.[0-9]{1,3}){3}/[0-9]{1,2}$' "$tmp/v4" || true)"
  v6="$(grep -Ei '^[0-9a-f:]+/[0-9]{1,3}$' "$tmp/v6" || true)"
  if [ "$(printf '%s\n' "$v4" | grep -c .)" -lt 5 ] || [ "$(printf '%s\n' "$v6" | grep -c .)" -lt 3 ]; then
    echo "Cloudflare's range lists look wrong; leaving $out as it is" >&2
    exit 1
  fi

  {
    echo "# Written by hanbok-cloudflare-ips (deploy/cloudflare-real-ip.sh) on $(date -u +%F)."
    echo "# Do not edit by hand: the weekly run replaces it."
    printf '%s\n' "$v4" "$v6" | sed 's/^/set_real_ip_from /; s/$/;/'
    echo "real_ip_header CF-Connecting-IP;"
  } > "$tmp/conf"

  if [ -f "$out" ] && cmp -s <(grep -v '^#' "$tmp/conf") <(grep -v '^#' "$out"); then
    echo "Cloudflare ranges unchanged; $out is current."
    exit 0
  fi

  [ -f "$out" ] && cp "$out" "$tmp/old"
  install -o root -g root -m 644 "$tmp/conf" "$out"
  if ! nginx -t 2>"$tmp/nginx-test"; then
    cat "$tmp/nginx-test" >&2
    if [ -f "$tmp/old" ]; then install -m 644 "$tmp/old" "$out"; else rm -f "$out"; fi
    echo "nginx rejected the new file; put the old one back" >&2
    exit 1
  fi
  systemctl reload nginx
  echo "Wrote $out ($(grep -c set_real_ip_from "$out") ranges) and reloaded nginx."
}

main "$@"
