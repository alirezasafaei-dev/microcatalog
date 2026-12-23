#!/usr/bin/env bash
# Deploy MicroCatalog from local machine to VPS
# Prerequisites: .env.vps, .env.production, SSH key on server
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
ENVIRONMENT="production"
SSH_KEY="${SSH_KEY:-$HOME/.ssh/microcatalog_deploy}"
DRY_RUN=false

usage() {
  cat <<USAGE
Usage: $(basename "$0") [options]

Deploys local codebase to VPS and runs ops/deploy/deploy.sh remotely.

Options:
  --env production              Legacy production workflow; staging is blocked
  --ssh-key <path>             SSH private key (default: ~/.ssh/microcatalog_deploy)
  --dry-run                    Show rsync command without executing
  -h, --help                   Show help

Required local files:
  .env.vps          VPS_IP, USERNAME (see .env.vps.example)
  .env.production   Secrets + BASE_DOMAIN (see .env.production.example)

USAGE
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --env)
      # Reject staging immediately, even when a later --env overrides it.
      case "${2:-}" in
        production) shift 2 ;;
        staging) echo "Staging is disabled in this script; use a separately verified isolated pilot workflow." >&2; exit 1 ;;
        *) echo "Invalid --env" >&2; exit 1 ;;
      esac
      ;;
    --ssh-key) SSH_KEY="${2:-}"; shift 2 ;;
    --dry-run) DRY_RUN=true; shift ;;
    -h|--help) usage; exit 0 ;;
    *) echo "Unknown: $1" >&2; usage; exit 1 ;;
  esac
done

VPS_ENV="$ROOT/.env.vps"
[[ -f "$VPS_ENV" ]] && set -a && source "$VPS_ENV" && set +a

VPS_IP="${VPS_IP:-}"
USERNAME="${USERNAME:-ubuntu}"
SSH_PORT="${PORT:-22}"
SSH_KEY="${SSH_KEY/#\~/$HOME}"

[[ -n "$VPS_IP" ]] || { echo "Missing VPS_IP in .env.vps" >&2; exit 1; }
[[ -f "$SSH_KEY" ]] || { echo "SSH key not found: $SSH_KEY" >&2; exit 1; }

PROD_ENV="$ROOT/.env.production"
[[ -f "$PROD_ENV" ]] || {
  echo "Missing .env.production — copy from .env.production.example" >&2
  exit 1
}

SSH_OPTS=(-i "$SSH_KEY" -o IdentitiesOnly=yes -o ConnectTimeout=20 -p "$SSH_PORT")
REMOTE="${USERNAME}@${VPS_IP}"
REMOTE_SRC="/tmp/microcatalog-deploy-src-$$"
ENV_FILE_NAME="${ENVIRONMENT}.env"

echo "[push] target: $REMOTE ($ENVIRONMENT)"
echo "[push] preflight: local quality gates..."

cd "$ROOT"
pnpm install --frozen-lockfile
pnpm type-check
cd backend && pnpm test:contract && cd "$ROOT"

RSYNC_OPTS=(-az --delete
  --exclude '.git' --exclude '.github' --exclude 'node_modules' --exclude '.next'
  --exclude 'dist' --exclude 'coverage' --exclude 'uploads' --exclude 'test-results'
  --exclude '.env' --exclude '.env.local' --exclude '.env.production' --exclude '.env.vps'
  --exclude 'frontend/.next' --exclude 'backend/dist'
)

if $DRY_RUN; then
  echo "rsync ${RSYNC_OPTS[*]} -e ssh ... $ROOT/ $REMOTE:$REMOTE_SRC/"
  exit 0
fi

echo "[push] syncing source to VPS..."
ssh "${SSH_OPTS[@]}" "$REMOTE" "mkdir -p $REMOTE_SRC"
rsync "${RSYNC_OPTS[@]}" -e "ssh ${SSH_OPTS[*]}" "$ROOT/" "$REMOTE:$REMOTE_SRC/"

echo "[push] uploading environment file..."
ssh "${SSH_OPTS[@]}" "$REMOTE" "sudo mkdir -p /var/www/microcatalog/shared/env"
scp "${SSH_OPTS[@]}" "$PROD_ENV" "$REMOTE:/tmp/microcatalog_${ENV_FILE_NAME}"
ssh "${SSH_OPTS[@]}" "$REMOTE" "sudo mv /tmp/microcatalog_${ENV_FILE_NAME} /var/www/microcatalog/shared/env/${ENV_FILE_NAME} && sudo chown $USERNAME:$USERNAME /var/www/microcatalog/shared/env/${ENV_FILE_NAME}"

echo "[push] running remote deploy..."
ssh "${SSH_OPTS[@]}" "$REMOTE" "bash $REMOTE_SRC/ops/deploy/deploy.sh --env $ENVIRONMENT --source-dir $REMOTE_SRC"

echo "[push] post-deploy smoke test (on server)..."
BASE_DOMAIN="$(grep '^BASE_DOMAIN=' "$PROD_ENV" | cut -d= -f2- | tr -d '"' | tr -d "'" || true)"
if [[ -n "$BASE_DOMAIN" ]]; then
  ssh "${SSH_OPTS[@]}" "$REMOTE" "bash $REMOTE_SRC/ops/deploy/smoke-test.sh --domain $BASE_DOMAIN --on-server"
else
  echo "[push] skip smoke test (BASE_DOMAIN not in .env.production)"
fi

ssh "${SSH_OPTS[@]}" "$REMOTE" "rm -rf $REMOTE_SRC" || true

echo "[push] deploy completed successfully"
