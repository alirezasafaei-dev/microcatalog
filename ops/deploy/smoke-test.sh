#!/usr/bin/env bash
# Post-deploy smoke tests
set -euo pipefail

DOMAIN=""
ON_SERVER=false

while [[ $# -gt 0 ]]; do
  case "$1" in
    --domain) DOMAIN="${2:-}"; shift 2 ;;
    --on-server) ON_SERVER=true; shift ;;
    -h|--help)
      echo "Usage: $0 --domain example.com [--on-server]"
      echo "  --on-server  Test localhost ports (run on VPS after deploy)"
      exit 0
      ;;
    *) echo "Unknown: $1" >&2; exit 1 ;;
  esac
done

[[ -n "$DOMAIN" ]] || { echo "Missing --domain" >&2; exit 1; }

FAIL=0
ok() { echo "  ✓ $1"; }
bad() { echo "  ✗ $1"; FAIL=$((FAIL + 1)); }

echo "[smoke] domain=$DOMAIN on_server=$ON_SERVER"

if $ON_SERVER; then
  curl -fsS http://127.0.0.1:3020/api/v1/health/live >/dev/null 2>&1 && ok "backend :3020 health" || bad "backend :3020 health"
  curl -fsS -o /dev/null http://127.0.0.1:3022/ 2>/dev/null && ok "frontend :3022" || bad "frontend :3022"
  HTML="$(curl -fsS http://127.0.0.1:3022/ 2>/dev/null || true)"
  [[ -n "$HTML" ]] && ok "homepage HTML" || bad "homepage HTML"
  echo "$HTML" | grep -qE '/_next/static/.*\.css' && ok "CSS linked in HTML" || bad "CSS linked in HTML"
  CSS_PATH="$(echo "$HTML" | grep -oE '/_next/static/[^"]+\.css' | head -1 || true)"
  if [[ -n "$CSS_PATH" ]]; then
    curl -fsS -o /dev/null "http://127.0.0.1:3022${CSS_PATH}" 2>/dev/null && ok "CSS asset loads" || bad "CSS asset loads"
  fi
  sudo nginx -t >/dev/null 2>&1 && ok "nginx config" || bad "nginx config"
  pm2 jlist 2>/dev/null | grep -q 'microcatalog-production-backend' && ok "pm2 backend" || bad "pm2 backend"
  pm2 jlist 2>/dev/null | grep -q 'microcatalog-production-frontend' && ok "pm2 frontend" || bad "pm2 frontend"
else
  BASE="https://${DOMAIN}"
  curl -fsS -o /dev/null "$BASE/" 2>/dev/null && ok "HTTPS homepage" || bad "HTTPS homepage"
  curl -fsS "$BASE/api/v1/health/live" >/dev/null 2>&1 && ok "HTTPS health" || bad "HTTPS health"
  HTML="$(curl -fsS "$BASE/" 2>/dev/null || true)"
  echo "$HTML" | grep -qE '/_next/static/.*\.css' && ok "CSS linked" || bad "CSS linked"
  curl -fsS -o /dev/null "$BASE/pricing" 2>/dev/null && ok "/pricing" || bad "/pricing"
  curl -fsS -o /dev/null "$BASE/signup" 2>/dev/null && ok "/signup" || bad "/signup"
fi

if [[ "$FAIL" -gt 0 ]]; then
  echo "[smoke] $FAIL failed"
  exit 1
fi
echo "[smoke] all passed"