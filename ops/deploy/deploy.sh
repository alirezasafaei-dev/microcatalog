#!/usr/bin/env bash
set -euo pipefail

ENVIRONMENT=""
BASE_DIR="/var/www/microcatalog"
SOURCE_DIR=""
RELEASE_ID=""
KEEP_RELEASES=5
APP_SLUG="microcatalog"

usage() {
  cat <<USAGE
Usage: $(basename "$0") --env <staging|production> --source-dir <path> [options]

Required:
  --env <name>             Target environment (staging, production)
  --source-dir <path>      Extracted release source directory

Optional:
  --app-slug <name>        Logical app slug (default: microcatalog)
  --base-dir <path>        Base directory on server (default: /var/www/microcatalog)
  --release-id <id>        Release identifier (default: UTC timestamp)
  --keep-releases <n>      Number of old releases to keep per env (default: 5)
USAGE
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --env) ENVIRONMENT="${2:-}"; shift 2 ;;
    --base-dir) BASE_DIR="${2:-}"; shift 2 ;;
    --app-slug) APP_SLUG="${2:-}"; shift 2 ;;
    --source-dir) SOURCE_DIR="${2:-}"; shift 2 ;;
    --release-id) RELEASE_ID="${2:-}"; shift 2 ;;
    --keep-releases) KEEP_RELEASES="${2:-}"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) echo "[deploy] unknown argument: $1" >&2; usage; exit 1 ;;
  esac
done

if [[ -z "$ENVIRONMENT" || -z "$SOURCE_DIR" ]]; then
  usage
  exit 1
fi
if [[ "$ENVIRONMENT" != "staging" && "$ENVIRONMENT" != "production" ]]; then
  echo "[deploy] unsupported environment: $ENVIRONMENT" >&2
  exit 1
fi
if [[ ! -d "$SOURCE_DIR" ]]; then
  echo "[deploy] source directory not found: $SOURCE_DIR" >&2
  exit 1
fi
if [[ -z "$RELEASE_ID" ]]; then
  RELEASE_ID="$(date -u +%Y%m%dT%H%M%SZ)"
fi
for bin in rsync pm2 node pnpm; do
  command -v "$bin" >/dev/null 2>&1 || { echo "[deploy] $bin is required" >&2; exit 1; }
done

SHARED_DIR="$BASE_DIR/shared"
ENV_DIR="$SHARED_DIR/env"
LOG_DIR="$SHARED_DIR/logs"
UPLOADS_DIR="$SHARED_DIR/uploads"
RELEASES_DIR="$BASE_DIR/releases/$ENVIRONMENT"
CURRENT_LINK="$BASE_DIR/current/$ENVIRONMENT"
RELEASE_DIR="$RELEASES_DIR/$RELEASE_ID"
ENV_FILE="$ENV_DIR/$ENVIRONMENT.env"
APP_NAME="$APP_SLUG-$ENVIRONMENT"
APP_BACKEND_NAME="${APP_NAME}-backend"
APP_FRONTEND_NAME="${APP_NAME}-frontend"
BACKEND_PORT="3021"
FRONTEND_PORT="3023"
[[ "$ENVIRONMENT" == "production" ]] && BACKEND_PORT="3020"
[[ "$ENVIRONMENT" == "production" ]] && FRONTEND_PORT="3022"

mkdir -p "$ENV_DIR" "$LOG_DIR" "$UPLOADS_DIR" "$RELEASES_DIR" "$BASE_DIR/current"
[[ -f "$ENV_FILE" ]] || { echo "[deploy] missing env file: $ENV_FILE" >&2; exit 1; }

mkdir -p "$RELEASE_DIR"
rsync -a --delete \
  --exclude '.git' --exclude '.github' --exclude 'node_modules' --exclude '.next' \
  --exclude 'dist' --exclude 'coverage' --exclude 'test-results' \
  --exclude '.env' --exclude '.env.local' \
  "$SOURCE_DIR/" "$RELEASE_DIR/"

cd "$RELEASE_DIR"
pnpm install --frozen-lockfile

set -a
# shellcheck disable=SC1090
source "$ENV_FILE"
set +a

# Derive domain-dependent vars from BASE_DOMAIN
BASE_URL="https://${BASE_DOMAIN}"
CORS_ORIGIN="https://${BASE_DOMAIN}"
FRONTEND_URL="https://${BASE_DOMAIN}"
NEXT_PUBLIC_API_URL="https://${BASE_DOMAIN}/api/v1"
NEXT_PUBLIC_BASE_DOMAIN="${BASE_DOMAIN}"
export BASE_URL CORS_ORIGIN FRONTEND_URL NEXT_PUBLIC_API_URL NEXT_PUBLIC_BASE_DOMAIN

# Generate nginx config from templates
NGINX_TEMPLATE="$RELEASE_DIR/ops/nginx/microcatalog.conf"
NGINX_WILDCARD="$RELEASE_DIR/ops/nginx/microcatalog-wildcard.conf"
if [[ -f "$NGINX_TEMPLATE" ]]; then
  sed -e "s|__BASE_DOMAIN__|${BASE_DOMAIN}|g" "$NGINX_TEMPLATE" > /tmp/microcatalog_nginx.conf
  sudo cp /tmp/microcatalog_nginx.conf /etc/nginx/sites-available/microcatalog.conf
  if [[ -f "$NGINX_WILDCARD" ]]; then
    sed -e "s|__BASE_DOMAIN__|${BASE_DOMAIN}|g" "$NGINX_WILDCARD" > /tmp/microcatalog_wildcard.conf
    sudo cp /tmp/microcatalog_wildcard.conf /etc/nginx/sites-available/microcatalog-wildcard.conf
    sudo ln -sf /etc/nginx/sites-available/microcatalog-wildcard.conf /etc/nginx/sites-enabled/microcatalog-wildcard.conf 2>/dev/null || true
  fi
  sudo ln -sf /etc/nginx/sites-available/microcatalog.conf /etc/nginx/sites-enabled/microcatalog.conf 2>/dev/null || true
  sudo nginx -t && sudo systemctl reload nginx
  echo "[deploy] nginx config updated for domain: $BASE_DOMAIN"
fi

export NODE_ENV=production
export HOSTNAME=127.0.0.1
mkdir -p "$RELEASE_DIR/backend/logs"
ln -sfn "$UPLOADS_DIR" "$RELEASE_DIR/backend/uploads"

# Apply database migrations before building and starting services.
cd "$RELEASE_DIR/backend"
pnpm db:migrate

# Build backend
export PORT=$BACKEND_PORT
pnpm build

# Build frontend
cd "$RELEASE_DIR/frontend"
export PORT=$FRONTEND_PORT
pnpm build

# Copy static assets for standalone mode
cp -r .next/static .next/standalone/frontend/.next/static
[ -d public ] && cp -r public .next/standalone/frontend/public || true

cd "$RELEASE_DIR"

cat > ecosystem.config.cjs <<ECOSYSTEM
module.exports = {
  apps: [
    {
      name: '$APP_BACKEND_NAME',
      cwd: '$RELEASE_DIR/backend',
      script: 'node',
      args: 'dist/main.js',
      env_file: '$ENV_FILE',
      env: {
        NODE_ENV: 'production',
        HOSTNAME: '127.0.0.1',
        PORT: '$BACKEND_PORT'
      },
      max_restarts: 10,
      restart_delay: 3000,
      out_file: '$LOG_DIR/$APP_BACKEND_NAME.out.log',
      error_file: '$LOG_DIR/$APP_BACKEND_NAME.err.log',
      merge_logs: true,
      time: true
    },
    {
      name: '$APP_FRONTEND_NAME',
      cwd: '$RELEASE_DIR/frontend',
      script: 'node',
      args: '.next/standalone/frontend/server.js',
      env_file: '$ENV_FILE',
      env: {
        NODE_ENV: 'production',
        HOSTNAME: '127.0.0.1',
        PORT: '$FRONTEND_PORT',
        NEXT_PUBLIC_API_URL: 'https://${BASE_DOMAIN}/api/v1',
        NEXT_PUBLIC_BASE_DOMAIN: '${BASE_DOMAIN}'
      },
      max_restarts: 10,
      restart_delay: 3000,
      out_file: '$LOG_DIR/$APP_FRONTEND_NAME.out.log',
      error_file: '$LOG_DIR/$APP_FRONTEND_NAME.err.log',
      merge_logs: true,
      time: true
    }
  ]
};
ECOSYSTEM

pm2 delete "$APP_BACKEND_NAME" >/dev/null 2>&1 || true
pm2 delete "$APP_FRONTEND_NAME" >/dev/null 2>&1 || true
pm2 start ecosystem.config.cjs --update-env
pm2 save >/dev/null 2>&1 || true

ln -sfn "$RELEASE_DIR" "$CURRENT_LINK"

for attempt in {1..20}; do
  if curl -fsS "http://127.0.0.1:$BACKEND_PORT/api/v1/health/live" >/dev/null 2>&1; then
    echo "[deploy] health check passed for backend on port $BACKEND_PORT"
    break
  fi
  [[ "$attempt" -eq 20 ]] && { echo "[deploy] backend health check failed" >&2; exit 1; }
  sleep 2
done

for attempt in {1..20}; do
  if curl -fsS "http://127.0.0.1:$FRONTEND_PORT/" >/dev/null 2>&1; then
    echo "[deploy] health check passed for frontend on port $FRONTEND_PORT"
    break
  fi
  [[ "$attempt" -eq 20 ]] && { echo "[deploy] frontend health check failed" >&2; exit 1; }
  sleep 2
done

mapfile -t releases < <(ls -1dt "$RELEASES_DIR"/* 2>/dev/null || true)
if (( ${#releases[@]} > KEEP_RELEASES )); then
  for old_release in "${releases[@]:KEEP_RELEASES}"; do rm -rf "$old_release"; done
fi

echo "[deploy] completed $ENVIRONMENT release $RELEASE_ID"
