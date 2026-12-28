#!/usr/bin/env bash
# Build and release on the VPS. Run from /opt/justaudit/app (the synced
# working tree); CI invokes it over SSH, and it is equally fine to run by hand.
#
#   cd /opt/justaudit/app && ./scripts/deploy.sh [tag]
#
# `next build` prerenders pages through Payload's local API, so the build needs
# the live database. Postgres is published on 127.0.0.1 and the build runs with
# --network=host to reach it; the credentials go in as BuildKit secrets so they
# never end up in a layer.
#
# The app listens on 127.0.0.1:3000 and the system nginx proxies
# www.justaudit.kz to it — this host also serves Nextcloud and OnlyOffice, so
# nothing here may touch :80/:443.
set -euo pipefail

STACK_DIR="${STACK_DIR:-/opt/justaudit}"
APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
COMPOSE=(docker compose -f "$STACK_DIR/docker-compose.yml" --project-directory "$STACK_DIR")

set -a
# shellcheck disable=SC1091
. "$STACK_DIR/.env"
set +a

: "${PAYLOAD_SECRET:?missing in $STACK_DIR/.env}"
: "${POSTGRES_PASSWORD:?missing in $STACK_DIR/.env}"

TAG="${1:-$(date -u +%Y%m%d-%H%M%S)}"
IMAGE="justaudit-app:$TAG"

echo "==> Syncing the stack definition into $STACK_DIR"
# The repo is the source of truth for docker-compose.yml; .env stays on the
# server only. The nginx vhost is deliberately NOT synced — certbot owns that
# file once it has added the TLS directives.
cp "$APP_DIR/docker-compose.yml" "$STACK_DIR/docker-compose.yml"

echo "==> Making sure the database is up"
"${COMPOSE[@]}" up -d postgres
for _ in $(seq 1 60); do
  # </dev/null: `exec -T` forwards stdin, which would eat the rest of this
  # script when deploy.sh itself is piped in over ssh.
  "${COMPOSE[@]}" exec -T postgres pg_isready -U payload -d justaudit </dev/null >/dev/null 2>&1 && break
  sleep 2
done

export BUILD_DATABASE_URI="postgres://payload:${POSTGRES_PASSWORD}@127.0.0.1:5432/justaudit"

# Migrations run before the build because `next build` prerenders against this
# database and fails on any column the new code expects. The previous release
# keeps serving meanwhile, so a migration must stay compatible with it: add in
# one release, drop in the next.
echo "==> Backing up the database"
mkdir -p "$STACK_DIR/backup"
BACKUP="$STACK_DIR/backup/pre-deploy-$TAG.dump"
(umask 077; "${COMPOSE[@]}" exec -T postgres pg_dump -U payload -d justaudit -Fc </dev/null >"$BACKUP")
ls -1t "$STACK_DIR"/backup/pre-deploy-*.dump | tail -n +11 | xargs -r rm --

echo "==> Running Payload migrations"
# A batch -1 row means someone ran Payload in dev mode against this database.
# `payload migrate` would then stop at a prompt nobody can answer here.
if [ "$("${COMPOSE[@]}" exec -T postgres psql -U payload -d justaudit -Atc \
  'SELECT count(*) FROM payload_migrations WHERE batch = -1' </dev/null)" != "0" ]; then
  echo "payload_migrations has a dev-mode marker (batch -1): check the schema," >&2
  echo "delete that row, then deploy again." >&2
  exit 1
fi
DOCKER_BUILDKIT=1 docker build -q --target deps -t justaudit-deps "$APP_DIR" </dev/null >/dev/null
docker run --rm --network=host \
  -v "$APP_DIR:/src:ro" \
  -e NODE_ENV=production \
  -e PAYLOAD_SECRET -e DATABASE_URI="$BUILD_DATABASE_URI" -e USE_R2_STORAGE= \
  justaudit-deps sh -c 'cp -r /src/. /work && cd /work && ln -s /app/node_modules node_modules && node node_modules/payload/bin.js migrate' </dev/null

echo "==> Building $IMAGE"
DOCKER_BUILDKIT=1 docker build \
  --network=host \
  --build-arg USE_R2_STORAGE="${USE_R2_STORAGE:-}" \
  --secret id=payload_secret,env=PAYLOAD_SECRET \
  --secret id=database_uri,env=BUILD_DATABASE_URI \
  -t "$IMAGE" -t justaudit-app:latest \
  "$APP_DIR"

echo "==> Releasing $IMAGE"
APP_IMAGE="$IMAGE" "${COMPOSE[@]}" up -d

echo "==> Waiting for the healthcheck"
for _ in $(seq 1 40); do
  status="$(docker inspect -f '{{.State.Health.Status}}' justaudit-app-1 2>/dev/null || echo starting)"
  if [ "$status" = "healthy" ]; then
    echo "app is healthy on $IMAGE"
    # Keep the last few builds around so a rollback is one command away.
    docker image prune -f >/dev/null
    exit 0
  fi
  sleep 5
done

echo "app did not become healthy — last 100 log lines:"
"${COMPOSE[@]}" logs --tail=100 app
echo
echo "Roll back with: APP_IMAGE=justaudit-app:<previous-tag> ${COMPOSE[*]} up -d app"
exit 1
