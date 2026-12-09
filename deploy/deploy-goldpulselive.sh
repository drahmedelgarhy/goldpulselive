#!/usr/bin/env bash
# ==============================================================================
# GoldPulse Live (نبض الذهب مباشر) — Production Web Deploy Script
# Domain: https://goldpulselive.com
# ==============================================================================
set -euo pipefail

APP_DIR="${GPL_APP_DIR:-/var/www/goldpulselive}"
SITE_URL="${GPL_SITE_URL:-https://goldpulselive.com}"
PM2_APP="${GPL_PM2_APP:-goldpulselive}"

cd "$APP_DIR"

echo "=== [1/4] Installing dependencies ==="
npm ci --no-audit --no-fund

echo "=== [2/4] Building Web + Express Server (dist/ + dist/server.cjs) ==="
npm run build

echo "=== [3/4] Restarting PM2 service (${PM2_APP}) ==="
if pm2 describe "$PM2_APP" >/dev/null 2>&1; then
  pm2 reload "$PM2_APP" --update-env
else
  PORT=3010 pm2 start dist/server.cjs --name "$PM2_APP"
fi
pm2 save

echo "=== [4/4] Verifying live health ==="
sleep 2
curl -fsS --max-time 10 "${SITE_URL}/api/health" && echo ""
echo "=== GoldPulse Live Deploy Complete (${SITE_URL}) ==="
