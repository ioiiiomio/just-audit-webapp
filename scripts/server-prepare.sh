#!/usr/bin/env bash
# One-time preparation of cloud-001 (Hoster.kz, Ubuntu 24.04) for Just Audit.
#
#   sudo ./scripts/server-prepare.sh
#
# This box is NOT dedicated to this project: it already runs Nextcloud
# (cloud.justaudit.kz) and OnlyOffice (office.justaudit.kz) behind the system
# nginx, with docker, ufw and certbot already in place. The script therefore
# only adds what is missing and refuses to touch anything that already exists —
# it does not install docker, does not change ufw rules, and does not touch
# sshd. Run the checks it prints if any of those look wrong.
set -euo pipefail

DEPLOY_USER="${DEPLOY_USER:-deploy}"
STACK_DIR="${STACK_DIR:-/opt/justaudit}"
APP_DIR="$STACK_DIR/app"
VHOST_SRC="$(cd "$(dirname "$0")/.." && pwd)/deploy/nginx/justaudit.kz.conf"
VHOST_DST="/etc/nginx/sites-available/justaudit"
# Override while the apex still points at Vercel, e.g.
#   DOMAINS="stage.justaudit.kz" sudo -E ./scripts/server-prepare.sh
read -r -a DOMAINS <<< "${DOMAINS:-justaudit.kz www.justaudit.kz}"
CERT_EMAIL="${CERT_EMAIL:-admin@justaudit.kz}"

[ "$(id -u)" -eq 0 ] || { echo "run with sudo"; exit 1; }

echo "==> Checking what is already here"
command -v docker  >/dev/null || { echo "docker is missing — this box should already have it"; exit 1; }
command -v nginx   >/dev/null || { echo "nginx is missing"; exit 1; }
command -v certbot >/dev/null || { echo "certbot is missing"; exit 1; }
docker --version
nginx -v
echo "ufw:"; ufw status | head -8

echo "==> Deploy user"
id -u "$DEPLOY_USER" >/dev/null 2>&1 || adduser --disabled-password --gecos "" "$DEPLOY_USER"
# Docker group membership is root-equivalent; it is what lets CI deploy without sudo.
usermod -aG docker "$DEPLOY_USER"

echo "==> Stack directories"
install -d -o "$DEPLOY_USER" -g "$DEPLOY_USER" "$STACK_DIR" "$APP_DIR"
if [ ! -f "$STACK_DIR/.env" ]; then
  echo "    !! $STACK_DIR/.env is missing — copy it from .env.example and fill it in"
  echo "       (chown $DEPLOY_USER, chmod 600) before running scripts/deploy.sh"
fi

echo "==> nginx vhost"
if [ -e "$VHOST_DST" ]; then
  echo "    $VHOST_DST already exists — leaving it alone (certbot manages it)"
else
  cp "$VHOST_SRC" "$VHOST_DST"
  ln -sfn "$VHOST_DST" /etc/nginx/sites-enabled/justaudit
  nginx -t
  systemctl reload nginx
  echo "    installed and reloaded"
fi

echo "==> TLS certificate"
if [ "${SKIP_CERTBOT:-0}" = "1" ]; then
  echo "    SKIP_CERTBOT=1 — issue it after the DNS cutover with:"
  echo "    sudo certbot --nginx -d ${DOMAINS[*]}"
elif [ -d "/etc/letsencrypt/live/${DOMAINS[0]}" ]; then
  echo "    certificate for ${DOMAINS[0]} already exists — skipping certbot"
else
  echo "    DNS for ${DOMAINS[*]} must already point at this server, and"
  echo "    Cloudflare must not be proxying it yet (HTTP-01 needs to reach :80)."
  certbot --nginx --non-interactive --agree-tos -m "$CERT_EMAIL" \
    $(printf -- '-d %s ' "${DOMAINS[@]}")
fi

echo "==> Nightly database backup"
cat > /etc/cron.daily/justaudit-pgdump <<'CRON'
#!/bin/sh
set -e
OUT=/var/backups/justaudit
mkdir -p "$OUT"
docker exec justaudit-postgres-1 pg_dump -U payload -Fc justaudit \
  > "$OUT/justaudit-$(date +%F).dump"
find "$OUT" -name 'justaudit-*.dump' -mtime +14 -delete
CRON
chmod +x /etc/cron.daily/justaudit-pgdump

cat <<NEXT

Done. Next:
  1. Put a filled .env in $STACK_DIR/.env (chown $DEPLOY_USER, chmod 600)
  2. Sync the repo into $APP_DIR (CI does this with rsync)
  3. Restore the database:
       cd $APP_DIR && NEON_URI='...' ./scripts/migrate-db.sh dump
       cd $APP_DIR && ./scripts/migrate-db.sh restore
  4. First release: cd $APP_DIR && ./scripts/deploy.sh initial

Left untouched on purpose: ufw rules, sshd config, the Nextcloud and
OnlyOffice vhosts, the system redis-server on 6379 and MySQL on 3306.
NEXT
