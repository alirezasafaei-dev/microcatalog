#!/usr/bin/env bash
# One-time VPS bootstrap for MicroCatalog (Ubuntu 22.04+)
# Run ON the server as a user with sudo:
#   curl -fsSL ... | bash   OR   bash ops/deploy/bootstrap-vps.sh
set -euo pipefail

echo "[bootstrap] MicroCatalog VPS setup"

for pkg in curl git nginx postgresql; do
  if ! dpkg -s "$pkg" >/dev/null 2>&1; then
    echo "[bootstrap] installing $pkg..."
    sudo apt-get update -qq
    sudo DEBIAN_FRONTEND=noninteractive apt-get install -y "$pkg"
  fi
done

if ! command -v node >/dev/null 2>&1 || [[ "$(node -v | cut -d. -f1 | tr -d v)" -lt 20 ]]; then
  echo "[bootstrap] installing Node.js 20..."
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
  sudo DEBIAN_FRONTEND=noninteractive apt-get install -y nodejs
fi

if ! command -v pnpm >/dev/null 2>&1; then
  echo "[bootstrap] installing pnpm..."
  sudo npm install -g pnpm@9
fi

if ! command -v pm2 >/dev/null 2>&1; then
  echo "[bootstrap] installing pm2..."
  sudo npm install -g pm2
  pm2 startup systemd -u "$USER" --hp "$HOME" | tail -1 | sudo bash || true
fi

sudo mkdir -p /var/www/microcatalog/shared/{env,logs,uploads}
sudo mkdir -p /var/www/microcatalog/{releases,current}/{production,staging}
sudo chown -R "$USER:$USER" /var/www/microcatalog

if ! sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname='microcatalog_production'" | grep -q 1; then
  echo "[bootstrap] creating database microcatalog_production..."
  sudo -u postgres createdb microcatalog_production || true
fi

if [[ ! -f /etc/nginx/sites-enabled/microcatalog.conf ]]; then
  echo "[bootstrap] nginx site will be configured on first deploy"
fi

echo "[bootstrap] done"
echo "[bootstrap] next steps:"
echo "  1. Upload production.env to /var/www/microcatalog/shared/env/production.env"
echo "  2. From local machine: ./ops/deploy/push-and-deploy.sh --env production"