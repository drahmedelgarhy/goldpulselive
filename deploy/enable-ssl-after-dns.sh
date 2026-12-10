#!/usr/bin/env bash
set -euo pipefail
echo "=== Checking DNS A record for goldpulselive.com ==="
RESOLVED_IP="$(getent ahostsv4 goldpulselive.com | awk '{print $1; exit}' || true)"
SERVER_IP="$(curl -4 -fsS https://api.ipify.org || echo '187.77.81.40')"
echo "DNS=${RESOLVED_IP} SERVER=${SERVER_IP}"
if [[ "$RESOLVED_IP" != "$SERVER_IP" ]]; then
  echo "ERROR: goldpulselive.com still resolves to ${RESOLVED_IP} instead of ${SERVER_IP}."
  echo "Update the A record in Hostinger DNS (ns1.dns-parking.com) to ${SERVER_IP} first, wait 1-3 minutes, then re-run this script."
  exit 1
fi

certbot certonly --webroot -w /var/www/letsencrypt \
  -d goldpulselive.com -d www.goldpulselive.com \
  --non-interactive --agree-tos -m ahmed.elgarhy10@gmail.com

cat > /etc/nginx/sites-available/goldpulselive.com <<'NGINX'
# ==============================================================================
# GoldPulse Live Production Nginx Configuration (HTTPS + HTTP/2 + www Redirect)
# ==============================================================================
server {
    listen 80;
    listen [::]:80;
    server_name goldpulselive.com www.goldpulselive.com;

    location ^~ /.well-known/acme-challenge/ {
        root /var/www/letsencrypt;
        default_type "text/plain";
        try_files $uri =404;
    }

    location / {
        return 301 https://goldpulselive.com$request_uri;
    }
}

server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name www.goldpulselive.com;

    ssl_certificate /etc/letsencrypt/live/goldpulselive.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/goldpulselive.com/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;

    server_tokens off;
    add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload" always;
    add_header X-Content-Type-Options "nosniff" always;

    location = /.well-known/assetlinks.json {
        proxy_pass http://127.0.0.1:3010;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location = /.well-known/apple-app-site-association {
        proxy_pass http://127.0.0.1:3010;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location / {
        return 301 https://goldpulselive.com$request_uri;
    }
}

server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name goldpulselive.com;

    ssl_certificate /etc/letsencrypt/live/goldpulselive.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/goldpulselive.com/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;

    server_tokens off;
    client_max_body_size 50M;
    client_body_timeout 60s;

    add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;

    access_log /var/log/nginx/goldpulselive.access.log;
    error_log /var/log/nginx/goldpulselive.error.log;

    location ~ /\.(?!well-known/) {
        deny all;
        return 404;
    }

    location ~* ^/(server\.cjs(\.map)?|package(-lock)?\.json|tsconfig\.json|ecosystem\.config\.(cjs|json)|private_uploads|sagha_kyc|src/data)(/|$) {
        return 404;
    }

    location ~* \.(map|sqlite|sqlite3|sqlite-wal|sqlite-shm|db|gpbak\.json)$ {
        return 404;
    }

    location / {
        proxy_pass http://127.0.0.1:3010;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        proxy_connect_timeout 30s;
        proxy_read_timeout 90s;
        proxy_send_timeout 90s;
    }
}
NGINX

nginx -t && systemctl reload nginx
echo "=== Verifying Live HTTPS Endpoints ==="
for p in /api/health /.well-known/assetlinks.json /.well-known/apple-app-site-association /app-ads.txt /robots.txt /sitemap.xml /privacy /terms /delete-account; do
  code="$(curl -sS -o /dev/null -w '%{http_code}' "https://goldpulselive.com${p}")"
  echo "${p} -> HTTP ${code}"
done
