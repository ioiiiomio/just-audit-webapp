#!/usr/bin/env bash
# Build and release dev.justaudit.kz on the VPS, next to prod but separate
# from it (see deploy/dev/docker-compose.yml). Run from /opt/justaudit-dev/app:
#
#   ./scripts/deploy-dev.sh                 # migrate + build + release
#   REFRESH_DATA=1 ./scripts/deploy-dev.sh  # first, replace the dev DB and
#                                           # media with a fresh copy of prod
#
# Prod is only ever read: pg_dump from its Postgres, and a one-way R2 → disk
# copy of its media. Nothing is written back.
set -euo pipefail

STACK_DIR="${STACK_DIR:-/opt/justaudit-dev}"
PROD_DIR="${PROD_DIR:-/opt/justaudit}"
APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
COMPOSE=(docker compose -f "$STACK_DIR/docker-compose.yml" --project-directory "$STACK_DIR")

set -a
# shellcheck disable=SC1091
. "$STACK_DIR/.env"
set +a
: "${PAYLOAD_SECRET:?missing in $STACK_DIR/.env}"
: "${POSTGRES_PASSWORD:?missing in $STACK_DIR/.env}"

TAG="${1:-$(date -u +%Y%m%d-%H%M%S)}"
IMAGE="justaudit-dev-app:$TAG"
export BUILD_DATABASE_URI="postgres://payload:${POSTGRES_PASSWORD}@127.0.0.1:5433/justaudit"

psql_dev() { "${COMPOSE[@]}" exec -T postgres psql -v ON_ERROR_STOP=1 -U payload -d justaudit "$@"; }

cp "$APP_DIR/deploy/dev/docker-compose.yml" "$STACK_DIR/docker-compose.yml"

echo "==> Making sure the dev database is up"
"${COMPOSE[@]}" up -d postgres
for _ in $(seq 1 60); do
  "${COMPOSE[@]}" exec -T postgres pg_isready -U payload -d justaudit </dev/null >/dev/null 2>&1 && break
  sleep 2
done

if [ "${REFRESH_DATA:-}" = "1" ]; then
  echo "==> Copying the prod database into dev"
  "${COMPOSE[@]}" stop app 2>/dev/null || true
  psql_dev -q -c 'DROP SCHEMA public CASCADE; CREATE SCHEMA public;' </dev/null
  docker compose -f "$PROD_DIR/docker-compose.yml" --project-directory "$PROD_DIR" \
    exec -T postgres pg_dump -U payload -d justaudit -Fc </dev/null \
    | "${COMPOSE[@]}" exec -T postgres pg_restore -U payload -d justaudit --no-owner --no-acl
  # Prod carries a "dev" push marker that makes `payload migrate` stop and ask.
  psql_dev -q -c "DELETE FROM payload_migrations WHERE batch = -1;" </dev/null

  echo "==> Copying prod media from R2 (read-only) into $STACK_DIR/media"
  # shellcheck disable=SC1091
  R2_VARS="$(set -a; . "$PROD_DIR/.env"; set +a; printf '%s\n' "$R2_ENDPOINT" "$R2_ACCESS_KEY_ID" "$R2_SECRET_ACCESS_KEY")"
  { read -r R2E; read -r R2K; read -r R2S; } <<<"$R2_VARS"
  # R2_ENDPOINT ends in /<bucket>; objects sit under <bucket>/<bucket>/.
  R2_HOST="${R2E%/*}"; R2_BUCKET_NAME="${R2E##*/}"
  docker run --rm --user 1001:1001 -v "$STACK_DIR/media:/media" \
    -e RCLONE_CONFIG_R2_TYPE=s3 -e RCLONE_CONFIG_R2_PROVIDER=Cloudflare \
    -e RCLONE_CONFIG_R2_ENDPOINT="$R2_HOST" \
    -e RCLONE_CONFIG_R2_ACCESS_KEY_ID="$R2K" -e RCLONE_CONFIG_R2_SECRET_ACCESS_KEY="$R2S" \
    rclone/rclone:latest copy "r2:$R2_BUCKET_NAME/$R2_BUCKET_NAME" /media --transfers 16
  unset R2_VARS R2E R2K R2S
fi

echo "==> Running Payload migrations"
# Same deps layer as the app image, with the source mounted read-only.
DOCKER_BUILDKIT=1 docker build -q --target deps -t justaudit-dev-deps "$APP_DIR" >/dev/null
docker run --rm --network=host \
  -v "$APP_DIR:/src:ro" \
  -e PAYLOAD_SECRET -e DATABASE_URI="$BUILD_DATABASE_URI" -e USE_R2_STORAGE= \
  justaudit-dev-deps sh -c 'cp -r /src/. /work && cd /work && ln -s /app/node_modules node_modules && node node_modules/payload/bin.js migrate'

echo "==> Building $IMAGE"
DOCKER_BUILDKIT=1 docker build \
  --network=host \
  --build-arg USE_R2_STORAGE= \
  --secret id=payload_secret,env=PAYLOAD_SECRET \
  --secret id=database_uri,env=BUILD_DATABASE_URI \
  -t "$IMAGE" -t justaudit-dev-app:latest \
  "$APP_DIR"

echo "==> Releasing $IMAGE"
APP_IMAGE="$IMAGE" "${COMPOSE[@]}" up -d

echo "==> Waiting for the healthcheck"
for _ in $(seq 1 40); do
  status="$(docker inspect -f '{{.State.Health.Status}}' justaudit-dev-app-1 2>/dev/null || echo starting)"
  if [ "$status" = "healthy" ]; then
    echo "dev app is healthy on $IMAGE"
    exit 0
  fi
  sleep 5
done
echo "dev app did not become healthy — last 100 log lines:"
"${COMPOSE[@]}" logs --tail=100 app
exit 1
